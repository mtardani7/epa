<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttemptAnswer extends Model
{
    protected $fillable = ['attempt_id', 'question_id', 'question_snapshot', 'selected_choice_id', 'selected_choice_text', 'answer_text', 'is_correct', 'points_awarded'];
    protected function casts(): array { return ['question_snapshot' => 'array', 'is_correct' => 'boolean', 'points_awarded' => 'integer']; }

    public function attempt(): BelongsTo { return $this->belongsTo(AssessmentAttempt::class, 'attempt_id'); }
    public function question(): BelongsTo { return $this->belongsTo(Question::class); }
    public function selectedChoice(): BelongsTo { return $this->belongsTo(QuestionChoice::class, 'selected_choice_id'); }
}
