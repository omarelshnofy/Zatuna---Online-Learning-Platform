-- ============================================================
-- Zatuna LMS - Seed Data for XAMPP / MySQL (`zatuna` database)
-- Password for ALL demo accounts is: 1234
-- ============================================================

USE `zatuna`;

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Categories
INSERT IGNORE INTO `category` (`category_id`, `name`) VALUES
(1, 'Mathematics'),
(2, 'Web Development'),
(3, 'Programming'),
(4, 'Data Science'),
(5, 'Artificial Intelligence'),
(6, 'Graphic Design'),
(7, 'Business'),
(8, 'Marketing'),
(9, 'Personal Development');

-- 2. Users (Password for all: 1234)
INSERT IGNORE INTO `users` (`user_id`, `first_name`, `last_name`, `email`, `password`, `role`, `status`, `created_at`) VALUES
(1, 'Student', 'User', 'student@zatuna.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Student', 'Active', '2026-09-01 10:00:00'),
(2, 'Instructor', 'User', 'instructor@zatuna.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Instructor', 'Active', '2026-09-01 10:05:00'),
(3, 'Manager', 'User', 'manager@zatuna.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Manager', 'Active', '2026-09-01 10:10:00'),
(4, 'David', 'Jerison (MIT OCW)', 'djerison@mit.edu', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Instructor', 'Active', '2026-09-02 09:00:00'),
(5, 'Denis', 'Auroux (MIT OCW)', 'dauroux@mit.edu', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Instructor', 'Active', '2026-09-02 09:05:00'),
(6, 'Gilbert', 'Strang (MIT OCW)', 'gstrang@mit.edu', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Instructor', 'Active', '2026-09-02 09:10:00'),
(7, 'Ahmed', 'Mohamed', 'ahmed.mohamed@zatuna.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Instructor', 'Active', '2026-09-03 11:00:00'),
(8, 'Youssef', 'Hassan', 'youssef.hassan@zatuna.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Instructor', 'Active', '2026-09-03 11:15:00'),
(9, 'Sarah', 'Khaled', 'sarah.khaled@zatuna.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Instructor', 'Suspended', '2026-09-04 12:00:00'),
(10, 'Alice', 'Johnson', 'alice@example.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Student', 'Active', '2026-09-05 14:00:00'),
(11, 'Bob', 'Chen', 'bob@example.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Student', 'Active', '2026-09-06 15:30:00'),
(12, 'Carol', 'Davis', 'carol@example.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Student', 'Active', '2026-09-07 16:45:00'),
(13, 'Derek', 'Smith', 'derek@example.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Student', 'Inactive', '2026-09-08 10:20:00'),
(14, 'Eva', 'Muller', 'eva@example.com', '$2y$10$9eMb/YHnl5jLFQLdqlfjheTKsLzs8cxDJuplpjlYvKbDsZTCXEDai', 'Student', 'Active', '2026-09-09 13:10:00');

-- 3. Courses (24 published courses + 3 pending/draft courses for Instructor & Manager workflows)
INSERT IGNORE INTO `course` (`course_id`, `instructor_id`, `category_id`, `title`, `description`, `type`, `price`, `duration_hours`, `level`, `image`, `video_url`, `status`) VALUES
(1, 4, 1, 'MIT 18.01 Single Variable Calculus', 'MIT 18.01 Single Variable Calculus covering differentiation and integration of functions of one variable, with applications.', 'free', 0.00, 35, 'Intermediate', 'images/courses/free-01.svg', 'https://www.youtube.com/watch?v=7K1sB05pE0A', 'Published'),
(2, 5, 1, 'MIT 18.02 Multivariable Calculus', 'MIT 18.02 Multivariable Calculus covering vector and multi-variable calculus, partial derivatives, and line integrals.', 'free', 0.00, 35, 'Advanced', 'images/courses/free-02.svg', 'https://www.youtube.com/watch?v=PxCxlsl_Ewg', 'Published'),
(3, 4, 1, 'MIT 18.03 Differential Equations', 'MIT 18.03 Ordinary Differential Equations covering study of differential equations and their physical applications.', 'free', 0.00, 33, 'Advanced', 'images/courses/free-03.svg', 'https://www.youtube.com/watch?v=CChQH8jfVqU', 'Published'),
(4, 2, 1, 'MIT 18.06 Linear Algebra', 'MIT 18.06 Linear Algebra covering matrix theory, linear equations, eigenvalues, and singular value decomposition.', 'free', 0.00, 35, 'Intermediate', 'images/courses/free-04.svg', 'https://www.youtube.com/watch?v=ZK3O402s1Oo', 'Published'),
(5, 2, 3, 'MIT 6.0001 Intro to CS & Python', 'MIT 6.0001 Introduction to Computer Science and Programming in Python for students with little or no programming experience.', 'free', 0.00, 24, 'Beginner', 'images/courses/free-05.svg', 'https://www.youtube.com/watch?v=nykOeWgQcHM', 'Published'),
(6, 2, 2, 'Introduction to Web Development', 'A practical introduction to web development. Learn key concepts through focused lessons.', 'free', 0.00, 12, 'Beginner', 'images/courses/free-06.svg', 'https://youtu.be/HfTXHrWMGVY?si=kGM4C_Z5SBslsCXy', 'Published'),
(7, 7, 2, 'HTML & CSS Foundations', 'A practical introduction to HTML & CSS foundations. Learn key concepts through focused lessons.', 'free', 0.00, 8, 'Beginner', 'images/courses/free-07.svg', 'https://youtu.be/G3e-cpL7ofc?si=MJpRT51Y9Q-wiwMR', 'Published'),
(8, 7, 3, 'JavaScript Essentials', 'A practical introduction to JavaScript essentials. Learn key concepts through focused lessons.', 'free', 0.00, 10, 'Beginner', 'images/courses/free-08.svg', 'https://www.youtube.com/watch?v=W6NZfCO5SIk', 'Published'),
(9, 8, 3, 'Python for Beginners', 'A practical introduction to Python for beginners. Learn key concepts through focused lessons.', 'free', 0.00, 9, 'Beginner', 'images/courses/free-09.svg', 'https://www.youtube.com/watch?v=_uQrJ0TkZlc', 'Published'),
(10, 8, 4, 'Getting Started with Data', 'A practical introduction to getting started with data. Learn key concepts through focused lessons.', 'free', 0.00, 7, 'Beginner', 'images/courses/free-10.svg', 'https://www.youtube.com/watch?v=r-uOLxNrNk8', 'Published'),
(11, 8, 5, 'AI Concepts Made Simple', 'A practical introduction to AI concepts made simple. Learn key concepts through focused lessons.', 'free', 0.00, 6, 'Beginner', 'images/courses/free-11.svg', 'https://www.youtube.com/watch?v=2eWuYf-aZE4', 'Published'),
(12, 9, 6, 'Design Principles 101', 'A practical introduction to design principles 101. Learn key concepts through focused lessons.', 'free', 0.00, 5, 'Beginner', 'images/courses/free-12.svg', 'https://www.youtube.com/watch?v=YqQx75OPRa0', 'Published'),
(13, 2, 2, 'Complete Full-Stack Web Development', 'A structured, in-depth course covering complete full-stack web development, with guided lessons and practical learning activities.', 'paid', 49.00, 35, 'Intermediate', 'images/courses/paid-01.svg', 'https://www.youtube.com/watch?v=nu_pCVPKzTk', 'Published'),
(14, 7, 2, 'React from Zero to Projects', 'A structured, in-depth course covering React from zero to projects, with guided lessons and practical learning activities.', 'paid', 39.00, 22, 'Intermediate', 'images/courses/paid-02.svg', 'https://www.youtube.com/watch?v=bMknfKXIFA8', 'Published'),
(15, 7, 3, 'Python: From Beginner to Builder', 'A structured, in-depth course covering Python: from beginner to builder, with guided lessons and practical learning activities.', 'paid', 45.00, 28, 'Beginner', 'images/courses/paid-03.svg', 'https://www.youtube.com/watch?v=rfscVS0vtbw', 'Published'),
(16, 8, 5, 'Machine Learning Foundations', 'A structured, in-depth course covering machine learning foundations, with guided lessons and practical learning activities.', 'paid', 59.00, 30, 'Intermediate', 'images/courses/paid-04.svg', 'https://www.youtube.com/watch?v=GwIo3gEE364', 'Published'),
(17, 8, 4, 'Practical Data Analysis', 'A structured, in-depth course covering practical data analysis, with guided lessons and practical learning activities.', 'paid', 49.00, 24, 'Intermediate', 'images/courses/paid-05.svg', 'https://www.youtube.com/watch?v=r-uOLxNrNk8', 'Published'),
(18, 8, 5, 'Generative AI in Practice', 'A structured, in-depth course covering generative AI in practice, with guided lessons and practical learning activities.', 'paid', 55.00, 18, 'Advanced', 'images/courses/paid-06.svg', 'https://www.youtube.com/watch?v=mEsleV16qdo', 'Published'),
(19, 9, 6, 'Brand Identity & Visual Design', 'A structured, in-depth course covering brand identity & visual design, with guided lessons and practical learning activities.', 'paid', 35.00, 16, 'Beginner', 'images/courses/paid-07.svg', 'https://www.youtube.com/watch?v=YqQx75OPRa0', 'Published'),
(20, 9, 6, 'Advanced UI/UX Design', 'A structured, in-depth course covering advanced UI/UX design, with guided lessons and practical learning activities.', 'paid', 45.00, 20, 'Advanced', 'images/courses/paid-08.svg', 'https://www.youtube.com/watch?v=c9Wg6Cb_YlU', 'Published'),
(21, 7, 8, 'Digital Marketing Strategy', 'A structured, in-depth course covering digital marketing strategy, with guided lessons and practical learning activities.', 'paid', 29.00, 14, 'Beginner', 'images/courses/paid-09.svg', 'https://www.youtube.com/watch?v=nU-IIXBWlS4', 'Published'),
(22, 7, 8, 'Content Creation Masterclass', 'A structured, in-depth course covering content creation masterclass, with guided lessons and practical learning activities.', 'paid', 25.00, 12, 'Beginner', 'images/courses/paid-10.svg', 'https://www.youtube.com/watch?v=VzZp0yVl4eQ', 'Published'),
(23, 7, 7, 'Business Fundamentals', 'A structured, in-depth course covering business fundamentals, with guided lessons and practical learning activities.', 'paid', 39.00, 17, 'Beginner', 'images/courses/paid-11.svg', 'https://www.youtube.com/watch?v=2r679tB7sB0', 'Published'),
(24, 7, 9, 'Communication & Leadership', 'A structured, in-depth course covering communication & leadership, with guided lessons and practical learning activities.', 'paid', 27.00, 10, 'Beginner', 'images/courses/paid-12.svg', 'https://www.youtube.com/watch?v=VzZp0yVl4eQ', 'Published'),
(25, 2, 1, 'Intro to Topology (Draft)', 'Exploring topological spaces, continuity, and connectedness.', 'free', 0.00, 15, 'Advanced', 'images/courses/free-06.svg', 'https://www.youtube.com/watch?v=7K1sB05pE0A', 'Draft'),
(26, 2, 3, 'Advanced Python Patterns', 'Design patterns, decorators, metaclasses, and async programming in Python.', 'paid', 49.00, 20, 'Advanced', 'images/courses/paid-03.svg', 'https://www.youtube.com/watch?v=rfscVS0vtbw', 'Pending'),
(27, 8, 5, 'Deep Learning with PyTorch', 'Build neural networks, CNNs, and transformers from scratch.', 'paid', 65.00, 28, 'Advanced', 'images/courses/paid-06.svg', 'https://www.youtube.com/watch?v=mEsleV16qdo', 'Pending');

-- 4. Lessons
INSERT IGNORE INTO `lesson` (`lesson_id`, `course_id`, `title`, `order_no`, `video_url`) VALUES
(1, 1, 'Lecture 1: Derivatives & Rates of Change', 1, 'https://www.youtube.com/watch?v=7K1sB05pE0A'),
(2, 1, 'Lecture 2: Limits & Continuity', 2, 'https://www.youtube.com/watch?v=7K1sB05pE0A'),
(3, 1, 'Lecture 3: Chain Rule & Implicit Differentiation', 3, 'https://www.youtube.com/watch?v=7K1sB05pE0A'),
(4, 1, 'Lecture 4: Definite Integrals', 4, 'https://www.youtube.com/watch?v=7K1sB05pE0A'),
(5, 2, 'Lecture 1: Dot Product & Vectors', 1, 'https://www.youtube.com/watch?v=PxCxlsl_Ewg'),
(6, 2, 'Lecture 2: Partial Derivatives', 2, 'https://www.youtube.com/watch?v=PxCxlsl_Ewg'),
(7, 2, 'Lecture 3: Line Integrals & Stokes Theorem', 3, 'https://www.youtube.com/watch?v=PxCxlsl_Ewg'),
(8, 3, 'Lecture 1: First-Order ODEs', 1, 'https://www.youtube.com/watch?v=CChQH8jfVqU'),
(9, 3, 'Lecture 2: Second-Order Linear Equations', 2, 'https://www.youtube.com/watch?v=CChQH8jfVqU'),
(10, 4, 'Lecture 1: Geometry of Linear Equations', 1, 'https://www.youtube.com/watch?v=ZK3O402s1Oo'),
(11, 4, 'Lecture 2: Elimination with Matrices', 2, 'https://www.youtube.com/watch?v=ZK3O402s1Oo'),
(12, 4, 'Lecture 3: Vector Spaces & Subspaces', 3, 'https://www.youtube.com/watch?v=ZK3O402s1Oo'),
(13, 4, 'Lecture 4: Eigenvalues & Eigenvectors', 4, 'https://www.youtube.com/watch?v=ZK3O402s1Oo'),
(14, 5, 'Lecture 1: What is Computation?', 1, 'https://www.youtube.com/watch?v=nykOeWgQcHM'),
(15, 5, 'Lecture 2: Branching & Iteration', 2, 'https://www.youtube.com/watch?v=nykOeWgQcHM'),
(16, 5, 'Lecture 3: Recursion & Dictionaries', 3, 'https://www.youtube.com/watch?v=nykOeWgQcHM'),
(17, 6, 'Lesson 1: How the Web Works', 1, 'https://youtu.be/HfTXHrWMGVY'),
(18, 6, 'Lesson 2: Semantic HTML & Forms', 2, 'https://youtu.be/HfTXHrWMGVY'),
(19, 13, 'Module 1: Frontend Architecture', 1, 'https://www.youtube.com/watch?v=nu_pCVPKzTk'),
(20, 13, 'Module 2: Backend APIs & Databases', 2, 'https://www.youtube.com/watch?v=nu_pCVPKzTk'),
(21, 13, 'Module 3: Deployment & Security', 3, 'https://www.youtube.com/watch?v=nu_pCVPKzTk');

-- 5. Enrollments (for student@zatuna.com and classmates)
INSERT IGNORE INTO `enrollment` (`enrollment_id`, `student_id`, `course_id`, `enrolled_at`, `status`, `completed_lessons`) VALUES
(1, 1, 1, '2026-09-10 10:00:00', 'In Progress', 2),
(2, 1, 2, '2026-09-02 12:00:00', 'Completed', 3),
(3, 1, 3, '2026-10-01 09:30:00', 'Not Started', 0),
(4, 1, 4, '2026-09-15 14:00:00', 'In Progress', 2),
(5, 1, 5, '2026-09-05 11:00:00', 'Completed', 3),
(6, 1, 13, '2026-09-20 16:00:00', 'In Progress', 1),
(7, 10, 4, '2026-09-12 09:00:00', 'In Progress', 3),
(8, 11, 4, '2026-09-14 11:30:00', 'In Progress', 2),
(9, 12, 5, '2026-09-08 15:00:00', 'Completed', 3),
(10, 13, 6, '2026-09-18 10:00:00', 'Not Started', 0),
(11, 14, 13, '2026-09-22 14:15:00', 'In Progress', 2);

-- 6. Certificates (for completed enrollments)
INSERT IGNORE INTO `certificate` (`certificate_id`, `enrollment_id`, `issued_at`) VALUES
(1, 2, '2026-09-30 18:00:00'),
(2, 5, '2026-09-20 17:00:00'),
(3, 9, '2026-09-25 12:00:00');

-- 7. Assessments
INSERT IGNORE INTO `assessment` (`assessment_id`, `course_id`, `title`, `type`, `due_date`, `max_score`) VALUES
(1, 1, 'Problem Set 3 – Integration', 'assignment', '2026-12-18', 100),
(2, 4, 'Linear Algebra Midterm Quiz', 'quiz', '2026-12-05', 100),
(3, 3, 'ODE Essay Submission', 'assignment', '2026-12-22', 100),
(4, 13, 'REST API Lab Project', 'assignment', '2026-12-28', 100),
(5, 5, 'Python Final Exam', 'exam', '2026-09-19', 100);

-- 8. Submissions
INSERT IGNORE INTO `submission` (`submission_id`, `assessment_id`, `student_id`, `submitted_at`, `score`, `feedback`, `status`) VALUES
(1, 5, 1, '2026-09-19 15:00:00', 94, 'Excellent Python recursion solution!', 'Graded'),
(2, 2, 10, '2026-12-04 18:20:00', NULL, NULL, 'Pending'),
(3, 2, 11, '2026-12-05 11:10:00', NULL, NULL, 'Pending'),
(4, 4, 14, '2026-12-09 19:45:00', NULL, NULL, 'Pending'),
(5, 1, 1, '2026-12-08 14:00:00', 88, 'Good integration steps.', 'Graded');

SET FOREIGN_KEY_CHECKS = 1;
