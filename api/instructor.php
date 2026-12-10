<?php
// ============================================================
// Zatuna LMS - Instructor Dashboard API (RBAC: Instructor only)
// ============================================================
require_once __DIR__ . '/config.php';

$user = requireRole(['Instructor']);
$pdo = getDB();
$action = $_GET['action'] ?? 'dashboard';
$instructorId = $user['user_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'dashboard') {
    // 1. Courses owned by this instructor
    $cStmt = $pdo->prepare("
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
            (SELECT COUNT(*) FROM lesson l WHERE l.course_id = c.course_id) AS real_lessons,
            (SELECT COUNT(*) FROM enrollment e WHERE e.course_id = c.course_id) AS students_count
        FROM course c
        JOIN category cat ON c.category_id = cat.category_id
        WHERE c.instructor_id = ?
        ORDER BY c.course_id DESC
    ");
    $cStmt->execute([$instructorId]);
    $courseRows = $cStmt->fetchAll();

    $courses = [];
    foreach ($courseRows as $r) {
        $totalLessons = max(1, (int)$r['real_lessons'] ?: (int)($r['duration_hours'] ?? 5));
        $avgStmt = $pdo->prepare("SELECT AVG(LEAST(100, ROUND((completed_lessons / ?) * 100))) FROM enrollment WHERE course_id = ?");
        $avgStmt->execute([$totalLessons, $r['course_id']]);
        $avgCompletion = (int)round((float)($avgStmt->fetchColumn() ?? 0));

        $courses[] = [
            'course_id' => (int)$r['course_id'],
            'title' => $r['title'],
            'status' => $r['status'],
            'students' => (int)$r['students_count'],
            'lessons' => (int)$r['real_lessons'],
            'completionRate' => $avgCompletion,
            'category' => $r['category'],
            'level' => $r['level'],
            'type' => $r['type'],
            'price' => (float)$r['price'],
            'image' => $r['image'] ?: 'images/courses/free-04.svg',
        ];
    }

    // 2. Students enrolled ONLY in this instructor's courses
    $sStmt = $pdo->prepare("
        SELECT
            u.user_id,
            TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS name,
            u.email,
            c.course_id,
            c.title AS course,
            c.duration_hours,
            e.enrolled_at,
            e.completed_lessons,
            e.status,
            (SELECT COUNT(*) FROM lesson l WHERE l.course_id = c.course_id) AS real_lessons
        FROM enrollment e
        JOIN course c ON e.course_id = c.course_id
        JOIN users u ON e.student_id = u.user_id
        WHERE c.instructor_id = ?
        ORDER BY e.enrolled_at DESC
    ");
    $sStmt->execute([$instructorId]);
    $students = array_map(function ($s) {
        $total = max(1, (int)$s['real_lessons'] ?: (int)($s['duration_hours'] ?? 5));
        $pct = min(100, (int)round(((int)$s['completed_lessons'] / $total) * 100));
        return [
            'user_id' => (int)$s['user_id'],
            'name' => $s['name'],
            'email' => $s['email'],
            'course_id' => (int)$s['course_id'],
            'course' => $s['course'],
            'progress' => $pct,
            'completedLessons' => (int)$s['completed_lessons'],
            'totalLessons' => $total,
            'enrolledAt' => substr($s['enrolled_at'], 0, 10),
            'status' => $s['status'] === 'Completed' ? 'Completed' : ($s['status'] === 'Not Started' ? 'Inactive' : 'Active'),
        ];
    }, $sStmt->fetchAll());

    // 3. Pending submissions for this instructor's courses
    $subStmt = $pdo->prepare("
        SELECT
            sub.submission_id,
            sub.submitted_at,
            sub.status,
            sub.score,
            a.assessment_id,
            a.title,
            a.type,
            a.max_score,
            c.title AS course,
            TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS student
        FROM submission sub
        JOIN assessment a ON sub.assessment_id = a.assessment_id
        JOIN course c ON a.course_id = c.course_id
        JOIN users u ON sub.student_id = u.user_id
        WHERE c.instructor_id = ?
        ORDER BY (sub.status = 'Pending') DESC, sub.submitted_at DESC
    ");
    $subStmt->execute([$instructorId]);
    $submissions = array_map(function ($r) {
        return [
            'submission_id' => (int)$r['submission_id'],
            'student' => $r['student'],
            'course' => $r['course'],
            'title' => $r['title'],
            'type' => ucfirst($r['type']),
            'max_score' => (int)$r['max_score'],
            'score' => $r['score'] !== null ? (int)$r['score'] : null,
            'status' => $r['status'],
            'submitted' => substr($r['submitted_at'], 0, 10),
        ];
    }, $subStmt->fetchAll());

    // 4. Categories list
    $categories = $pdo->query("SELECT category_id, name FROM category ORDER BY category_id ASC")->fetchAll();

    jsonResponse([
        'ok' => true,
        'courses' => $courses,
        'students' => $students,
        'submissions' => $submissions,
        'categories' => $categories,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$input = getJsonInput();

if ($action === 'create_course') {
    $title = trim($input['title'] ?? '');
    $categoryId = (int)($input['category_id'] ?? 1);
    $description = trim($input['description'] ?? '');
    $type = ($input['type'] ?? 'free') === 'paid' ? 'paid' : 'free';
    $price = $type === 'paid' ? max(0, (float)($input['price'] ?? 0)) : 0.00;
    $duration = max(1, (int)($input['duration_hours'] ?? 10));
    $level = in_array($input['level'] ?? '', ['Beginner', 'Intermediate', 'Advanced'], true) ? $input['level'] : 'Beginner';
    $videoUrl = trim($input['video_url'] ?? '');
    $status = ($input['status'] ?? 'Pending') === 'Draft' ? 'Draft' : 'Pending';
    $image = $type === 'free' ? 'images/courses/free-06.svg' : 'images/courses/paid-01.svg';

    if (!$title) {
        jsonResponse(['ok' => false, 'error' => 'Course title is required.'], 400);
    }

    $stmt = $pdo->prepare("
        INSERT INTO course (instructor_id, category_id, title, description, type, price, duration_hours, level, image, video_url, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([$instructorId, $categoryId, $title, $description, $type, $price, $duration, $level, $image, $videoUrl, $status]);

    jsonResponse(['ok' => true, 'course_id' => (int)$pdo->lastInsertId(), 'message' => 'Course created (' . $status . ')!'], 201);
}

if ($action === 'grade_submission') {
    $submissionId = (int)($input['submission_id'] ?? 0);
    $score = (int)($input['score'] ?? -1);
    $feedback = trim($input['feedback'] ?? '');

    if ($submissionId <= 0) {
        jsonResponse(['ok' => false, 'error' => 'Invalid submission ID.'], 400);
    }

    // Verify ownership of the course associated with this submission
    $check = $pdo->prepare("
        SELECT sub.submission_id, a.max_score
        FROM submission sub
        JOIN assessment a ON sub.assessment_id = a.assessment_id
        JOIN course c ON a.course_id = c.course_id
        WHERE sub.submission_id = ? AND c.instructor_id = ?
        LIMIT 1
    ");
    $check->execute([$submissionId, $instructorId]);
    $row = $check->fetch();
    if (!$row) {
        jsonResponse(['ok' => false, 'error' => 'Submission not found or unauthorized.'], 403);
    }

    if ($score < 0 || $score > (int)$row['max_score']) {
        jsonResponse(['ok' => false, 'error' => 'Score must be between 0 and ' . $row['max_score'] . '.'], 400);
    }

    $upd = $pdo->prepare("UPDATE submission SET score = ?, feedback = ?, status = 'Graded' WHERE submission_id = ?");
    $upd->execute([$score, $feedback, $submissionId]);

    jsonResponse(['ok' => true, 'message' => 'Submission graded successfully!']);
}

if ($action === 'submit_for_review') {
    $courseId = (int)($input['course_id'] ?? 0);
    $upd = $pdo->prepare("UPDATE course SET status = 'Pending' WHERE course_id = ? AND instructor_id = ?");
    $upd->execute([$courseId, $instructorId]);
    if ($upd->rowCount() === 0) {
        jsonResponse(['ok' => false, 'error' => 'Course not found or unauthorized.'], 404);
    }
    jsonResponse(['ok' => true, 'message' => 'Course submitted for manager approval!']);
}

jsonResponse(['ok' => false, 'error' => 'Unknown instructor action.'], 400);
