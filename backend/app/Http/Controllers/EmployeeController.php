<?php

namespace App\Http\Controllers;

use App\Models\AssessmentAttempt;
use App\Models\AssessmentTest;
use App\Services\QuestionPointAllocator;
use App\Services\AttemptQuestionSnapshot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EmployeeController extends Controller
{
    public function tests(Request $request): JsonResponse
    {
        $employeeId = $request->user()->id;
        $tests = AssessmentTest::query()->where('status', config('epa.tests.active'))
            ->where(function ($query) use ($employeeId) {
                $query->whereHas('attempts', fn ($attempts) => $attempts
                    ->where('employee_id', $employeeId)
                    ->where('status', config('epa.attempts.in_progress')))
                    ->orWhere(function ($available) use ($employeeId) {
                        $available->whereDoesntHave('attempts', fn ($attempts) => $attempts
                            ->where('employee_id', $employeeId)
                            ->where('status', config('epa.attempts.submitted')))
                            ->where(fn ($window) => $window->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
                            ->where(fn ($window) => $window->whereNull('ends_at')->orWhere('ends_at', '>=', now()));
                    });
            })
            ->select('tests.*')
            ->selectSub(AssessmentAttempt::query()->select('status')->whereColumn('test_id', 'tests.id')
                ->where('employee_id', $employeeId)->orderByDesc('id')->limit(1), 'latest_attempt')
            ->withCount('questions')->orderByDesc('created_at')->orderByDesc('id')->paginate(25);
        return response()->json(['data' => $tests]);
    }

    public function start(Request $request, AssessmentTest $test): JsonResponse
    {
        $attempt = DB::transaction(function () use ($request, $test) {
            $lockedTest = AssessmentTest::query()->whereKey($test->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedTest->status === config('epa.tests.active'), 404);
            $attempt = AssessmentAttempt::query()->where('employee_id', $request->user()->id)
                ->where('test_id', $lockedTest->id)->where('status', config('epa.attempts.in_progress'))->lockForUpdate()->first();
            if ($attempt) return $attempt;
            abort_unless($lockedTest->isAvailableAt(), 409, 'Tes belum berada dalam jadwal pengerjaan.');
            $questionCount = $lockedTest->questions()->count();
            abort_if($questionCount === 0 || $questionCount > config('epa.max_questions_per_test'), 409, 'Tes belum memiliki jumlah pertanyaan yang valid untuk penilaian 100 poin.');
            if (!$lockedTest->attempts()->exists()) {
                QuestionPointAllocator::redistribute($lockedTest);
            }
            abort_if(
                AssessmentAttempt::query()->where('employee_id', $request->user()->id)
                    ->where('test_id', $lockedTest->id)->where('status', config('epa.attempts.submitted'))->exists(),
                409,
                'Tes ini sudah selesai. Hubungi admin untuk meminta percobaan ulang.'
            );
            $attempt = AssessmentAttempt::create(['employee_id' => $request->user()->id, 'test_id' => $lockedTest->id]);
            $questions = $lockedTest->questions()->with('choices')->orderBy('position')->orderBy('id')->get();
            foreach ($questions as $question) {
                $attempt->answers()->create([
                    'question_id' => $question->id,
                    'question_snapshot' => AttemptQuestionSnapshot::fromQuestion($question),
                ]);
            }
            return $attempt;
        });
        return response()->json(['data' => $this->attemptData($attempt->load('test', 'answers'), false)], $attempt->wasRecentlyCreated ? 201 : 200);
    }

    public function show(Request $request, AssessmentAttempt $attempt): JsonResponse
    {
        abort_unless($attempt->employee_id === $request->user()->id, 404);
        return response()->json(['data' => $this->attemptData($attempt->load('test', 'answers'), $attempt->status === config('epa.attempts.submitted'))]);
    }

    public function submit(Request $request, AssessmentAttempt $attempt): JsonResponse
    {
        abort_unless($attempt->employee_id === $request->user()->id, 404);
        $data = $request->validate([
            'answers' => ['required', 'array', 'min:1', 'max:'.config('epa.max_questions_per_test')],
            'answers.*.question_id' => ['required', 'integer'],
            'answers.*.choice_id' => ['nullable', 'integer'],
            'answers.*.answer_text' => ['nullable', 'string', 'max:'.config('epa.max_answer_length')],
        ]);

        $completed = DB::transaction(function () use ($attempt, $data) {
            AssessmentTest::query()->whereKey($attempt->test_id)->lockForUpdate()->firstOrFail();
            $locked = AssessmentAttempt::query()->whereKey($attempt->id)->lockForUpdate()->firstOrFail();
            if ($locked->status !== config('epa.attempts.in_progress')) {
                throw ValidationException::withMessages(['attempt' => 'Tes ini sudah dikirim.']);
            }

            $questionAnswers = $locked->answers()->orderBy('id')->lockForUpdate()->get();
            $submitted = collect($data['answers'])->keyBy('question_id');
            if ($submitted->count() !== count($data['answers']) || $submitted->count() !== $questionAnswers->count()) {
                throw ValidationException::withMessages(['answers' => 'Jawab setiap pertanyaan satu kali sebelum mengirim.']);
            }

            $score = 0;
            $maxScore = 0;
            foreach ($questionAnswers as $answer) {
                $question = $answer->question_snapshot;
                $input = $submitted->get($question['id']);
                if (!$input) throw ValidationException::withMessages(['answers' => 'Ada pertanyaan yang belum dijawab.']);
                $maxScore += (int) $question['points'];
                $choiceId = $input['choice_id'] ?? null;
                $correct = false;
                $answerText = $input['answer_text'] ?? null;

                if (!empty($question['choices'])) {
                    $choice = collect($question['choices'])->firstWhere('id', (int) $choiceId);
                    if (!$choice) throw ValidationException::withMessages(['answers' => 'Pilihan jawaban tidak sesuai dengan pertanyaan.']);
                    $correct = $choice['is_correct'];
                } else {
                    if (trim((string) $answerText) === '') throw ValidationException::withMessages(['answers' => 'Jawaban tidak boleh kosong.']);
                    $correct = mb_strtolower(preg_replace('/\s+/u', ' ', trim((string) $answerText))) === mb_strtolower(preg_replace('/\s+/u', ' ', trim((string) $question['answer'])));
                }

                $awarded = $correct ? (int) $question['points'] : 0;
                $score += $awarded;
                $answer->update([
                    'selected_choice_id' => $choiceId ?: null,
                    'selected_choice_text' => $choice['text'] ?? null,
                    'answer_text' => $answerText,
                    'is_correct' => $correct,
                    'points_awarded' => $awarded,
                ]);
            }

            $locked->update(['status' => config('epa.attempts.submitted'), 'score' => $score, 'max_score' => $maxScore, 'submitted_at' => now()]);
            return $locked->fresh(['test', 'answers']);
        });

        return response()->json(['data' => $this->attemptData($completed, true)]);
    }

    private function attemptData(AssessmentAttempt $attempt, bool $includeReview): array
    {
        $data = [
            'id' => $attempt->id,
            'status' => $attempt->status,
            'test' => ['id' => $attempt->test->id, 'name' => $attempt->test->name, 'description' => $attempt->test->description],
            'score' => $includeReview ? $attempt->score : null,
            'max_score' => $includeReview ? $attempt->max_score : null,
            'submitted_at' => $attempt->submitted_at,
        ];
        $data['questions'] = $attempt->answers->sortBy(fn ($answer) => $answer->question_snapshot['position'] ?? 0)->values()->map(function ($answer) use ($includeReview) {
            $question = $answer->question_snapshot ?? [];
            $correctChoice = collect($question['choices'] ?? [])->firstWhere('is_correct', true);
            $item = [
                'id' => $question['id'] ?? $answer->question_id,
                'prompt' => $question['prompt'] ?? '',
                'points' => (int) ($question['points'] ?? 0),
                'position' => (int) ($question['position'] ?? 0),
                'media_url' => $question['media_url'] ?? null,
                'media_type' => $question['media_type'] ?? null,
                'choices' => collect($question['choices'] ?? [])->map(fn ($choice) => array_filter([
                    'id' => $choice['id'], 'text' => $choice['text'],
                    ...($includeReview ? ['is_correct' => $choice['is_correct']] : []),
                ], fn ($value) => $value !== null)),
            ];
            if ($includeReview) {
                $item += [
                    'is_correct' => $answer->is_correct,
                    'points_awarded' => $answer->points_awarded,
                    'selected_choice_id' => $answer->selected_choice_id,
                    'selected_choice_text' => $answer->selected_choice_text,
                    'answer_text' => $answer->answer_text,
                    'correct_answer' => $correctChoice['text'] ?? ($question['answer'] ?? ''),
                ];
            }
            return $item;
        });
        return $data;
    }

}
