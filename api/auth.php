<?php
// ============================================================
// Zatuna LMS - Authentication & Profile API
// ============================================================
require_once __DIR__ . '/config.php';

$action = $_GET['action'] ?? '';
$pdo = getDB();

if ($action === 'me') {
    if (empty($_SESSION['user_id'])) {
        jsonResponse(['ok' => true, 'user' => null]);
    }
    $stmt = $pdo->prepare('SELECT user_id, first_name, last_name, email, role, status, created_at FROM users WHERE user_id = ? LIMIT 1');
    $stmt->execute([$_SESSION['user_id']]);
    $u = $stmt->fetch();
    if (!$u || $u['status'] !== 'Active') {
        session_unset();
        jsonResponse(['ok' => true, 'user' => null]);
    }
    jsonResponse(['ok' => true, 'user' => formatUserRow($u)]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$input = getJsonInput();

if ($action === 'login') {
    $email = strtolower(trim($input['email'] ?? ''));
    $password = (string)($input['password'] ?? '');

    if (!$email || !$password) {
        jsonResponse(['ok' => false, 'error' => 'Email and password are required.'], 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $u = $stmt->fetch();

    if (!$u || !password_verify($password, $u['password'])) {
        jsonResponse(['ok' => false, 'error' => 'Invalid email or password.'], 401);
    }

    if ($u['status'] !== 'Active') {
        jsonResponse(['ok' => false, 'error' => 'Account is ' . strtolower($u['status']) . '. Please contact an administrator.'], 403);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$u['user_id'];
    $_SESSION['role'] = $u['role'];

    jsonResponse(['ok' => true, 'user' => formatUserRow($u)]);
}

if ($action === 'register') {
    $fullName = trim($input['name'] ?? '');
    $email = strtolower(trim($input['email'] ?? ''));
    $password = (string)($input['password'] ?? '');
    $role = $input['role'] ?? 'Student';

    if (!in_array($role, ['Student', 'Instructor'], true)) {
        jsonResponse(['ok' => false, 'error' => 'Invalid role selected. Allowed roles: Student or Instructor.'], 400);
    }

    if (!$fullName || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 4) {
        jsonResponse(['ok' => false, 'error' => 'Valid full name, email, and password (min 4 chars) are required.'], 400);
    }

    $check = $pdo->prepare('SELECT user_id FROM users WHERE email = ? LIMIT 1');
    $check->execute([$email]);
    if ($check->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'An account with this email already exists.'], 409);
    }

    $parts = preg_split('/\s+/', $fullName, 2);
    $firstName = $parts[0];
    $lastName = $parts[1] ?? '';

    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);

    // Server-side allowlist ensures users can only self-register as Student or Instructor (never Manager)
    $stmt = $pdo->prepare('INSERT INTO users (first_name, last_name, email, password, role, status) VALUES (?, ?, ?, ?, ?, "Active")');
    $stmt->execute([$firstName, $lastName, $email, $hash, $role]);
    $newId = (int)$pdo->lastInsertId();

    $fetch = $pdo->prepare('SELECT user_id, first_name, last_name, email, role, status, created_at FROM users WHERE user_id = ?');
    $fetch->execute([$newId]);
    $user = $fetch->fetch();

    session_regenerate_id(true);
    $_SESSION['user_id'] = $newId;
    $_SESSION['role'] = $role;

    jsonResponse(['ok' => true, 'user' => formatUserRow($user)], 201);
}

if ($action === 'social_login') {
    $provider = strtolower(trim($input['provider'] ?? ''));
    $fullName = trim($input['name'] ?? '');
    $email = strtolower(trim($input['email'] ?? ''));
    $role = $input['role'] ?? 'Student';

    if (!in_array($provider, ['google', 'github'], true)) {
        jsonResponse(['ok' => false, 'error' => 'Unsupported social login provider.'], 400);
    }

    if (!in_array($role, ['Student', 'Instructor'], true)) {
        jsonResponse(['ok' => false, 'error' => 'Invalid role selected. Allowed roles: Student or Instructor.'], 400);
    }

    if (!$fullName || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonResponse(['ok' => false, 'error' => 'Valid full name and email are required.'], 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $existing = $stmt->fetch();

    if ($existing) {
        if ($existing['status'] !== 'Active') {
            jsonResponse(['ok' => false, 'error' => 'Account is ' . strtolower($existing['status']) . '. Please contact an administrator.'], 403);
        }
        if ($existing['role'] === 'Manager') {
            jsonResponse(['ok' => false, 'error' => 'Manager accounts must sign in using email and password.'], 403);
        }

        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$existing['user_id'];
        $_SESSION['role'] = $existing['role'];

        jsonResponse([
            'ok' => true,
            'user' => formatUserRow($existing),
            'isNew' => false,
            'provider' => $provider,
        ]);
    }

    $parts = preg_split('/\s+/', $fullName, 2);
    $firstName = $parts[0];
    $lastName = $parts[1] ?? '';

    $randomSecret = bin2hex(random_bytes(16));
    $hash = password_hash($randomSecret, PASSWORD_BCRYPT, ['cost' => 10]);

    $insert = $pdo->prepare('INSERT INTO users (first_name, last_name, email, password, role, status) VALUES (?, ?, ?, ?, ?, "Active")');
    $insert->execute([$firstName, $lastName, $email, $hash, $role]);
    $newId = (int)$pdo->lastInsertId();

    $fetch = $pdo->prepare('SELECT user_id, first_name, last_name, email, role, status, created_at FROM users WHERE user_id = ?');
    $fetch->execute([$newId]);
    $user = $fetch->fetch();

    session_regenerate_id(true);
    $_SESSION['user_id'] = $newId;
    $_SESSION['role'] = $role;

    jsonResponse([
        'ok' => true,
        'user' => formatUserRow($user),
        'isNew' => true,
        'provider' => $provider,
    ], 201);
}

if ($action === 'logout') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    jsonResponse(['ok' => true]);
}

if ($action === 'update_profile') {
    $user = requireAuth();
    $fullName = trim($input['name'] ?? '');
    $email = strtolower(trim($input['email'] ?? ''));

    if (!$fullName || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonResponse(['ok' => false, 'error' => 'Valid name and email are required.'], 400);
    }

    if ($email !== $user['email']) {
        $check = $pdo->prepare('SELECT user_id FROM users WHERE email = ? AND user_id != ? LIMIT 1');
        $check->execute([$email, $user['user_id']]);
        if ($check->fetch()) {
            jsonResponse(['ok' => false, 'error' => 'Email is already in use by another account.'], 409);
        }
    }

    $parts = preg_split('/\s+/', $fullName, 2);
    $firstName = $parts[0];
    $lastName = $parts[1] ?? '';

    $stmt = $pdo->prepare('UPDATE users SET first_name = ?, last_name = ?, email = ? WHERE user_id = ?');
    $stmt->execute([$firstName, $lastName, $email, $user['user_id']]);

    $fetch = $pdo->prepare('SELECT user_id, first_name, last_name, email, role, status, created_at FROM users WHERE user_id = ?');
    $fetch->execute([$user['user_id']]);
    jsonResponse(['ok' => true, 'user' => formatUserRow($fetch->fetch())]);
}

jsonResponse(['ok' => false, 'error' => 'Unknown auth action.'], 400);
