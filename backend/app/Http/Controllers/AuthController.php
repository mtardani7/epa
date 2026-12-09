<?php

namespace App\Http\Controllers;

use App\Models\ApiToken;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:254'], 'password' => ['required', 'string', 'max:200']]);
        $key = strtolower($data['email']).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts('epa-login:'.$key, 5)) {
            return response()->json(['message' => 'Terlalu banyak percobaan masuk. Coba lagi sebentar.'], 429);
        }

        $user = User::query()->with('role')->where('email', strtolower($data['email']))->first();
        if (!$user || !$user->is_active || !Hash::check($data['password'], $user->password)) {
            RateLimiter::hit('epa-login:'.$key, 60);
            return response()->json(['message' => 'Email atau kata sandi tidak sesuai.'], 401);
        }

        RateLimiter::clear('epa-login:'.$key);
        $plainToken = bin2hex(random_bytes(32));
        ApiToken::create([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $plainToken),
            'expires_at' => now()->addDays(config('epa.api_token_days')),
            'created_at' => now(),
        ]);

        return response()->json(['data' => ['user' => $this->userData($user)]])
            ->withCookie($this->authCookie($plainToken, config('epa.api_token_days') * 1440));
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->userData($request->user()->load('role'))]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->attributes->get('api_token')?->delete();
        return response()->json(null, 204)->withCookie($this->authCookie('', -1));
    }

    private function authCookie(string $value, int $minutes)
    {
        return cookie(
            config('epa.auth_cookie_name'),
            $value,
            $minutes,
            config('epa.auth_cookie_path'),
            null,
            (bool) config('epa.auth_cookie_secure'),
            true,
            false,
            config('epa.auth_cookie_same_site'),
        );
    }

    private function userData(User $user): array
    {
        return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role->key];
    }
}
