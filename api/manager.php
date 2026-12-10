<?php
// ============================================================
// Zatuna LMS - Manager Dashboard API (RBAC: Manager only)
// ============================================================
require_once __DIR__ . '/config.php';

$user = requireRole(['Manager']);
$pdo = getDB();
$action = $_GET['action'] ?? 'dashboard';
$managerId = $user['user_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'dashboard') {
    // 1. Platform stats from real MySQL counts
    $totalStudents = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'Student'")->fetchColumn();
    $totalInstructors = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'Instructor'")->fetchColumn();
    $totalManagers = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'Manager'")->fetchColumn();
    $totalCourses = (int)$pdo->query("SELECT COUNT(*) FROM course")->fetchColumn();
    $publishedCourses = (int)$pdo->query("SELECT COUNT(*) FROM course WHERE status = 'Published'")->fetchColumn();
    $pendingCount = (int)$pdo->query("SELECT COUNT(*) FROM course WHERE status = 'Pending'")->fetchColumn();
    $totalEnrollments = (int)$pdo->query("SELECT COUNT(*) FROM enrollment")->fetchColumn();
    $completedEnrollments = (int)$pdo->query("SELECT COUNT(*) FROM enrollment WHERE status = 'Completed'")->fetchColumn();
    $activeUsers = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE status = 'Active'")->fetchColumn();
    $completionRate = $totalEnrollments > 0 ? (int)round(($completedEnrollments / $totalEnrollments) * 100) : 0;

    // 2. All users
    $uStmt = $pdo->query("
        SELECT
            u.user_id,
            TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS name,
            u.email,
            u.role,
            u.status,
            u.created_at,
            CASE
                WHEN u.role = 'Instructor' THEN (SELECT COUNT(*) FROM course c WHERE c.instructor_id = u.user_id)
                WHEN u.role = 'Student' THEN (SELECT COUNT(*) FROM enrollment e WHERE e.student_id = u.user_id)
                ELSE 0
            END AS courses_count
        FROM users u
        ORDER BY u.user_id ASC
    ");
    $users = array_map(function ($r) {
        return [
            'user_id' => (int)$r['user_id'],
            'name' => $r['name'],
            'email' => $r['email'],
            'role' => $r['role'],
            'status' => $r['status'],
            'lastActive' => substr($r['created_at'], 0, 10),
            'courses' => (int)$r['courses_count'],
        ];
    }, $uStmt->fetchAll());

    // 3. All courses
    $cStmt = $pdo->query("
        SELECT
            c.course_id,
            c.title,
            c.type,
            c.price,
            c.level,
            c.status,
            c.duration_hours,
            cat.name AS category,
            TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS instructor,
            (SELECT COUNT(*) FROM lesson l WHERE l.course_id = c.course_id) AS lessons_count,
            (SELECT COUNT(*) FROM enrollment e WHERE e.course_id = c.course_id) AS enrollments_count
        FROM course c
        JOIN category cat ON c.category_id = cat.category_id
        JOIN users u ON c.instructor_id = u.user_id
        ORDER BY (c.status = 'Pending') DESC, c.course_id ASC
    ");
    $courses = array_map(function ($c) {
        return [
            'course_id' => (int)$c['course_id'],
            'title' => $c['title'],
            'instructor' => $c['instructor'],
            'category' => $c['category'],
            'type' => $c['type'],
            'price' => (float)$c['price'],
            'level' => $c['level'],
            'status' => $c['status'],
            'lessons' => (int)$c['lessons_count'],
            'enrollments' => (int)$c['enrollments_count'],
        ];
    }, $cStmt->fetchAll());

    $pendingCourses = array_values(array_filter($courses, fn($c) => $c['status'] === 'Pending'));

    // 4. Categories
    $catStmt = $pdo->query("
        SELECT cat.category_id, cat.name, COUNT(c.course_id) AS course_count
        FROM category cat
        LEFT JOIN course c ON c.category_id = cat.category_id
        GROUP BY cat.category_id, cat.name
        ORDER BY cat.category_id ASC
    ");
    $categories = $catStmt->fetchAll();

    jsonResponse([
        'ok' => true,
        'stats' => [
            'totalStudents' => $totalStudents,
            'totalInstructors' => $totalInstructors,
            'totalManagers' => $totalManagers,
            'totalCourses' => $totalCourses,
            'publishedCourses' => $publishedCourses,
            'pendingCoursesCount' => $pendingCount,
            'totalEnrollments' => $totalEnrollments,
            'activeUsers' => $activeUsers,
            'completionRate' => $completionRate,
        ],
        'users' => $users,
        'courses' => $courses,
        'pendingCourses' => $pendingCourses,
        'categories' => $categories,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$input = getJsonInput();

if ($action === 'update_user_status') {
    $targetId = (int)($input['user_id'] ?? 0);
    $status = $input['status'] ?? '';

    if ($targetId <= 0 || !in_array($status, ['Active', 'Inactive', 'Suspended'], true)) {
        jsonResponse(['ok' => false, 'error' => 'Invalid user ID or status.'], 400);
    }
    if ($targetId === $managerId && $status !== 'Active') {
        jsonResponse(['ok' => false, 'error' => 'You cannot suspend or deactivate your own account.'], 400);
    }

    $stmt = $pdo->prepare("UPDATE users SET status = ? WHERE user_id = ?");
    $stmt->execute([$status, $targetId]);
    jsonResponse(['ok' => true, 'message' => 'User status updated to ' . $status . '.']);
}

if ($action === 'update_user_role') {
    $targetId = (int)($input['user_id'] ?? 0);
    $role = $input['role'] ?? '';

    if ($targetId <= 0 || !in_array($role, ['Student', 'Instructor', 'Manager'], true)) {
        jsonResponse(['ok' => false, 'error' => 'Invalid user ID or role.'], 400);
    }
    if ($targetId === $managerId && $role !== 'Manager') {
        jsonResponse(['ok' => false, 'error' => 'You cannot remove your own Manager role.'], 400);
    }

    $stmt = $pdo->prepare("UPDATE users SET role = ? WHERE user_id = ?");
    $stmt->execute([$role, $targetId]);
    jsonResponse(['ok' => true, 'message' => 'User role updated to ' . $role . '.']);
}

if ($action === 'create_user') {
    $fullName = trim($input['name'] ?? '');
    $email = strtolower(trim($input['email'] ?? ''));
    $password = (string)($input['password'] ?? '1234');
    $role = in_array($input['role'] ?? '', ['Student', 'Instructor', 'Manager'], true) ? $input['role'] : 'Student';

    if (!$fullName || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 4) {
        jsonResponse(['ok' => false, 'error' => 'Valid name, email, and password (min 4 chars) are required.'], 400);
    }

    $check = $pdo->prepare("SELECT user_id FROM users WHERE email = ? LIMIT 1");
    $check->execute([$email]);
    if ($check->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'Email already exists.'], 409);
    }

    $parts = preg_split('/\s+/', $fullName, 2);
    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);

    $stmt = $pdo->prepare("INSERT INTO users (first_name, last_name, email, password, role, status) VALUES (?, ?, ?, ?, ?, 'Active')");
    $stmt->execute([$parts[0], $parts[1] ?? '', $email, $hash, $role]);

    jsonResponse(['ok' => true, 'user_id' => (int)$pdo->lastInsertId(), 'message' => 'User created successfully!'], 201);
}

if ($action === 'review_course') {
    $courseId = (int)($input['course_id'] ?? 0);
    $status = $input['status'] ?? '';

    if ($courseId <= 0 || !in_array($status, ['Published', 'Rejected', 'Archived', 'Draft'], true)) {
        jsonResponse(['ok' => false, 'error' => 'Invalid course ID or status.'], 400);
    }

    $stmt = $pdo->prepare("UPDATE course SET status = ? WHERE course_id = ?");
    $stmt->execute([$status, $courseId]);
    jsonResponse(['ok' => true, 'message' => 'Course status updated to ' . $status . '.']);
}

if ($action === 'add_category') {
    $name = trim($input['name'] ?? '');
    if (!$name) {
        jsonResponse(['ok' => false, 'error' => 'Category name is required.'], 400);
    }
    $check = $pdo->prepare("SELECT category_id FROM category WHERE name = ? LIMIT 1");
    $check->execute([$name]);
    if ($check->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'Category already exists.'], 409);
    }
    $stmt = $pdo->prepare("INSERT INTO category (name) VALUES (?)");
    $stmt->execute([$name]);
    jsonResponse(['ok' => true, 'message' => 'Category added!'], 201);
}

jsonResponse(['ok' => false, 'error' => 'Unknown manager action.'], 400);
