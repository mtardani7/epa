<?php

namespace App\Services;

use App\Models\AssessmentTest;
use Illuminate\Support\Facades\DB;

class QuestionPointAllocator
{
    public static function redistribute(AssessmentTest $test): void
    {
        $questions = $test->questions()->orderBy('position')->orderBy('id')->get(['id']);
        $count = $questions->count();
        if ($count === 0) {
            return;
        }

        $totalPoints = (int) config('epa.assessment_total_points', 100);
        if ($count > $totalPoints) {
            return;
        }

        $basePoints = intdiv($totalPoints, $count);
        $remainder = $totalPoints % $count;
        $cases = [];
        $bindings = [];
        $ids = [];

        foreach ($questions as $index => $question) {
            $cases[] = 'WHEN CAST(? AS bigint) THEN CAST(? AS smallint)';
            $bindings[] = (int) $question->id;
            $bindings[] = $basePoints + ($index < $remainder ? 1 : 0);
            $ids[] = (int) $question->id;
        }

        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $bindings[] = now();
        array_push($bindings, ...$ids);
        DB::update(
            'UPDATE questions SET points = CASE id '.implode(' ', $cases).' END, updated_at = ? WHERE id IN ('.$placeholders.')',
            $bindings,
        );
    }
}
