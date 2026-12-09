<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('test_id')->constrained('tests')->cascadeOnDelete();
            $table->text('prompt');
            $table->text('answer');
            $table->string('media_path')->nullable();
            $table->string('media_type', 10)->nullable();
            $table->unsignedInteger('position')->default(1);
            $table->timestampsTz();
            $table->index(['test_id', 'position', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('questions');
    }
};
