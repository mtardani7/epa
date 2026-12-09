<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::statement('ALTER TABLE tests DROP CONSTRAINT tests_status_check');
        DB::statement("UPDATE tests SET status = CASE WHEN status = 'published' THEN 'active' ELSE 'inactive' END");
        DB::statement("ALTER TABLE tests ALTER COLUMN status SET DEFAULT 'inactive'");
        DB::statement("ALTER TABLE tests ADD CONSTRAINT tests_status_check CHECK (status IN ('inactive', 'active'))");
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE tests DROP CONSTRAINT tests_status_check');
        DB::statement("UPDATE tests SET status = CASE WHEN status = 'active' THEN 'published' ELSE 'draft' END");
        DB::statement("ALTER TABLE tests ALTER COLUMN status SET DEFAULT 'draft'");
        DB::statement("ALTER TABLE tests ADD CONSTRAINT tests_status_check CHECK (status IN ('draft', 'published'))");
    }
};
