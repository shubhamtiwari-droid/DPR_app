<?php
/**
 * router.php — Single entry point for all /api/* requests
 *
 * Routing table (mirrors the original Express app):
 *   GET    /api/health
 *   POST   /api/auth/register
 *   POST   /api/auth/login
 *   GET    /api/auth/me
 *   GET    /api/entries           (+ ?date= ?month= ?year= ?emp=)
 *   POST   /api/entries
 *   POST   /api/entries/bulk
 *   PUT    /api/entries/{id}
 *   DELETE /api/entries/{id}
 *   DELETE /api/entries
 */

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/jwt.php';

// ── CORS headers (all responses) ─────────────────────────────────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Authorization');
header('Content-Type: application/json; charset=utf-8');

// OPTIONS preflight — browsers and Android WebView send this first
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ── Helpers ───────────────────────────────────────────────────────────────

/** Send JSON response and stop execution */
function send(int $code, array $data): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/** Parse JSON request body (equivalent to req.body in Express) */
function body(): array
{
    static $parsed = null;
    if ($parsed !== null)
        return $parsed;
    $raw = file_get_contents('php://input');
    $parsed = $raw ? (json_decode($raw, true) ?? []) : [];
    return $parsed;
}

/** Validate email format */
function valid_email(string $v): bool
{
    return (bool) filter_var($v, FILTER_VALIDATE_EMAIL);
}

// ── Parse the URL path ────────────────────────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];  // GET, POST, PUT, DELETE

// Extract path after /api/
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri = '/' . trim($uri, '/');

// Strip /api prefix → gives us e.g. /health, /auth/register, /entries/42
$path = preg_replace('#^/api#', '', $uri);
$path = '/' . ltrim($path, '/');

// ══════════════════════════════════════════════════════════════════════════
// ROUTES
// ══════════════════════════════════════════════════════════════════════════

// ── GET /api/health ───────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/health') {
    send(200, ['status' => 'ok', 'time' => date('c')]);
}

// ── POST /api/auth/register ───────────────────────────────────────────────
if ($method === 'POST' && $path === '/auth/register') {
    $b = body();
    $name = trim($b['name'] ?? '');
    $email = trim($b['email'] ?? '');
    $password = $b['password'] ?? '';

    if (strlen($name) < 2)
        send(400, ['field' => 'name', 'error' => 'Full name must be at least 2 characters.']);
    if (!valid_email($email))
        send(400, ['field' => 'email', 'error' => 'Please provide a valid email address.']);
    if (strlen($password) < 8)
        send(400, ['field' => 'password', 'error' => 'Password must be at least 8 characters.']);

    $db = get_db();
    $lc = strtolower($email);

    $dup = $db->prepare('SELECT id FROM users WHERE email = ?');
    $dup->execute([$lc]);
    if ($dup->fetch())
        send(409, ['field' => 'email', 'error' => 'An account with this email already exists.']);

    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    $stmt = $db->prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)');
    $stmt->execute([$name, $lc, $hash]);
    $id = (int) $db->lastInsertId();

    $user = ['id' => $id, 'email' => $lc, 'name' => $name];
    $token = jwt_sign($user);
    send(201, ['token' => $token, 'user' => $user]);
}

// ── POST /api/auth/login ──────────────────────────────────────────────────
if ($method === 'POST' && $path === '/auth/login') {
    $b = body();
    $email = trim($b['email'] ?? '');
    $password = $b['password'] ?? '';

    if (!$email || !$password)
        send(400, ['error' => 'Email and password are required.']);

    $db = get_db();
    $stmt = $db->prepare('SELECT * FROM users WHERE email = ?');
    $stmt->execute([strtolower($email)]);
    $user = $stmt->fetch();

    // Generic message — don't reveal whether email exists
    if (!$user || !password_verify($password, $user['password'])) {
        send(401, ['error' => 'Incorrect email or password.']);
    }

    $payload = ['id' => (int) $user['id'], 'email' => $user['email'], 'name' => $user['name']];
    $token = jwt_sign($payload);
    send(200, ['token' => $token, 'user' => $payload]);
}

// ── GET /api/auth/me ──────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/auth/me') {
    $auth = require_auth();
    $db = get_db();
    $stmt = $db->prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
    $stmt->execute([$auth['id']]);
    $user = $stmt->fetch();
    if (!$user)
        send(404, ['error' => 'User not found.']);
    $user['id'] = (int) $user['id'];
    send(200, ['user' => $user]);
}

// ── GET /api/entries ──────────────────────────────────────────────────────
if ($method === 'GET' && $path === '/entries') {
    $auth = require_auth();
    $db = get_db();
    $uid = $auth['id'];

    $sql = 'SELECT * FROM entries WHERE user_id = ?';
    $args = [$uid];

    if (!empty($_GET['date'])) {
        $sql .= ' AND date = ?';
        $args[] = $_GET['date'];
    }
    if (!empty($_GET['year'])) {
        $sql .= ' AND date LIKE ?';
        $args[] = $_GET['year'] . '%';
    }
    if (!empty($_GET['month'])) {
        $sql .= ' AND MONTH(date) = ?';
        $args[] = (int) $_GET['month'];
    }
    if (!empty($_GET['emp'])) {
        $sql .= ' AND emp = ?';
        $args[] = $_GET['emp'];
    }

    $sql .= ' ORDER BY date ASC, id ASC';

    $stmt = $db->prepare($sql);
    $stmt->execute($args);
    $rows = $stmt->fetchAll();

    // Cast id and user_id to int so JSON looks the same as Node.js
    foreach ($rows as &$r) {
        $r['id'] = (int) $r['id'];
        $r['user_id'] = (int) $r['user_id'];
    }
    send(200, ['entries' => $rows]);
}

// ── POST /api/entries/bulk ────────────────────────────────────────────────
// Must come BEFORE /entries POST to match before the shorter path
if ($method === 'POST' && $path === '/entries/bulk') {
    $auth = require_auth();
    $db = get_db();
    $uid = $auth['id'];
    $entries = body()['entries'] ?? [];

    if (!is_array($entries) || count($entries) === 0) {
        send(400, ['error' => 'entries array is required.']);
    }

    $insert = $db->prepare('
        INSERT INTO entries (user_id, srno, date, day, emp, des, task, pages, work, ext)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ');

    $db->beginTransaction();
    try {
        foreach ($entries as $e) {
            $insert->execute([
                $uid,
                $e['srno'] ?? null,
                $e['date'] ?? '',
                $e['day'] ?? null,
                $e['emp'] ?? '',
                $e['des'] ?? null,
                $e['task'] ?? null,
                $e['pages'] ?? 'N.A',
                $e['work'] ?? null,
                $e['ext'] ?? '—',
            ]);
        }
        $db->commit();
        send(201, ['inserted' => count($entries)]);
    } catch (Throwable $e) {
        $db->rollBack();
        send(500, ['error' => 'Bulk import failed: ' . $e->getMessage()]);
    }
}

// ── POST /api/entries ─────────────────────────────────────────────────────
if ($method === 'POST' && $path === '/entries') {
    $auth = require_auth();
    $db = get_db();
    $uid = $auth['id'];
    $b = body();

    if (empty($b['date']) || empty($b['emp'])) {
        send(400, ['error' => 'date and emp are required.']);
    }

    $stmt = $db->prepare('
        INSERT INTO entries (user_id, srno, date, day, emp, des, task, pages, work, ext)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ');
    $stmt->execute([
        $uid,
        $b['srno'] ?? null,
        $b['date'],
        $b['day'] ?? null,
        $b['emp'],
        $b['des'] ?? null,
        $b['task'] ?? null,
        $b['pages'] ?? 'N.A',
        $b['work'] ?? null,
        $b['ext'] ?? '—',
    ]);

    $id = (int) $db->lastInsertId();
    $fetch = $db->prepare('SELECT * FROM entries WHERE id = ?');
    $fetch->execute([$id]);
    $entry = $fetch->fetch();
    $entry['id'] = (int) $entry['id'];
    $entry['user_id'] = (int) $entry['user_id'];
    send(201, ['entry' => $entry]);
}

// ── Routes with /{id} — extract numeric segment ───────────────────────────
// Matches: /entries/42
if (preg_match('#^/entries/(\d+)$#', $path, $m)) {
    $auth = require_auth();
    $db = get_db();
    $uid = $auth['id'];
    $entry_id = (int) $m[1];

    // ── PUT /api/entries/{id} ─────────────────────────────────────────────
    if ($method === 'PUT') {
        // Verify ownership
        $chk = $db->prepare('SELECT id FROM entries WHERE id = ? AND user_id = ?');
        $chk->execute([$entry_id, $uid]);
        if (!$chk->fetch())
            send(404, ['error' => 'Entry not found.']);

        $b = body();
        $db->prepare('
            UPDATE entries SET srno=?, date=?, day=?, emp=?, des=?, task=?, pages=?, work=?, ext=?
            WHERE id = ? AND user_id = ?
        ')->execute([
                    $b['srno'] ?? null,
                    $b['date'] ?? '',
                    $b['day'] ?? null,
                    $b['emp'] ?? '',
                    $b['des'] ?? null,
                    $b['task'] ?? null,
                    $b['pages'] ?? 'N.A',
                    $b['work'] ?? null,
                    $b['ext'] ?? '—',
                    $entry_id,
                    $uid,
                ]);

        $fetch = $db->prepare('SELECT * FROM entries WHERE id = ?');
        $fetch->execute([$entry_id]);
        $entry = $fetch->fetch();
        $entry['id'] = (int) $entry['id'];
        $entry['user_id'] = (int) $entry['user_id'];
        send(200, ['entry' => $entry]);
    }

    // ── DELETE /api/entries/{id} ──────────────────────────────────────────
    if ($method === 'DELETE') {
        $stmt = $db->prepare('DELETE FROM entries WHERE id = ? AND user_id = ?');
        $stmt->execute([$entry_id, $uid]);
        if ($stmt->rowCount() === 0)
            send(404, ['error' => 'Entry not found.']);
        send(200, ['deleted' => $entry_id]);
    }
}

// ── DELETE /api/entries (clear all) ──────────────────────────────────────
if ($method === 'DELETE' && $path === '/entries') {
    $auth = require_auth();
    $db = get_db();
    $db->prepare('DELETE FROM entries WHERE user_id = ?')->execute([$auth['id']]);
    send(200, ['message' => 'All entries deleted.']);
}

// ── 404 fallback ──────────────────────────────────────────────────────────
send(404, ['error' => "Route $method $path not found."]);
