<?php

namespace App\Http\Controllers;

use App\Models\AssessmentAttempt;
use App\Models\AssessmentTest;
use App\Services\QuestionPointAllocator;
use App\Services\AttemptQuestionSnapshot;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class AdminAttemptController extends Controller
{
    public function index(): JsonResponse
    {
        $attempts = AssessmentAttempt::query()->select('assessment_attempts.*')->with(['employee:id,name,email', 'test:id,name'])
            ->withCount([
                'answers as correct_answers_count' => fn ($answers) => $answers->where('is_correct', true),
                'answers as incorrect_answers_count' => fn ($answers) => $answers->where('is_correct', false),
            ])
            ->whereNotExists(function ($query) {
                $query->selectRaw('1')->from('assessment_attempts as newer')
                    ->whereColumn('newer.employee_id', 'assessment_attempts.employee_id')
                    ->whereColumn('newer.test_id', 'assessment_attempts.test_id')
                    ->whereColumn('newer.id', '>', 'assessment_attempts.id');
            })
            ->selectSub(AssessmentAttempt::query()->from('assessment_attempts as pending')->selectRaw('1')
                ->whereColumn('pending.employee_id', 'assessment_attempts.employee_id')
                ->whereColumn('pending.test_id', 'assessment_attempts.test_id')
                ->where('pending.status', config('epa.attempts.in_progress'))->limit(1), 'in_progress_attempt')
            ->orderByDesc('submitted_at')->orderByDesc('id')->paginate(50);
        return response()->json(['data' => $attempts]);
    }

    public function reset(AssessmentAttempt $attempt): JsonResponse
    {
        $newAttempt = DB::transaction(function () use ($attempt) {
            $test = AssessmentTest::query()->whereKey($attempt->test_id)->lockForUpdate()->firstOrFail();
            $lockedAttempt = AssessmentAttempt::query()->whereKey($attempt->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedAttempt->status === config('epa.attempts.submitted'), 409, 'Hanya tes yang sudah dikirim yang dapat di-reset.');
            $latestAttemptId = AssessmentAttempt::query()->where('employee_id', $lockedAttempt->employee_id)
                ->where('test_id', $test->id)->max('id');
            abort_unless((int) $latestAttemptId === (int) $lockedAttempt->id, 409, 'Muat ulang halaman dan pilih percobaan terbaru.');
            abort_unless($test->status === config('epa.tests.active'), 409, 'Aktifkan tes terlebih dahulu sebelum memberikan percobaan ulang.');
            $questionCount = $test->questions()->count();
            abort_if($questionCount === 0 || $questionCount > config('epa.max_questions_per_test'), 409, 'Tes belum memiliki jumlah pertanyaan yang valid.');

            $inProgress = AssessmentAttempt::query()->where('employee_id', $lockedAttempt->employee_id)
                ->where('test_id', $test->id)->where('status', config('epa.attempts.in_progress'))->exists();
            abort_if($inProgress, 409, 'Karyawan sudah memiliki tes yang sedang dikerjakan.');

            QuestionPointAllocator::redistribute($test);
            // Reset means deleting all past answers and scores for this employee/test pair.
            AssessmentAttempt::query()->where('employee_id', $lockedAttempt->employee_id)
                ->where('test_id', $test->id)->delete();
            $newAttempt = AssessmentAttempt::create([
                'employee_id' => $lockedAttempt->employee_id,
                'test_id' => $test->id,
                'duration_minutes' => $test->duration_minutes,
                'started_at' => now(),
            ]);
            $questions = $test->questions()->with('choices')->orderBy('position')->orderBy('id')->get();
            foreach ($questions as $question) {
                $newAttempt->answers()->create([
                    'question_id' => $question->id,
                    'question_snapshot' => AttemptQuestionSnapshot::fromQuestion($question),
                ]);
            }

            return $newAttempt->load('employee:id,name,email', 'test:id,name');
        });

        return response()->json(['data' => $newAttempt], 201);
    }
}
