<?php

namespace App\Http\Controllers;

use App\Models\AssessmentTest;
use App\Models\Question;
use App\Services\QuestionPointAllocator;
use App\Services\AttemptQuestionSnapshot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class QuestionController extends Controller
{
    public function index(AssessmentTest $test): JsonResponse
    {
        return response()->json(['data' => $test->questions()->with('choices')->get()]);
    }

    public function store(Request $request, AssessmentTest $test): JsonResponse
    {
        if ($test->questions()->count() >= config('epa.max_questions_per_test')) {
            return response()->json(['message' => 'Tes mencapai batas jumlah pertanyaan.'], 422);
        }
        $data = $this->validated($request);
        $choices = $data['choices'] ?? [];
        unset($data['choices']);
        $question = DB::transaction(function () use ($test, $data, $choices) {
            $lockedTest = AssessmentTest::query()->whereKey($test->id)->lockForUpdate()->firstOrFail();
            abort_if($lockedTest->questions()->count() >= config('epa.max_questions_per_test'), 422, 'Tes mencapai batas jumlah pertanyaan.');
            $data['position'] = (int) $lockedTest->questions()->max('position') + 1;
            $question = $lockedTest->questions()->create($data);
            if ($choices) {
                foreach ($choices as $choice) {
                    unset($choice['id']);
                    $question->choices()->create($choice);
                }
            }
            QuestionPointAllocator::redistribute($lockedTest);
            AttemptQuestionSnapshot::syncInProgress($lockedTest);
            return $question->refresh()->load('choices');
        });
        return response()->json(['data' => $question], 201);
    }

    public function update(Request $request, AssessmentTest $test, Question $question): JsonResponse
    {
        abort_unless($question->test_id === $test->id, 404);
        $data = $this->validated($request);
        $choices = $data['choices'] ?? null;
        unset($data['choices']);
        $updated = DB::transaction(function () use ($test, $question, $data, $choices) {
            $lockedTest = AssessmentTest::query()->whereKey($test->id)->lockForUpdate()->firstOrFail();
            $lockedQuestion = $lockedTest->questions()->whereKey($question->id)->lockForUpdate()->firstOrFail();
            if (array_key_exists('media_path', $data) && $lockedQuestion->media_path && !$lockedTest->attempts()->exists()) {
                Storage::disk('public')->delete($lockedQuestion->media_path);
            }
            $lockedQuestion->update($data);
            if ($choices !== null) {
                $lockedQuestion->choices()->update(['is_correct' => false]);
                $keepIds = [];
                foreach ($choices as $choice) {
                    $id = $choice['id'] ?? null;
                    unset($choice['id']);
                    if ($id) {
                        $existing = $lockedQuestion->choices()->whereKey($id)->firstOrFail();
                        $existing->update($choice);
                        $keepIds[] = $existing->id;
                    } else {
                        $created = $lockedQuestion->choices()->create($choice);
                        $keepIds[] = $created->id;
                    }
                }
                $lockedQuestion->choices()->whereNotIn('id', $keepIds ?: [0])->delete();
            }
            AttemptQuestionSnapshot::syncInProgress($lockedTest);
            return $lockedQuestion->refresh()->load('choices');
        });
        return response()->json(['data' => $updated]);
    }

    public function destroy(AssessmentTest $test, Question $question): JsonResponse
    {
        abort_unless($question->test_id === $test->id, 404);
        DB::transaction(function () use ($test, $question) {
            $lockedTest = AssessmentTest::query()->whereKey($test->id)->lockForUpdate()->firstOrFail();
            $lockedQuestion = $lockedTest->questions()->whereKey($question->id)->lockForUpdate()->firstOrFail();
            if (!$lockedTest->attempts()->exists()) $lockedQuestion->deleteMedia();
            $lockedQuestion->delete();
            QuestionPointAllocator::redistribute($lockedTest);
            AttemptQuestionSnapshot::syncInProgress($lockedTest);
        });
        return response()->json(null, 204);
    }

    private function validated(Request $request): array
    {
        $data = $request->validate([
            'prompt' => ['required', 'string', 'max:5000'],
            'answer' => ['nullable', 'string', 'max:'.config('epa.max_answer_length')],
            'clear_choices' => ['sometimes', 'boolean'],
            'media' => ['sometimes', 'nullable', 'file', 'max:20480', 'mimes:jpg,jpeg,png,webp,mp4,webm,mov'],
            'choices' => ['sometimes', 'array', 'max:'.config('epa.max_choices_per_question')],
            'choices.*.id' => ['sometimes', 'nullable', 'integer'],
            'choices.*.text' => ['required_with:choices', 'string', 'max:'.config('epa.max_answer_length')],
            'choices.*.is_correct' => ['required_with:choices', 'boolean'],
            'choices.*.position' => ['required_with:choices', 'integer', 'min:1'],
        ]);
        if ($request->boolean('clear_choices')) $data['choices'] = [];
        unset($data['clear_choices']);
        if (isset($data['choices']) && count($data['choices']) > 0) {
            if (count($data['choices']) < 2) {
                throw ValidationException::withMessages(['choices' => 'Tambahkan minimal dua pilihan jawaban.']);
            }
            $correct = array_values(array_filter($data['choices'], fn ($choice) => filter_var($choice['is_correct'], FILTER_VALIDATE_BOOLEAN)));
            if (count($correct) !== 1) {
                throw ValidationException::withMessages(['choices' => 'Pilih tepat satu jawaban yang benar.']);
            }
            $data['answer'] = null;
        } elseif (empty($data['answer'])) {
            throw ValidationException::withMessages(['answer' => 'Jawaban wajib diisi jika tidak menggunakan pilihan jawaban.']);
        }
        if (isset($data['media'])) {
            $file = $data['media'];
            $data['media_path'] = $file->store('questions', 'public');
            $data['media_type'] = str_starts_with($file->getMimeType(), 'image/') ? 'image' : 'video';
            unset($data['media']);
        }
        return $data;
    }
}
