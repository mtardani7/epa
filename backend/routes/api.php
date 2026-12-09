<?php

use App\Http\Controllers\QuestionController;
use App\Http\Controllers\TestController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\AdminAttemptController;
use Illuminate\Support\Facades\Route;

Route::post('auth/login', [AuthController::class, 'login'])->middleware('frontend.origin');
Route::middleware('api.token')->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);

    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::apiResource('tests', TestController::class);
        Route::patch('tests/{test}/status', [TestController::class, 'updateStatus']);
        Route::get('tests/{test}/questions', [QuestionController::class, 'index']);
        Route::post('tests/{test}/questions', [QuestionController::class, 'store']);
        Route::put('tests/{test}/questions/{question}', [QuestionController::class, 'update']);
        Route::post('tests/{test}/questions/{question}', [QuestionController::class, 'update']);
        Route::delete('tests/{test}/questions/{question}', [QuestionController::class, 'destroy']);
        Route::get('employees', [UserController::class, 'index']);
        Route::post('employees', [UserController::class, 'store']);
        Route::delete('employees/{user}', [UserController::class, 'deactivate']);
        Route::get('attempts', [AdminAttemptController::class, 'index']);
        Route::post('attempts/{attempt}/reset', [AdminAttemptController::class, 'reset']);
    });

    Route::middleware('role:employee')->prefix('employee')->group(function () {
        Route::get('tests', [EmployeeController::class, 'tests']);
        Route::post('tests/{test}/attempts', [EmployeeController::class, 'start']);
        Route::get('attempts/{attempt}', [EmployeeController::class, 'show']);
        Route::post('attempts/{attempt}/submit', [EmployeeController::class, 'submit']);
    });
});
