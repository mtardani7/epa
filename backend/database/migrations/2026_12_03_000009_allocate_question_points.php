<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::statement(<<<'SQL'
            WITH ordered_questions AS (
                SELECT questions.id,
                       COUNT(*) OVER (PARTITION BY questions.test_id) AS question_count,
                       ROW_NUMBER() OVER (PARTITION BY questions.test_id ORDER BY questions.position, questions.id) AS question_number
                FROM questions
                WHERE NOT EXISTS (
                    SELECT 1 FROM assessment_attempts
                    WHERE assessment_attempts.test_id = questions.test_id
                )
            ), allocation AS (
                SELECT id,
                       (100 / question_count) + CASE WHEN question_number <= (100 % question_count) THEN 1 ELSE 0 END AS points
                FROM ordered_questions
                WHERE question_count <= 100
            )
            UPDATE questions
            SET points = allocation.points, updated_at = CURRENT_TIMESTAMP
            FROM allocation
            WHERE questions.id = allocation.id
        SQL);
    }

    public function down(): void
    {
        DB::statement(<<<'SQL'
            UPDATE questions
            SET points = 1, updated_at = CURRENT_TIMESTAMP
            WHERE NOT EXISTS (
                SELECT 1 FROM assessment_attempts
                WHERE assessment_attempts.test_id = questions.test_id
            )
        SQL);
    }
};
