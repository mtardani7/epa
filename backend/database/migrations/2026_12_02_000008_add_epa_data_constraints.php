<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::statement("CREATE UNIQUE INDEX question_choices_single_correct_idx ON question_choices (question_id) WHERE is_correct = TRUE");
        DB::statement("ALTER TABLE tests ADD CONSTRAINT tests_status_check CHECK (status IN ('draft', 'published'))");
        DB::statement("ALTER TABLE assessment_attempts ADD CONSTRAINT assessment_attempts_status_check CHECK (status IN ('in_progress', 'submitted'))");
        DB::statement('ALTER TABLE questions ADD CONSTRAINT questions_points_positive_check CHECK (points >= 1)');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE questions DROP CONSTRAINT questions_points_positive_check');
        DB::statement('ALTER TABLE assessment_attempts DROP CONSTRAINT assessment_attempts_status_check');
        DB::statement('ALTER TABLE tests DROP CONSTRAINT tests_status_check');
        DB::statement('DROP INDEX question_choices_single_correct_idx');
    }
};
