<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('tests', function (Blueprint $table) {
            $table->timestampTz('starts_at')->nullable();
            $table->timestampTz('ends_at')->nullable();
            $table->index(['status', 'starts_at', 'ends_at'], 'tests_schedule_window_idx');
        });

        DB::statement('ALTER TABLE tests ADD CONSTRAINT tests_schedule_order_check CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE tests DROP CONSTRAINT tests_schedule_order_check');
        Schema::table('tests', function (Blueprint $table) {
            $table->dropIndex('tests_schedule_window_idx');
            $table->dropColumn(['starts_at', 'ends_at']);
        });
    }
};
