<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssessmentTest extends Model
{
    protected $table = 'tests';
    protected $fillable = ['name', 'description', 'status', 'duration_minutes'];

    protected function casts(): array
    {
        return ['duration_minutes' => 'integer'];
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
