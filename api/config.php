<?php
// ============================================================
// Zatuna LMS - Database Configuration & Security Helpers
// ============================================================

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json; charset=utf-8');

define('DB_HOST', '127.0.0.1');
define('DB_NAME', 'zatuna');
define('DB_USER', 'root');
define('DB_PASS', '');

function getDB(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        try {
            $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException $e) {
            jsonResponse([
                'ok' => false,
                'error' => 'Database connection failed. Make sure MySQL is running in XAMPP and database "zatuna" exists.'
            ], 500);
        }
    }
    return $pdo;
}

function jsonResponse(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function getJsonInput(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return $_POST ?: [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function formatUserRow(array $u): array {
    $fullName = trim(($u['first_name'] ?? '') . ' ' . ($u['last_name'] ?? ''));
    return [
        'user_id' => (int)$u['user_id'],
        'first_name' => $u['first_name'],
        'last_name' => $u['last_name'],
        'name' => $fullName ?: $u['email'],
        'email' => $u['email'],
        'role' => $u['role'],
        'status' => $u['status'],
        'created_at' => $u['created_at'] ?? null,
    ];
}

function requireAuth(): array {
    if (empty($_SESSION['user_id'])) {
        jsonResponse(['ok' => false, 'error' => 'Authentication required. Please sign in.'], 401);
    }

    $pdo = getDB();
    $stmt = $pdo->prepare('SELECT user_id, first_name, last_name, email, role, status, created_at FROM users WHERE user_id = ? LIMIT 1');
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();

    if (!$user) {
        session_unset();
        session_destroy();
        jsonResponse(['ok' => false, 'error' => 'Account no longer exists.'], 401);
    }

    if ($user['status'] !== 'Active') {
        session_unset();
        session_destroy();
        jsonResponse(['ok' => false, 'error' => 'Your account is ' . strtolower($user['status']) . '. Contact support.'], 403);
    }

    return formatUserRow($user);
}

function requireRole(array $allowedRoles): array {
    $user = requireAuth();
    if (!in_array($user['role'], $allowedRoles, true)) {
        jsonResponse(['ok' => false, 'error' => 'Access denied. Insufficient permissions for your role.'], 403);
    }
    return $user;
}
