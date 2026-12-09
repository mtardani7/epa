<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Question extends Model
{
    protected $fillable = ['test_id', 'prompt', 'answer', 'media_path', 'media_type', 'position', 'points'];
    protected $appends = ['media_url'];

    protected function casts(): array
    {
        return ['points' => 'integer', 'position' => 'integer'];
    }

    public function test(): BelongsTo
    {
        return $this->belongsTo(AssessmentTest::class, 'test_id');
    }

    public function choices(): HasMany
    {
        return $this->hasMany(QuestionChoice::class)->orderBy('position')->orderBy('id');
    }

    public function getMediaUrlAttribute(): ?string
    {
        return $this->media_path ? '/storage/'.$this->media_path : null;
    }

    public function deleteMedia(): void
    {
        if ($this->media_path) Storage::disk('public')->delete($this->media_path);
    }
}
