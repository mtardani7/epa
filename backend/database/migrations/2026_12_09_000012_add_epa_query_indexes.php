<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('assessment_attempts', function (Blueprint $table) {
            $table->index(['employee_id', 'test_id', 'id'], 'assessment_attempts_employee_test_latest_idx');
        });

        Schema::table('attempt_answers', function (Blueprint $table) {
            $table->index(['attempt_id', 'is_correct'], 'attempt_answers_attempt_correct_idx');
        });

        Schema::table('question_choices', function (Blueprint $table) {
            $table->dropIndex(['question_id', 'position']);
            $table->index(['question_id', 'position', 'id'], 'question_choices_question_position_id_idx');
        });

        Schema::table('api_tokens', function (Blueprint $table) {
            $table->index('expires_at', 'api_tokens_expires_at_idx');
        });
    }

    public function down(): void
    {
        Schema::table('api_tokens', fn (Blueprint $table) => $table->dropIndex('api_tokens_expires_at_idx'));
        Schema::table('attempt_answers', fn (Blueprint $table) => $table->dropIndex('attempt_answers_attempt_correct_idx'));
        Schema::table('question_choices', function (Blueprint $table) {
            $table->dropIndex('question_choices_question_position_id_idx');
            $table->index(['question_id', 'position']);
        });
        Schema::table('assessment_attempts', fn (Blueprint $table) => $table->dropIndex('assessment_attempts_employee_test_latest_idx'));
    }
};
