<?php

namespace App\Services;

use App\Models\AssessmentTest;
use App\Models\Question;
use Illuminate\Support\Facades\DB;

class AttemptQuestionSnapshot
{
    public static function fromQuestion(Question $question): array
    {
        return [
            'id' => $question->id,
            'prompt' => $question->prompt,
            'answer' => $question->answer,
            'points' => (int) $question->points,
            'position' => (int) $question->position,
            'media_url' => $question->media_url,
            'media_type' => $question->media_type,
            'choices' => $question->choices->map(fn ($choice) => [
                'id' => $choice->id,
                'text' => $choice->text,
                'is_correct' => (bool) $choice->is_correct,
            ])->values()->all(),
        ];
    }

    /** Refresh only in-progress attempts; submitted history remains immutable. */
    public static function syncInProgress(AssessmentTest $test): void
    {
        $attemptIds = $test->attempts()
            ->where('status', config('epa.attempts.in_progress'))
            ->pluck('id');
        if ($attemptIds->isEmpty()) return;

        $questions = $test->questions()->with('choices')->orderBy('position')->orderBy('id')->get();
        DB::table('attempt_answers')->whereIn('attempt_id', $attemptIds)->delete();

        $now = now();
        $rows = [];
        foreach ($attemptIds as $attemptId) {
            foreach ($questions as $question) {
                $rows[] = [
                    'attempt_id' => $attemptId,
                    'question_id' => $question->id,
                    'question_snapshot' => json_encode(self::fromQuestion($question)),
                    'is_correct' => false,
                    'points_awarded' => 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('attempt_answers')->insert($chunk);
        }
    }
}
