<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssessmentAttempt extends Model
{
    protected $fillable = ['test_id', 'employee_id', 'status', 'score', 'max_score', 'started_at', 'submitted_at', 'duration_minutes'];
    protected function casts(): array { return ['score' => 'integer', 'max_score' => 'integer', 'duration_minutes' => 'integer', 'started_at' => 'datetime', 'submitted_at' => 'datetime']; }

    public function test(): BelongsTo { return $this->belongsTo(AssessmentTest::class, 'test_id'); }
    public function employee(): BelongsTo { return $this->belongsTo(User::class, 'employee_id'); }
    public function answers(): HasMany { return $this->hasMany(AttemptAnswer::class, 'attempt_id'); }
}
