<?php
/**
 * jwt.php — Minimal HS256 JWT in pure PHP (no Composer, no libraries)
 *
 * Produces tokens 100% compatible with the jsonwebtoken Node.js library
 * that the original backend used.
 */

require_once __DIR__ . '/config.php';

// ── Encoding helpers ──────────────────────────────────────────────────────
function base64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode(string $data): string
{
    return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', 3 - (3 + strlen($data)) % 4));
}

// ── jwt_sign : create a signed token ─────────────────────────────────────
function jwt_sign(array $payload): string
{
    $header = base64url_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $now = time();
    $payload = array_merge($payload, ['iat' => $now, 'exp' => $now + JWT_EXPIRY]);
    $payload = base64url_encode(json_encode($payload));
    $signature = base64url_encode(hash_hmac('sha256', "$header.$payload", JWT_SECRET, true));
    return "$header.$payload.$signature";
}

// ── jwt_verify : verify + decode, returns payload array or null on failure ─
function jwt_verify(string $token): ?array
{
    $parts = explode('.', $token);
    if (count($parts) !== 3)
        return null;

    [$header, $payload, $signature] = $parts;

    // Check signature
    $expected = base64url_encode(hash_hmac('sha256', "$header.$payload", JWT_SECRET, true));
    if (!hash_equals($expected, $signature))
        return null;

    $data = json_decode(base64url_decode($payload), true);
    if (!$data)
        return null;

    // Check expiry
    if (isset($data['exp']) && $data['exp'] < time())
        return null;

    return $data;
}

// ── require_auth : read Bearer token, return payload or send 401 ──────────
function require_auth(): array
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!$header)
        $header = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';

    // Fallback 1: X-Authorization (often bypasses host stripping)
    if (!$header)
        $header = $_SERVER['HTTP_X_AUTHORIZATION'] ?? '';

    // Fallback 2: search in all headers
    if (!$header && function_exists('getallheaders')) {
        $all = getallheaders();
        // Check both standard and X- variants
        $header = $all['Authorization'] ?? $all['authorization'] ??
            $all['X-Authorization'] ?? $all['x-authorization'] ?? '';
    }

    if (!str_starts_with($header, 'Bearer ')) {
        send(401, ['error' => 'No token provided. Please sign in.']);
    }

    $token = substr($header, 7);
    $payload = jwt_verify($token);

    if (!$payload) {
        send(401, ['error' => 'Session expired or invalid token. Please sign in again.']);
    }

    return $payload; // ['id', 'email', 'name', 'iat', 'exp']
}
