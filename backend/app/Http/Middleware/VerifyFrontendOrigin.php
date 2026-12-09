<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyFrontendOrigin
{
    public function handle(Request $request, Closure $next): Response
    {
        if (!self::allows($request)) {
            return response()->json(['message' => 'Origin tidak diizinkan.'], 403);
        }

        return $next($request);
    }

    public static function allows(Request $request): bool
    {
        if (in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true)) return true;
        $origin = rtrim((string) $request->headers->get('Origin'), '/');
        if ($origin === '') return false;
        if (in_array($origin, config('epa.cookie_allowed_origins', []), true)) return true;
        $originHost = parse_url($origin, PHP_URL_HOST);
        return is_string($originHost) && hash_equals(strtolower($request->getHost()), strtolower($originHost));
    }
}
