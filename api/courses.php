<?php
// ============================================================
// Zatuna LMS - Public Catalog & Enrollment API
// ============================================================
require_once __DIR__ . '/config.php';

$pdo = getDB();
$action = $_GET['action'] ?? 'list';

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'list') {
    $stmt = $pdo->query("
        SELECT
            c.course_id,
            c.title,
            c.description,
            c.type,
            c.price,
            c.duration_hours,
            c.level,
            c.image,
            c.video_url,
            c.status,
            cat.name AS category,
            TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS instructor,
            (SELECT COUNT(*) FROM lesson l WHERE l.course_id = c.course_id) AS lesson_count
        FROM course c
        JOIN category cat ON c.category_id = cat.category_id
        JOIN users u ON c.instructor_id = u.user_id
        WHERE c.status = 'Published'
        ORDER BY c.course_id ASC
    ");
    $rows = $stmt->fetchAll();

    $courses = array_map(function ($r) {
        $codePrefix = $r['type'] === 'free' ? 'FREE' : 'PAID';
        return [
            'course_id' => (int)$r['course_id'],
            'id' => $codePrefix . '-COURSE-' . str_pad((string)$r['course_id'], 2, '0', STR_PAD_LEFT),
            'title' => $r['title'],
            'instructor' => $r['instructor'],
            'durationHours' => (int)($r['duration_hours'] ?? 0),
            'category' => $r['category'],
            'type' => $r['type'],
            'price' => (float)$r['price'],
            'currency' => '$',
            'level' => $r['level'],
            'image' => $r['image'] ?: '',
            'videoUrl' => $r['video_url'] ?: '',
            'description' => $r['description'] ?: '',
            'lessonCount' => (int)$r['lesson_count'],
        ];
    }, $rows);

    $catStmt = $pdo->query("SELECT category_id, name FROM category ORDER BY category_id ASC");
    $categories = $catStmt->fetchAll();

    $enrolledIds = [];
    if (!empty($_SESSION['user_id'])) {
        $eStmt = $pdo->prepare("SELECT course_id FROM enrollment WHERE student_id = ?");
        $eStmt->execute([$_SESSION['user_id']]);
        $enrolledIds = array_map('intval', $eStmt->fetchAll(PDO::FETCH_COLUMN));
    }

    jsonResponse([
        'ok' => true,
        'courses' => $courses,
        'categories' => array_column($categories, 'name'),
        'enrolledCourseIds' => $enrolledIds,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'enroll') {
    $user = requireRole(['Student']);
    $input = getJsonInput();
    $courseId = (int)($input['course_id'] ?? 0);

    if ($courseId <= 0) {
        jsonResponse(['ok' => false, 'error' => 'Invalid course ID.'], 400);
    }

    $cStmt = $pdo->prepare("SELECT course_id, title, status FROM course WHERE course_id = ? LIMIT 1");
    $cStmt->execute([$courseId]);
    $course = $cStmt->fetch();
    if (!$course || $course['status'] !== 'Published') {
        jsonResponse(['ok' => false, 'error' => 'Course is not available for enrollment.'], 404);
    }

    $exists = $pdo->prepare("SELECT enrollment_id FROM enrollment WHERE student_id = ? AND course_id = ? LIMIT 1");
    $exists->execute([$user['user_id'], $courseId]);
    if ($exists->fetch()) {
        jsonResponse(['ok' => true, 'alreadyEnrolled' => true, 'message' => 'You are already enrolled in this course.']);
    }

    $ins = $pdo->prepare("INSERT INTO enrollment (student_id, course_id, status, completed_lessons) VALUES (?, ?, 'Not Started', 0)");
    $ins->execute([$user['user_id'], $courseId]);

    jsonResponse([
        'ok' => true,
        'alreadyEnrolled' => false,
        'message' => 'Enrolled in "' . $course['title'] . '" successfully!'
    ], 201);
}

jsonResponse(['ok' => false, 'error' => 'Invalid courses request.'], 400);
