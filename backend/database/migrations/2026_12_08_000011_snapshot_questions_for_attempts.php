<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('attempt_answers', function ($table) {
            $table->dropForeign(['question_id']);
            $table->dropUnique(['attempt_id', 'question_id']);
            $table->foreignId('question_id')->nullable()->change();
            $table->foreign('question_id')->references('id')->on('questions')->nullOnDelete();
            $table->jsonb('question_snapshot')->nullable();
            $table->text('selected_choice_text')->nullable();
            $table->unique(['attempt_id', 'question_id']);
        });

        foreach (DB::table('attempt_answers')->orderBy('id')->get() as $answer) {
            $question = DB::table('questions')->where('id', $answer->question_id)->first();
            if (!$question) continue;
            $snapshot = $this->snapshot($question);
            DB::table('attempt_answers')->where('id', $answer->id)->update([
                'question_snapshot' => json_encode($snapshot),
                'selected_choice_text' => $answer->selected_choice_id
                    ? DB::table('question_choices')->where('id', $answer->selected_choice_id)->value('text') : null,
            ]);
        }

        // Preserve the exact question set for attempts that were already in progress at deployment.
        $attempts = DB::table('assessment_attempts')->where('status', 'in_progress')->get();
        foreach ($attempts as $attempt) {
            $questions = DB::table('questions')->where('test_id', $attempt->test_id)->orderBy('position')->orderBy('id')->get();
            foreach ($questions as $question) {
                DB::table('attempt_answers')->insertOrIgnore([
                    'attempt_id' => $attempt->id,
                    'question_id' => $question->id,
                    'question_snapshot' => json_encode($this->snapshot($question)),
                    'is_correct' => false,
                    'points_awarded' => 0,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    private function snapshot(object $question): array
    {
        $choices = DB::table('question_choices')->where('question_id', $question->id)->orderBy('position')->orderBy('id')->get();
        return [
            'id' => $question->id,
            'prompt' => $question->prompt,
            'answer' => $question->answer,
            'points' => (int) $question->points,
            'position' => (int) $question->position,
            'media_url' => $question->media_path ? '/storage/'.$question->media_path : null,
            'media_type' => $question->media_type,
            'choices' => $choices->map(fn ($choice) => [
                'id' => $choice->id, 'text' => $choice->text, 'is_correct' => (bool) $choice->is_correct,
            ])->all(),
        ];
    }

    public function down(): void
    {
        if (DB::table('attempt_answers')->whereNull('question_id')->exists()) {
            throw new RuntimeException('Cannot restore required question references after a question was deleted.');
        }
        Schema::table('attempt_answers', function ($table) {
            $table->dropForeign(['question_id']);
            $table->dropUnique(['attempt_id', 'question_id']);
            $table->dropColumn(['question_snapshot', 'selected_choice_text']);
            $table->foreignId('question_id')->nullable(false)->change();
            $table->foreign('question_id')->references('id')->on('questions')->restrictOnDelete();
            $table->unique(['attempt_id', 'question_id']);
        });
    }
};
