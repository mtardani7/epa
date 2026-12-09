<?php

namespace App\Http\Controllers;

use App\Models\AssessmentTest;
use App\Models\Question;
use App\Services\QuestionPointAllocator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class TestController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tests = AssessmentTest::query()->withCount(['questions', 'attempts']);
        $term = trim((string) $request->query('q', ''));
        if ($term !== '') {
            $pattern = '%'.$term.'%';
            $tests->where(fn ($query) => $query->where('name', 'ILIKE', $pattern)->orWhere('description', 'ILIKE', $pattern));
        }
        return response()->json([
            'data' => $tests->orderByDesc('created_at')->orderByDesc('id')->paginate(min(max((int) $request->query('per_page', 50), 1), 100))->withQueryString(),
            'meta' => ['question_count' => Question::query()->count()],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $test = AssessmentTest::create($this->validatedTest($request));
        return response()->json(['data' => $test->loadCount('questions')], 201);
    }

    public function show(AssessmentTest $test): JsonResponse
    {
        return response()->json(['data' => $test->load('questions.choices')->loadCount('attempts')]);
    }

    public function update(Request $request, AssessmentTest $test): JsonResponse
    {
        $test->update($this->validatedTest($request));
        return response()->json(['data' => $test->loadCount('questions')]);
    }

    private function validatedTest(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'starts_at' => ['sometimes', 'nullable', 'date'],
            'ends_at' => ['sometimes', 'nullable', 'date'],
        ]);
        if (!empty($data['starts_at']) && !empty($data['ends_at'])
            && Carbon::parse($data['ends_at'])->lessThanOrEqualTo(Carbon::parse($data['starts_at']))) {
            throw ValidationException::withMessages(['ends_at' => 'Waktu selesai harus setelah waktu mulai.']);
        }
        return $data;
    }

    public function destroy(AssessmentTest $test): JsonResponse
    {
        DB::transaction(function () use ($test) {
            $lockedTest = AssessmentTest::query()->whereKey($test->id)->lockForUpdate()->firstOrFail();
            abort_if($lockedTest->attempts()->exists(), 409, 'Tes yang sudah pernah dikerjakan tidak dapat dihapus.');
            $lockedTest->load('questions')->questions->each(fn ($question) => $question->deleteMedia());
            $lockedTest->delete();
        });
        return response()->json(null, 204);
    }

    public function updateStatus(Request $request, AssessmentTest $test): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'string', 'in:'.config('epa.tests.active').','.config('epa.tests.inactive')],
        ]);

        $updated = DB::transaction(function () use ($test, $data) {
            $lockedTest = AssessmentTest::query()->whereKey($test->id)->lockForUpdate()->firstOrFail();
            if ($data['status'] === config('epa.tests.active')) {
                $questionCount = $lockedTest->questions()->count();
                abort_unless($questionCount > 0, 422, 'Tambahkan minimal satu pertanyaan sebelum mengaktifkan tes.');
                abort_if($questionCount > config('epa.max_questions_per_test'), 422, 'Kurangi jumlah pertanyaan sampai maksimal '.config('epa.max_questions_per_test').' agar total penilaian tetap 100 poin.');
                if (!$lockedTest->attempts()->exists()) {
                    QuestionPointAllocator::redistribute($lockedTest);
                }
            }
            $lockedTest->update(['status' => $data['status']]);
            return $lockedTest->loadCount(['questions', 'attempts']);
        });
        return response()->json(['data' => $updated]);
    }
}
