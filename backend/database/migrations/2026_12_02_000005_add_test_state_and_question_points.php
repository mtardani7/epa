<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('tests', function (Blueprint $table) {
            $table->string('status', 16)->default('draft');
            $table->index(['status', 'created_at', 'id']);
        });

        Schema::table('questions', function (Blueprint $table) {
            $table->unsignedSmallInteger('points')->default(1);
        });
    }

    public function down(): void
    {
        Schema::table('questions', fn (Blueprint $table) => $table->dropColumn('points'));
        Schema::table('tests', function (Blueprint $table) {
            $table->dropIndex(['status', 'created_at', 'id']);
            $table->dropColumn('status');
        });
    }
};
