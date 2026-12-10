# ✳ Zatuna – Full-Stack Online Learning & Training Platform (LMS)

A modern, responsive, and role-based online learning platform (LMS) built with **HTML5**, **CSS3**, **Vanilla JavaScript**, **PHP (PDO)**, and **MySQL** running on **XAMPP**.

---

## 🌟 Overview

**Zatuna** is a full-stack Learning Management System featuring:
- A modern landing page displaying **published courses** dynamically loaded from MySQL (with fallback support in `courses.js`).
- A **mandatory authentication & registration gateway** backed by PHP Sessions and `bcrypt` password hashing.
- Role selection during **Create Account** allowing new users to register as either a **Student** or **Instructor** (with server-side validation).
- A **Role-Based Dashboard System** (`dashboard.html`) powered by live MySQL queries and strict **server-side RBAC** for **Students**, **Instructors**, and **Managers**.
- Responsive layouts for desktop, tablet, and mobile devices with Light & Dark mode support.

---

## 🚀 Key Features

### 1. 🏠 Landing Page & Course Catalog (`index.html`, `app.js`)
- **Live MySQL Catalog (`api/courses.php`)**: Loads all `Published` courses joined with their `category` and `users` (instructor) tables, including MIT OpenCourseWare courses (18.01, 18.02, 18.03, 18.06, 6.0001).
- **Dynamic Search & Filtering**: Filter by title, instructor, category, type (`free` / `paid`), and sort by title, duration, or price.
- **Direct Enrollment (`+ Enroll`)**: Authenticated students can enroll directly in courses, saving records into the `enrollment` table.
- **Watch Video Links**: Direct lecture/video links on every course card.

### 2. 🔐 Authentication, Security & RBAC (`api/auth.php`, `api/config.php`)
- **Mandatory Sign-In Gate**: Visitors must authenticate before browsing or accessing the dashboard.
- **Role Selection on Sign-Up**: Users creating an account can choose between **🎓 Student** and **👨‍🏫 Instructor** (server-side allowlist prevents self-registering as `Manager`).
- **Password Hashing (`bcrypt`)**: All passwords are hashed using `password_hash(..., PASSWORD_BCRYPT, ['cost' => 10])` and verified with `password_verify()`.
- **PHP Sessions & Server-Side RBAC**: Every dashboard endpoint validates `$_SESSION['user_id']`, checks active account status, and enforces role permissions via `requireRole([...])`.
- **Pre-configured Demo Accounts** (Password: `1234`, defined in `database/seed.sql`):
  - 🎓 **Student**: `student@zatuna.com`
  - 👨‍🏫 **Instructor**: `instructor@zatuna.com`
  - 👑 **Manager**: `manager@zatuna.com`

### 3. 📊 Role-Based Dashboard (`dashboard.html`, `dashboard.js`)

#### 🎓 Student Dashboard (`api/student.php`)
- **Overview & My Courses**: Real enrolled courses with completed/total lesson counts, progress bars, and status filters (*All*, *In Progress*, *Completed*, *Not Started*).
- **Complete Next Lesson**: Updates `completed_lessons` in MySQL and automatically issues a row in the `certificate` table when a course reaches 100%.
- **Assignments, Quizzes & Exams**: View deadlines, submit solutions/links into `submission` (with optional `submission_attachment`), and view instructor grades & feedback.
- **Certificates & Profile Settings**: View earned certificates and update profile details in the `users` table.

#### 👨‍🏫 Instructor Dashboard (`api/instructor.php`)
- **Strict Course/Student Scoping**: Instructors can only view and manage their own courses and students enrolled in those courses.
- **Course Creation**: Create new courses (`Draft` or `Pending` for manager approval) saved directly to the `course` table.
- **Students Monitoring**: Search and filter enrolled students with live completion percentages.
- **Assignments & Grading**: Review pending student submissions and submit numeric scores + feedback to MySQL.

#### 👑 Manager Dashboard (`api/manager.php`)
- **Platform Overview**: Live counts calculated from MySQL (`totalStudents`, `totalInstructors`, `totalCourses`, `publishedCourses`, `pendingCoursesCount`, `totalEnrollments`, `completionRate`).
- **User Management**: Search/filter all users, create new accounts, change user roles, or suspend/activate accounts (with self-protection safeguards).
- **Course Management & Approvals**: Publish, archive, or reject pending courses submitted by instructors.
- **Categories & Analytics**: View category breakdown charts and add new course categories directly to the `category` table.

---

## 🗄️ Database Schema (`zatuna`)

The MySQL database (`zatuna`) contains 9 relational tables:
- `users` (`user_id`, `first_name`, `last_name`, `email`, `password`, `role`, `status`, `created_at`)
- `category` (`category_id`, `name`)
- `course` (`course_id`, `instructor_id`, `category_id`, `title`, `description`, `type`, `price`, `duration_hours`, `level`, `image`, `video_url`, `status`)
- `lesson` (`lesson_id`, `course_id`, `title`, `order_no`, `video_url`)
- `enrollment` (`enrollment_id`, `student_id`, `course_id`, `enrolled_at`, `status`, `completed_lessons`)
- `certificate` (`certificate_id`, `enrollment_id`, `issued_at`)
- `assessment` (`assessment_id`, `course_id`, `title`, `type`, `due_date`, `max_score`)
- `submission` (`submission_id`, `assessment_id`, `student_id`, `submitted_at`, `score`, `feedback`, `status`)

---

## 📂 Project Structure

```text
Zatuna/
├── api/
│   ├── config.php                        # PDO MySQL connection, JSON helpers, Session & RBAC guards
│   ├── auth.php                          # Login, Register (Student/Instructor), Logout, Session & Profile API
│   ├── courses.php                       # Public Published courses list & Student enrollment API
│   ├── student.php                       # Student dashboard, lesson completion, certificates & submissions
│   ├── instructor.php                    # Instructor courses, scoped students, course creation & grading
│   └── manager.php                       # Platform stats, user management, course approvals & categories
├── database/
│   └── seed.sql                          # Sample data (users, 27 courses, lessons, enrollments, assessments)
├── images/
│   └── courses/                          # 24 customized SVG vector course covers
├── index.html                            # Main landing page with course catalog & auth modal
├── styles.css                            # Core design system, responsive layout & theme variables
├── app.js                                # Frontend logic connected to api/auth.php & api/courses.php
├── courses.js                            # Static fallback course catalog data
├── dashboard.html                        # LMS role-based dashboard shell & modals
├── dashboard.css                         # Dashboard styling (sidebar, stat cards, tables, charts)
├── dashboard.js                          # Dashboard UI & live API calls for Student/Instructor/Manager
├── DATABASE_INTEGRATION_REPORT.md        # Detailed Arabic/English integration & setup report
└── README.md                             # Project documentation
```

---

## 💻 How to Run on XAMPP

1. **Start XAMPP Services**:
   - Open **XAMPP Control Panel** and click **Start** for both **Apache** and **MySQL**.
2. **Setup the Database**:
   - Open `http://localhost/phpmyadmin`.
   - Ensure the `zatuna` database schema is created, then select `zatuna` → **Import** → choose `database/seed.sql` → click **Import / Go**.
   - *(Database credentials configured in `api/config.php`: Host `127.0.0.1`, DB `zatuna`, User `root`, Password `""`)*
3. **Place Project in `htdocs`**:
   - Click **Explorer** in XAMPP Control Panel to locate your `htdocs` folder.
   - Copy the `Zatuna` folder into `htdocs\Zatuna`.
4. **Launch the Application**:
   - Open your browser and visit: `http://localhost/Zatuna`
   - Sign in using any demo button (`student@zatuna.com`, `instructor@zatuna.com`, `manager@zatuna.com` with password `1234`), or click **Create Account** and choose **Student** or **Instructor**.
