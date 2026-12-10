<?php
// ============================================================
// Zatuna LMS - Student Dashboard API (RBAC: Student only)
// ============================================================
require_once __DIR__ . '/config.php';

$user = requireRole(['Student']);
$pdo = getDB();
$action = $_GET['action'] ?? 'dashboard';
$studentId = $user['user_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'dashboard') {
    // 1. Enrolled courses
    $eStmt = $pdo->prepare("
        SELECT
            e.enrollment_id,
            e.course_id,
            e.enrolled_at,
            e.status,
            e.completed_lessons,
            c.title,
            c.description,
            c.level,
            c.duration_hours,
            c.image,
            c.video_url,
            cat.name AS category,
            TRIM(CONCAT(inst.first_name, ' ', inst.last_name)) AS instructor,
            (SELECT COUNT(*) FROM lesson l WHERE l.course_id = c.course_id) AS real_lessons
        FROM enrollment e
        JOIN course c ON e.course_id = c.course_id
        JOIN category cat ON c.category_id = cat.category_id
        JOIN users inst ON c.instructor_id = inst.user_id
        WHERE e.student_id = ?
        ORDER BY e.enrolled_at DESC
    ");
    $eStmt->execute([$studentId]);
    $enrollRows = $eStmt->fetchAll();

    $enrolledCourses = [];
    foreach ($enrollRows as $r) {
        $totalLessons = (int)$r['real_lessons'];
        if ($totalLessons <= 0) {
            $totalLessons = max(1, (int)($r['duration_hours'] ?? 5));
        }
        $completed = min((int)$r['completed_lessons'], $totalLessons);

        // Find last/next lesson title
        $lStmt = $pdo->prepare("SELECT title FROM lesson WHERE course_id = ? ORDER BY order_no ASC LIMIT 1 OFFSET ?");
        $offset = max(0, $completed > 0 ? $completed - 1 : 0);
        $lStmt->execute([$r['course_id'], $offset]);
        $lessonRow = $lStmt->fetch();
        $lastLesson = $completed === 0
            ? 'Not started yet'
            : ($lessonRow ? $lessonRow['title'] : ('Lesson ' . $completed . ' completed'));

        $enrolledCourses[] = [
            'enrollment_id' => (int)$r['enrollment_id'],
            'course_id' => (int)$r['course_id'],
            'title' => $r['title'],
            'instructor' => $r['instructor'],
            'category' => $r['category'],
            'level' => $r['level'],
            'durationHours' => (int)($r['duration_hours'] ?? 0),
            'totalLessons' => $totalLessons,
            'completedLessons' => $completed,
            'lastLesson' => $lastLesson,
            'status' => $r['status'],
            'image' => $r['image'] ?: 'images/courses/free-01.svg',
            'videoUrl' => $r['video_url'] ?: '#',
            'enrolledAt' => $r['enrolled_at'],
        ];
    }

    // 2. Assessments & Student Submissions
    $aStmt = $pdo->prepare("
        SELECT
            a.assessment_id,
            a.course_id,
            a.title,
            a.type,
            a.due_date,
            a.max_score,
            c.title AS course_title,
            s.submission_id,
            s.submitted_at,
            s.score,
            s.feedback,
            s.status AS submission_status
        FROM assessment a
        JOIN enrollment e ON e.course_id = a.course_id AND e.student_id = ?
        JOIN course c ON a.course_id = c.course_id
        LEFT JOIN submission s ON s.assessment_id = a.assessment_id AND s.student_id = ?
        ORDER BY a.due_date ASC, a.assessment_id ASC
    ");
    $aStmt->execute([$studentId, $studentId]);
    $assessments = array_map(function ($a) {
        return [
            'assessment_id' => (int)$a['assessment_id'],
            'course_id' => (int)$a['course_id'],
            'title' => $a['title'],
            'type' => $a['type'],
            'due_date' => $a['due_date'],
            'max_score' => (int)$a['max_score'],
            'course' => $a['course_title'],
            'submission_id' => $a['submission_id'] ? (int)$a['submission_id'] : null,
            'submitted_at' => $a['submitted_at'],
            'score' => $a['score'] !== null ? (int)$a['score'] : null,
            'feedback' => $a['feedback'],
            'submission_status' => $a['submission_status'],
        ];
    }, $aStmt->fetchAll());

    // 3. Certificates
    $certStmt = $pdo->prepare("
        SELECT
            cert.certificate_id,
            cert.issued_at,
            c.course_id,
            c.title AS course_title,
            cat.name AS category
        FROM certificate cert
        JOIN enrollment e ON cert.enrollment_id = e.enrollment_id
        JOIN course c ON e.course_id = c.course_id
        JOIN category cat ON c.category_id = cat.category_id
        WHERE e.student_id = ?
        ORDER BY cert.issued_at DESC
    ");
    $certStmt->execute([$studentId]);
    $certificates = $certStmt->fetchAll();

    // 4. Recommended Courses (not yet enrolled)
    $recStmt = $pdo->prepare("
        SELECT
            c.course_id,
            c.title,
            c.description,
            c.type,
            c.price,
            c.level,
            c.image,
            c.video_url,
            cat.name AS category,
            TRIM(CONCAT(inst.first_name, ' ', inst.last_name)) AS instructor
        FROM course c
        JOIN category cat ON c.category_id = cat.category_id
        JOIN users inst ON c.instructor_id = inst.user_id
        WHERE c.status = 'Published'
          AND c.course_id NOT IN (SELECT course_id FROM enrollment WHERE student_id = ?)
        ORDER BY c.course_id ASC
        LIMIT 4
    ");
    $recStmt->execute([$studentId]);
    $recommended = $recStmt->fetchAll();

    jsonResponse([
        'ok' => true,
        'enrolledCourses' => $enrolledCourses,
        'assessments' => $assessments,
        'certificates' => $certificates,
        'recommendedCourses' => $recommended,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$input = getJsonInput();

if ($action === 'complete_lesson') {
    $enrollmentId = (int)($input['enrollment_id'] ?? 0);
    if ($enrollmentId <= 0) {
        jsonResponse(['ok' => false, 'error' => 'Invalid enrollment ID.'], 400);
    }

    // Verify ownership
    $stmt = $pdo->prepare("
        SELECT e.enrollment_id, e.course_id, e.completed_lessons, e.status,
               c.duration_hours,
               (SELECT COUNT(*) FROM lesson l WHERE l.course_id = e.course_id) AS real_lessons
        FROM enrollment e
        JOIN course c ON e.course_id = c.course_id
        WHERE e.enrollment_id = ? AND e.student_id = ?
        LIMIT 1
    ");
    $stmt->execute([$enrollmentId, $studentId]);
    $e = $stmt->fetch();
    if (!$e) {
        jsonResponse(['ok' => false, 'error' => 'Enrollment not found or unauthorized.'], 404);
    }

    $totalLessons = (int)$e['real_lessons'];
    if ($totalLessons <= 0) {
        $totalLessons = max(1, (int)($e['duration_hours'] ?? 5));
    }

    $newCompleted = min($totalLessons, (int)$e['completed_lessons'] + 1);
    $newStatus = $newCompleted >= $totalLessons ? 'Completed' : 'In Progress';

    $upd = $pdo->prepare("UPDATE enrollment SET completed_lessons = ?, status = ? WHERE enrollment_id = ?");
    $upd->execute([$newCompleted, $newStatus, $enrollmentId]);

    $certIssued = false;
    if ($newStatus === 'Completed') {
        $certIns = $pdo->prepare("INSERT IGNORE INTO certificate (enrollment_id) VALUES (?)");
        $certIns->execute([$enrollmentId]);
        $certIssued = true;
    }

    jsonResponse([
        'ok' => true,
        'completed_lessons' => $newCompleted,
        'total_lessons' => $totalLessons,
        'status' => $newStatus,
        'certificate_issued' => $certIssued,
    ]);
}

if ($action === 'submit_assessment') {
    $assessmentId = (int)($input['assessment_id'] ?? 0);
    $attachmentUrl = trim($input['file_url'] ?? '');

    if ($assessmentId <= 0) {
        jsonResponse(['ok' => false, 'error' => 'Invalid assessment ID.'], 400);
    }

    // Verify student is enrolled in the assessment's course
    $check = $pdo->prepare("
        SELECT a.assessment_id
        FROM assessment a
        JOIN enrollment e ON e.course_id = a.course_id AND e.student_id = ?
        WHERE a.assessment_id = ?
        LIMIT 1
    ");
    $check->execute([$studentId, $assessmentId]);
    if (!$check->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'You are not enrolled in this course.'], 403);
    }

    $existing = $pdo->prepare("SELECT submission_id FROM submission WHERE assessment_id = ? AND student_id = ? LIMIT 1");
    $existing->execute([$assessmentId, $studentId]);
    if ($existing->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'You have already submitted this assessment.'], 409);
    }

    $ins = $pdo->prepare("INSERT INTO submission (assessment_id, student_id, status) VALUES (?, ?, 'Pending')");
    $ins->execute([$assessmentId, $studentId]);
    $subId = (int)$pdo->lastInsertId();

    if ($attachmentUrl !== '') {
        $att = $pdo->prepare("INSERT INTO submission_attachment (submission_id, file_url) VALUES (?, ?)");
        $att->execute([$subId, $attachmentUrl]);
    }

    jsonResponse(['ok' => true, 'submission_id' => $subId, 'message' => 'Assessment submitted successfully!'], 201);
}

jsonResponse(['ok' => false, 'error' => 'Unknown student action.'], 400);
