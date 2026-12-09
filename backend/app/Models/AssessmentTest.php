<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssessmentTest extends Model
{
    protected $table = 'tests';
    protected $fillable = ['name', 'description', 'status', 'starts_at', 'ends_at'];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime'];
    }

    public function isAvailableAt(?\Illuminate\Support\Carbon $time = null): bool
    {
        $time ??= now();
        return (!$this->starts_at || $this->starts_at->lte($time))
            && (!$this->ends_at || $this->ends_at->gte($time));
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class, 'test_id')->orderBy('position')->orderBy('id');
    }

    public function attempts(): HasMany
    {
        return $this->hasMany(AssessmentAttempt::class, 'test_id');
    }
}
