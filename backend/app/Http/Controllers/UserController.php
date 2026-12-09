<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(): JsonResponse
    {
        $role = config('epa.roles.employee');
        $users = User::query()->whereHas('role', fn ($query) => $query->where('key', $role))
            ->select(['id', 'role_id', 'name', 'email', 'is_active', 'created_at'])
            ->orderBy('name')->orderBy('id')->paginate(50);
        return response()->json(['data' => $users]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:254', 'unique:users,email'],
            'password' => ['required', 'string', 'min:12', 'max:200'],
        ]);
        $data['email'] = strtolower($data['email']);
        $role = Role::query()->where('key', config('epa.roles.employee'))->firstOrFail();
        $user = User::create(['role_id' => $role->id, ...$data]);
        return response()->json(['data' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'is_active' => $user->is_active]], 201);
    }

    public function deactivate(User $user): JsonResponse
    {
        abort_unless($user->role()->where('key', config('epa.roles.employee'))->exists(), 404);
        $user->update(['is_active' => false]);
        $user->apiTokens()->delete();
        return response()->json(['data' => ['id' => $user->id, 'is_active' => false]]);
    }
}
