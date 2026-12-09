<?php

namespace App\Http\Middleware;

use App\Models\ApiToken;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateApiToken
{
    public function handle(Request $request, Closure $next): Response
    {
        if (!VerifyFrontendOrigin::allows($request)) {
            return response()->json(['message' => 'Origin tidak diizinkan.'], 403);
        }

        $plainToken = $request->cookie(config('epa.auth_cookie_name'));
        if (!$plainToken || !preg_match('/^[a-f0-9]{64}$/', $plainToken)) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $token = ApiToken::query()->with('user.role')
            ->where('token_hash', hash('sha256', $plainToken))
            ->where(fn ($query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->first();

        if (!$token || !$token->user->is_active) return response()->json(['message' => 'Unauthenticated.'], 401);

        $request->setUserResolver(fn () => $token->user);
        $request->attributes->set('api_token', $token);
        return $next($request);
    }

}
