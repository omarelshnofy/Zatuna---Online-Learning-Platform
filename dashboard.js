/* =================================
   ZATUNA DASHBOARD - dashboard.js (Connected to PHP + MySQL)
   ================================= */
(async function () {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  let toastTimer;

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function initials(name) {
    return String(name || '??').trim().split(/\s+/).map(x => x[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '??';
  }

  function mkEl(tag, cls = '', inner = '') {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (inner) el.innerHTML = inner;
    return el;
  }

  function syncToastHost() {
    const t = $('#toast');
    if (!t) return null;
    const openDialogs = $$('dialog[open]');
    const host = openDialogs[openDialogs.length - 1] || document.body;
    if (t.parentElement !== host) {
      host.appendChild(t);
    }
    return t;
  }

  $$('dialog').forEach(dlg => {
    dlg.addEventListener('close', syncToastHost);
  });

  window.toast = function (msg, dur = 3000) {
    const t = syncToastHost();
    if (!t) return;
    clearTimeout(toastTimer);
    t.textContent = msg;
    void t.offsetWidth;
    t.classList.add('show');
    toastTimer = setTimeout(() => t.classList.remove('show'), dur);
  };

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => null);
    if (!data) throw new Error('Invalid server response.');
    if (!res.ok || data.ok === false) {
      if (res.status === 401) {
        localStorage.removeItem('edugreen-user');
        window.location.href = 'index.html';
      }
      throw new Error(data.error || 'Request failed.');
    }
    return data;
  }

  /* ── SERVER AUTH GUARD ── */
  if (window.location.protocol === 'file:') {
    alert('Please open Zatuna through XAMPP (http://localhost/Zatuna/dashboard.html) so PHP & MySQL can run.');
    return;
  }

  let currentUser = null;
  try {
    const me = await apiFetch('api/auth.php?action=me', { method: 'GET' });
    currentUser = me.user;
  } catch (err) {
    toast('⚠️ ' + err.message);
    return;
  }

  if (!currentUser) {
    localStorage.removeItem('edugreen-user');
    window.location.href = 'index.html';
    return;
  }
  localStorage.setItem('edugreen-user', JSON.stringify(currentUser));

  /* ── DASHBOARD STATE ── */
  let roleData = {};
  let activeSection = 'overview';
  let activeFilter = 'all';

  const NAV = {
    Student: [
      { id: 'overview', icon: '🏠', label: 'Overview' },
      { id: 'my-courses', icon: '📚', label: 'My Courses' },
      { id: 'progress', icon: '📈', label: 'Learning Progress' },
      { id: 'tasks', icon: '📋', label: 'Assignments & Tasks' },
      { id: 'quizzes', icon: '📝', label: 'Quizzes & Exams' },
      { id: 'certificates', icon: '🎓', label: 'Certificates' },
      { id: 'settings', icon: '⚙️', label: 'Settings' }
    ],
    Instructor: [
      { id: 'overview', icon: '🏠', label: 'Overview' },
      { id: 'my-courses', icon: '📚', label: 'My Courses' },
      { id: 'students', icon: '👨‍🎓', label: 'Students' },
      { id: 'grading', icon: '✅', label: 'Assignments & Grading' },
      { id: 'analytics', icon: '📊', label: 'Analytics' },
      { id: 'settings', icon: '⚙️', label: 'Settings' }
    ],
    Manager: [
      { id: 'overview', icon: '🏠', label: 'Platform Overview' },
      { id: 'users', icon: '👥', label: 'User Management' },
      { id: 'courses-mgmt', icon: '📚', label: 'Course Management' },
      { id: 'approvals', icon: '✅', label: 'Course Approvals' },
      { id: 'categories', icon: '🏷️', label: 'Categories' },
      { id: 'analytics', icon: '📊', label: 'Analytics & Reports' },
      { id: 'settings', icon: '⚙️', label: 'Platform Settings' }
    ]
  };

  let notifications = [];

  function buildNotifications() {
    if (currentUser.role === 'Student') {
      const pending = (roleData.assessments || []).filter(a => !a.submission_id).length;
      notifications = [
        { text: `You are enrolled in ${(roleData.enrolledCourses || []).length} courses.`, time: 'Live DB', read: false },
        { text: `You have ${pending} pending assignment(s)/quiz(zes).`, time: 'Live DB', read: false },
        { text: `You have ${(roleData.certificates || []).length} earned certificate(s).`, time: 'Live DB', read: true }
      ];
    } else if (currentUser.role === 'Instructor') {
      const pendingSubs = (roleData.submissions || []).filter(s => s.status === 'Pending').length;
      notifications = [
        { text: `${pendingSubs} submission(s) waiting to be graded.`, time: 'Live DB', read: false },
        { text: `Managing ${(roleData.courses || []).length} course(s).`, time: 'Live DB', read: true }
      ];
    } else {
      const pendingCourses = (roleData.pendingCourses || []).length;
      notifications = [
        { text: `${pendingCourses} course(s) awaiting approval.`, time: 'Live DB', read: false },
        { text: `${roleData.stats?.totalStudents ?? 0} total students registered.`, time: 'Live DB', read: true }
      ];
    }
    updateNotifBadge();
  }

  async function loadRoleData() {
    const endpoint = currentUser.role === 'Student'
      ? 'api/student.php?action=dashboard'
      : currentUser.role === 'Instructor'
        ? 'api/instructor.php?action=dashboard'
        : 'api/manager.php?action=dashboard';

    roleData = await apiFetch(endpoint, { method: 'GET' });
    buildNotifications();
  }

  /* ── SIDEBAR & TOPBAR ── */
  function renderSidebar() {
    const nav = $('#sidebarNav');
    const items = NAV[currentUser.role] || [];
    nav.innerHTML = '';
    nav.appendChild(mkEl('div', 'nav-section-label', 'Main Menu'));
    items.forEach(item => {
      const btn = mkEl('button', 'sidebar-nav-item' + (item.id === activeSection ? ' active' : ''));
      btn.innerHTML = `<span class="nav-icon">${item.icon}</span>${esc(item.label)}`;
      btn.onclick = () => navigateTo(item.id, item.label);
      nav.appendChild(btn);
    });

    $('#sidebarUser').innerHTML = `
      <div class="sidebar-user-avatar">${initials(currentUser.name)}</div>
      <div class="sidebar-user-info">
        <div class="sidebar-user-name">${esc(currentUser.name)}</div>
        <div class="sidebar-user-role">${esc(currentUser.role)}</div>
      </div>`;
  }

  function renderTopbar() {
    const av = $('#topbarAvatar');
    if (av) av.textContent = initials(currentUser.name);
    updateNotifBadge();
  }

  function updateNotifBadge() {
    const unread = notifications.filter(n => !n.read).length;
    const badge = $('#notifBadge');
    if (badge) {
      badge.textContent = unread;
      badge.style.display = unread > 0 ? '' : 'none';
    }
  }

  function navigateTo(id, label) {
    activeSection = id;
    const found = (NAV[currentUser.role] || []).find(x => x.id === id);
    label = label || found?.label || id;

    $$('.sidebar-nav-item').forEach(b => {
      b.classList.toggle('active', b.textContent.trim().endsWith(label));
    });

    const titleEl = $('#topbarTitle');
    if (titleEl) titleEl.textContent = label;
    closeSidebar();

    const content = $('#dashContent');
    content.innerHTML = '';
    const section = mkEl('div', 'dash-section active');
    section.id = 'sec-' + id;

    const renderer = RENDERERS[currentUser.role]?.[id] || RENDERERS.shared?.[id];
    if (renderer) renderer(section);
    else section.innerHTML = `<div class="empty-state"><div class="empty-icon">🚧</div><h3>Section unavailable</h3></div>`;
    content.appendChild(section);
  }

  async function refreshAndRender(targetSection = activeSection) {
    await loadRoleData();
    renderSidebar();
    renderTopbar();
    navigateTo(targetSection);
  }

  /* ── REUSABLE MODAL FORM ── */
  function openFormModal(title, fieldsHtml, onSubmit) {
    const dlg = $('#formDialog');
    $('#formTitle').textContent = title;
    $('#formFields').innerHTML = fieldsHtml;
    dlg.showModal();
    $('#formCancel').onclick = () => dlg.close();
    $('#dynamicForm').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await onSubmit(new FormData(e.target));
        dlg.close();
      } catch (err) {
        toast('❌ ' + err.message);
      }
    };
  }

  function fieldStyle() {
    return 'display:block;width:100%;margin-top:5px;box-sizing:border-box;padding:9px 12px;border:1px solid var(--border);border-radius:9px;background:var(--soft);color:var(--text);font-size:13px';
  }

  /* ═══════════════════════════════════
     SECTION RENDERERS
  ═══════════════════════════════════ */
  const RENDERERS = {
    shared: {
      settings(el) {
        el.innerHTML = `
          <div class="section-head"><div><h2>⚙️ Profile & Account Settings</h2><p>Saved directly to MySQL users table</p></div></div>
          <div class="dash-panel">
            <form id="profileForm" style="display:grid;gap:14px;max-width:480px">
              <label style="font-size:11px;font-weight:700;color:var(--muted)">Full Name
                <input name="name" type="text" value="${esc(currentUser.name)}" required style="${fieldStyle()}">
              </label>
              <label style="font-size:11px;font-weight:700;color:var(--muted)">Email
                <input name="email" type="email" value="${esc(currentUser.email)}" required style="${fieldStyle()}">
              </label>
              <label style="font-size:11px;font-weight:700;color:var(--muted)">Role
                <input type="text" value="${esc(currentUser.role)}" readonly style="${fieldStyle()};color:var(--muted)">
              </label>
              <button type="submit" class="action-btn primary-action" style="padding:10px 20px;font-size:12px;width:fit-content">Save Changes</button>
            </form>
          </div>`;

        el.querySelector('#profileForm').onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            const res = await apiFetch('api/auth.php?action=update_profile', {
              method: 'POST',
              body: JSON.stringify({ name: fd.get('name'), email: fd.get('email') })
            });
            currentUser = res.user;
            localStorage.setItem('edugreen-user', JSON.stringify(currentUser));
            renderSidebar();
            renderTopbar();
            toast('Profile updated in database! ✓');
          } catch (err) {
            toast('❌ ' + err.message);
          }
        };
      }
    },

    /* ════════════════ STUDENT ════════════════ */
    Student: {
      overview(el) {
        const courses = roleData.enrolledCourses || [];
        const assessments = roleData.assessments || [];
        const certs = roleData.certificates || [];
        const completed = courses.filter(c => c.status === 'Completed').length;
        const totalLessons = courses.reduce((a, c) => a + c.totalLessons, 0);
        const doneLessons = courses.reduce((a, c) => a + c.completedLessons, 0);

        el.innerHTML = `
          <div class="welcome-card">
            <div>
              <div class="welcome-greeting">Welcome back, ${esc(currentUser.first_name || currentUser.name)}! 👋</div>
              <div class="welcome-msg">You've completed ${doneLessons} of ${totalLessons} lessons across ${courses.length} enrolled courses.</div>
            </div>
            <div class="welcome-stats">
              <div class="welcome-stat"><div class="welcome-stat-val">${courses.length}</div><div class="welcome-stat-lbl">Enrolled</div></div>
              <div class="welcome-stat"><div class="welcome-stat-val">${completed}</div><div class="welcome-stat-lbl">Completed</div></div>
              <div class="welcome-stat"><div class="welcome-stat-val">${certs.length}</div><div class="welcome-stat-lbl">Certificates</div></div>
            </div>
          </div>

          <div class="stat-grid">
            ${[
              { icon: '📚', val: courses.length, label: 'Enrolled Courses' },
              { icon: '✅', val: completed, label: 'Completed Courses' },
              { icon: '📖', val: `${doneLessons}/${totalLessons}`, label: 'Lessons Completed' },
              { icon: '🎓', val: certs.length, label: 'Certificates Earned' }
            ].map(s => `
              <div class="stat-card">
                <div class="stat-card-icon">${s.icon}</div>
                <div class="stat-card-value">${s.val}</div>
                <div class="stat-card-label">${s.label}</div>
              </div>`).join('')}
          </div>

          <div class="section-head"><div><h2>My Enrolled Courses</h2><p>Mark lessons complete to unlock certificates</p></div></div>
          <div class="course-grid-dash">
            ${courses.length ? courses.slice(0, 3).map(courseCard).join('') : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">📚</div><h3>No enrolled courses yet</h3><p>Enroll in courses from the homepage!</p></div>`}
          </div>

          <div class="section-head" style="margin-top:28px"><div><h2>📋 Assessments & Deadlines</h2></div></div>
          <div class="task-list">${assessments.length ? assessments.slice(0, 4).map(assessmentItem).join('') : `<div class="empty-state"><p>No upcoming assessments.</p></div>`}</div>`;

        bindStudentActions(el);
      },

      'my-courses'(el) {
        const courses = roleData.enrolledCourses || [];
        el.innerHTML = `
          <div class="section-head">
            <div><h2>📚 My Courses</h2><p>All courses enrolled in your MySQL account</p></div>
            <a href="index.html#courses" class="action-btn primary-action" style="text-decoration:none">+ Browse More</a>
          </div>
          <div class="filter-tabs" id="courseFilters">
            ${['all', 'in-progress', 'completed', 'not-started'].map(f =>
              `<button class="filter-tab${activeFilter === f ? ' active' : ''}" data-filter="${f}">${
                { all: 'All Courses', 'in-progress': '⏳ In Progress', 'completed': '✅ Completed', 'not-started': '🔜 Not Started' }[f]
              }</button>`).join('')}
          </div>
          <div class="course-grid-dash" id="courseGrid"></div>`;

        const grid = el.querySelector('#courseGrid');
        function applyFilter(f) {
          activeFilter = f;
          el.querySelectorAll('.filter-tab').forEach(b => b.classList.toggle('active', b.dataset.filter === f));
          let list = courses;
          if (f === 'in-progress') list = list.filter(c => c.status === 'In Progress');
          else if (f === 'completed') list = list.filter(c => c.status === 'Completed');
          else if (f === 'not-started') list = list.filter(c => c.status === 'Not Started');
          grid.innerHTML = list.length ? list.map(courseCard).join('') : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">📭</div><h3>No courses match this filter</h3></div>`;
          bindStudentActions(el);
        }

        el.querySelectorAll('.filter-tab').forEach(b => b.onclick = () => applyFilter(b.dataset.filter));
        applyFilter(activeFilter);
      },

      progress(el) {
        const courses = roleData.enrolledCourses || [];
        const totalLessons = courses.reduce((a, c) => a + c.totalLessons, 0);
        const doneLessons = courses.reduce((a, c) => a + c.completedLessons, 0);
        const pct = totalLessons ? Math.round((doneLessons / totalLessons) * 100) : 0;
        const graded = (roleData.assessments || []).filter(a => a.score !== null);
        const avgScore = graded.length ? Math.round(graded.reduce((a, b) => a + b.score, 0) / graded.length) : 0;

        el.innerHTML = `
          <div class="section-head"><div><h2>📈 Learning Progress</h2><p>Calculated live from your enrollments and grades</p></div></div>
          <div class="stat-grid">
            ${[
              { icon: '🎯', val: pct + '%', label: 'Overall Progress' },
              { icon: '📚', val: courses.length, label: 'Enrolled Courses' },
              { icon: '✅', val: courses.filter(c => c.status === 'Completed').length, label: 'Completed' },
              { icon: '📝', val: graded.length ? avgScore + '%' : '—', label: 'Avg Assessment Score' }
            ].map(s => `<div class="stat-card"><div class="stat-card-icon">${s.icon}</div><div class="stat-card-value">${s.val}</div><div class="stat-card-label">${s.label}</div></div>`).join('')}
          </div>
          <div class="dash-panel">
            <b style="font-size:13px;display:block;margin-bottom:14px">Course Progress Breakdown</b>
            ${courses.length ? courses.map(c => {
              const cpct = Math.round((c.completedLessons / c.totalLessons) * 100);
              return `
                <div style="margin-bottom:12px">
                  <div style="font-size:11px;font-weight:700;margin-bottom:4px">${esc(c.title)}</div>
                  <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${cpct}%"></div></div>
                  <div class="progress-label" style="margin-top:3px"><span>${c.completedLessons}/${c.totalLessons} lessons</span><span>${cpct}%</span></div>
                </div>`;
            }).join('') : '<p style="font-size:12px;color:var(--muted)">No enrolled courses yet.</p>'}
          </div>`;
      },

      tasks(el) {
        const list = roleData.assessments || [];
        el.innerHTML = `
          <div class="section-head"><div><h2>📋 Assignments & Tasks</h2><p>Submit assignments directly to the database</p></div></div>
          <div class="task-list">${list.length ? list.map(assessmentItem).join('') : `<div class="empty-state"><p>No assignments found.</p></div>`}</div>`;
        bindStudentActions(el);
      },

      quizzes(el) {
        const quizzes = (roleData.assessments || []).filter(a => a.type === 'quiz' || a.type === 'exam');
        el.innerHTML = `
          <div class="section-head"><div><h2>📝 Quizzes & Exams</h2><p>Your quiz & exam scores from MySQL</p></div></div>
          <div class="table-wrap">
            <table class="dash-table">
              <thead><tr><th>Assessment</th><th>Course</th><th>Due Date</th><th>Score</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${quizzes.length ? quizzes.map(q => `
                  <tr>
                    <td style="font-weight:700">${esc(q.title)}</td>
                    <td>${esc(q.course)}</td>
                    <td>${esc(q.due_date || '—')}</td>
                    <td>${q.score !== null ? `${q.score}/${q.max_score}` : '—'}</td>
                    <td><span class="badge ${q.submission_status === 'Graded' ? 'status-completed' : q.submission_status === 'Pending' ? 'status-pending' : 'status-inactive'}">${q.submission_status || 'Not Submitted'}</span></td>
                    <td>${!q.submission_id ? `<button class="action-btn primary-action submit-assess-btn" data-id="${q.assessment_id}" data-title="${esc(q.title)}">Submit</button>` : '✓ Submitted'}</td>
                  </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--muted)">No quizzes or exams yet.</td></tr>`}
              </tbody>
            </table>
          </div>`;
        bindStudentActions(el);
      },

      certificates(el) {
        const certs = roleData.certificates || [];
        el.innerHTML = `
          <div class="section-head"><div><h2>🎓 Certificates</h2><p>Automatically issued upon completing 100% of a course</p></div></div>
          <div class="course-grid-dash">
            ${certs.length ? certs.map(c => `
              <div class="dash-panel" style="display:flex;gap:14px;align-items:center">
                <div style="font-size:36px">🎓</div>
                <div style="flex:1">
                  <div style="font-weight:700;font-size:13px">${esc(c.course_title)}</div>
                  <div style="font-size:10px;color:var(--muted);margin-top:3px">Issued: ${esc(c.issued_at)} · ID #${c.certificate_id}</div>
                </div>
                <button class="action-btn primary-action" onclick="toast('Certificate #${c.certificate_id} verified! 📄')">Verified</button>
              </div>`).join('') : `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">🔒</div><h3>No certificates yet</h3><p>Complete all lessons in an enrolled course to earn a certificate.</p></div>`}
          </div>`;
      }
    },

    /* ════════════════ INSTRUCTOR ════════════════ */
    Instructor: {
      overview(el) {
        const courses = roleData.courses || [];
        const students = roleData.students || [];
        const subs = roleData.submissions || [];
        const pendingSubs = subs.filter(s => s.status === 'Pending');
        const totalStudents = courses.reduce((a, c) => a + c.students, 0);
        const activeCourses = courses.filter(c => c.students > 0);
        const avgComp = activeCourses.length ? Math.round(activeCourses.reduce((a, c) => a + c.completionRate, 0) / activeCourses.length) : 0;

        el.innerHTML = `
          <div class="welcome-card">
            <div>
              <div class="welcome-greeting">Welcome, ${esc(currentUser.name)}! 👨‍🏫</div>
              <div class="welcome-msg">You own ${courses.length} course(s) with ${pendingSubs.length} pending submission(s) to grade.</div>
            </div>
            <div class="welcome-stats">
              <div class="welcome-stat"><div class="welcome-stat-val">${courses.length}</div><div class="welcome-stat-lbl">Courses</div></div>
              <div class="welcome-stat"><div class="welcome-stat-val">${totalStudents}</div><div class="welcome-stat-lbl">Enrollments</div></div>
              <div class="welcome-stat"><div class="welcome-stat-val">${avgComp}%</div><div class="welcome-stat-lbl">Avg Completion</div></div>
            </div>
          </div>

          <div class="stat-grid">
            ${[
              { icon: '📚', val: courses.length, label: 'My Courses' },
              { icon: '👩‍🎓', val: students.length, label: 'Enrolled Students' },
              { icon: '📊', val: avgComp + '%', label: 'Avg Completion' },
              { icon: '📝', val: pendingSubs.length, label: 'Pending Grades' }
            ].map(s => `<div class="stat-card"><div class="stat-card-icon">${s.icon}</div><div class="stat-card-value">${s.val}</div><div class="stat-card-label">${s.label}</div></div>`).join('')}
          </div>

          <div class="section-head">
            <div><h2>My Courses</h2></div>
            <button class="action-btn primary-action" id="newCourseBtnOverview">+ Create Course</button>
          </div>
          <div class="table-wrap">${instrCoursesTable(courses)}</div>

          <div class="section-head" style="margin-top:24px"><div><h2>📝 Pending Submissions</h2></div></div>
          <div class="task-list">${pendingSubs.length ? pendingSubs.map(submissionItem).join('') : `<div class="empty-state"><p>No pending submissions.</p></div>`}</div>`;

        el.querySelector('#newCourseBtnOverview').onclick = openCreateCourseModal;
        bindInstructorActions(el);
      },

      'my-courses'(el) {
        const courses = roleData.courses || [];
        el.innerHTML = `
          <div class="section-head">
            <div><h2>📚 My Courses</h2><p>Courses owned by your instructor account</p></div>
            <button class="action-btn primary-action" id="newCourseBtn">+ New Course</button>
          </div>
          <div class="table-wrap">${instrCoursesTable(courses)}</div>`;
        el.querySelector('#newCourseBtn').onclick = openCreateCourseModal;
        bindInstructorActions(el);
      },

      students(el) {
        const students = roleData.students || [];
        el.innerHTML = `
          <div class="section-head"><div><h2>👨‍🎓 My Students</h2><p>Strictly scoped to students enrolled in your own courses</p></div></div>
          <div class="dash-search">
            <input type="text" placeholder="Search by student or course..." id="stuSearch">
            <select id="stuFilter">
              <option value="all">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div class="table-wrap">
            <table class="dash-table">
              <thead><tr><th>Student</th><th>Course</th><th>Progress</th><th>Enrolled</th><th>Status</th></tr></thead>
              <tbody id="stuBody">${renderStudentsRows(students)}</tbody>
            </table>
          </div>`;

        const sIn = el.querySelector('#stuSearch');
        const fSel = el.querySelector('#stuFilter');
        const tbody = el.querySelector('#stuBody');
        function update() {
          const q = sIn.value.toLowerCase();
          const f = fSel.value;
          const list = students.filter(s =>
            (f === 'all' || s.status === f) &&
            (s.name.toLowerCase().includes(q) || s.course.toLowerCase().includes(q))
          );
          tbody.innerHTML = renderStudentsRows(list);
        }
        sIn.addEventListener('input', update);
        fSel.addEventListener('change', update);
      },

      grading(el) {
        const subs = roleData.submissions || [];
        el.innerHTML = `
          <div class="section-head"><div><h2>✅ Assignments & Grading</h2><p>Grade submissions directly into MySQL</p></div></div>
          <div class="task-list">${subs.length ? subs.map(submissionItem).join('') : `<div class="empty-state"><p>No submissions yet.</p></div>`}</div>`;
        bindInstructorActions(el);
      },

      analytics(el) {
        const courses = roleData.courses || [];
        el.innerHTML = `
          <div class="section-head"><div><h2>📊 Course Analytics</h2><p>Live enrollment & completion metrics</p></div></div>
          <div class="dash-panel">
            <b style="font-size:13px;display:block;margin-bottom:14px">Course Completion Rates</b>
            ${courses.length ? courses.map(c => `
              <div style="margin-bottom:12px">
                <div style="font-size:11px;font-weight:700;margin-bottom:4px">${esc(c.title)}</div>
                <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${c.completionRate}%"></div></div>
                <div class="progress-label" style="margin-top:3px"><span>${c.students} student(s)</span><span>${c.completionRate}%</span></div>
              </div>`).join('') : '<p style="font-size:12px;color:var(--muted)">No courses yet.</p>'}
          </div>`;
      }
    },

    /* ════════════════ MANAGER ════════════════ */
    Manager: {
      overview(el) {
        const st = roleData.stats || {};
        const pending = roleData.pendingCourses || [];
        el.innerHTML = `
          <div class="welcome-card">
            <div>
              <div class="welcome-greeting">Platform Overview 👑</div>
              <div class="welcome-msg">Live metrics directly from your zatuna MySQL database.</div>
            </div>
            <div class="welcome-stats">
              <div class="welcome-stat"><div class="welcome-stat-val">${st.activeUsers ?? 0}</div><div class="welcome-stat-lbl">Active Users</div></div>
              <div class="welcome-stat"><div class="welcome-stat-val">${st.completionRate ?? 0}%</div><div class="welcome-stat-lbl">Completion Rate</div></div>
            </div>
          </div>

          <div class="stat-grid">
            ${[
              { icon: '👩‍🎓', val: st.totalStudents ?? 0, label: 'Total Students' },
              { icon: '👨‍🏫', val: st.totalInstructors ?? 0, label: 'Instructors' },
              { icon: '📚', val: st.totalCourses ?? 0, label: 'Total Courses' },
              { icon: '📋', val: st.totalEnrollments ?? 0, label: 'Enrollments' },
              { icon: '✅', val: st.publishedCourses ?? 0, label: 'Published Courses' },
              { icon: '⏳', val: st.pendingCoursesCount ?? 0, label: 'Pending Review' }
            ].map(s => `<div class="stat-card"><div class="stat-card-icon">${s.icon}</div><div class="stat-card-value">${s.val}</div><div class="stat-card-label">${s.label}</div></div>`).join('')}
          </div>

          <div class="section-head"><div><h2>⏳ Pending Course Approvals</h2></div></div>
          ${pendingCoursesList(pending)}`;
        bindManagerActions(el);
      },

      users(el) {
        const users = roleData.users || [];
        el.innerHTML = `
          <div class="section-head">
            <div><h2>👥 User Management</h2><p>Manage all users in MySQL</p></div>
            <button class="action-btn primary-action" id="addUserBtn">+ Add User</button>
          </div>
          <div class="dash-search">
            <input type="text" placeholder="Search users..." id="userSearch">
            <select id="roleFilter">
              <option value="all">All Roles</option>
              <option value="Student">Student</option>
              <option value="Instructor">Instructor</option>
              <option value="Manager">Manager</option>
            </select>
            <select id="statusFilter">
              <option value="all">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
          <div class="table-wrap">
            <table class="dash-table">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Courses</th><th>Actions</th></tr></thead>
              <tbody id="userBody">${renderUsersRows(users)}</tbody>
            </table>
          </div>`;

        const sIn = el.querySelector('#userSearch');
        const rFil = el.querySelector('#roleFilter');
        const stFil = el.querySelector('#statusFilter');
        const tbody = el.querySelector('#userBody');

        function update() {
          const q = sIn.value.toLowerCase();
          const r = rFil.value;
          const s = stFil.value;
          const filtered = users.filter(u =>
            (r === 'all' || u.role === r) &&
            (s === 'all' || u.status === s) &&
            (u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
          );
          tbody.innerHTML = renderUsersRows(filtered);
          bindManagerActions(el);
        }

        [sIn, rFil, stFil].forEach(x => x.addEventListener('change', update));
        sIn.addEventListener('input', update);

        el.querySelector('#addUserBtn').onclick = () => {
          openFormModal('Add New User', `
            <label style="font-size:11px;font-weight:700;color:var(--muted)">Full Name<input name="name" required style="${fieldStyle()}"></label>
            <label style="font-size:11px;font-weight:700;color:var(--muted)">Email<input name="email" type="email" required style="${fieldStyle()}"></label>
            <label style="font-size:11px;font-weight:700;color:var(--muted)">Password<input name="password" type="password" value="1234" required minlength="4" style="${fieldStyle()}"></label>
            <label style="font-size:11px;font-weight:700;color:var(--muted)">Role
              <select name="role" style="${fieldStyle()}">
                <option value="Student">Student</option>
                <option value="Instructor">Instructor</option>
                <option value="Manager">Manager</option>
              </select>
            </label>`,
            async (fd) => {
              const res = await apiFetch('api/manager.php?action=create_user', {
                method: 'POST',
                body: JSON.stringify({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password'), role: fd.get('role') })
              });
              toast(res.message);
              await refreshAndRender('users');
            });
        };

        bindManagerActions(el);
      },

      'courses-mgmt'(el) {
        const courses = roleData.courses || [];
        el.innerHTML = `
          <div class="section-head"><div><h2>📚 Course Management</h2><p>All ${courses.length} courses in MySQL</p></div></div>
          <div class="dash-search"><input type="text" placeholder="Search courses..." id="courseSearch"></div>
          <div class="table-wrap">
            <table class="dash-table">
              <thead><tr><th>Course</th><th>Instructor</th><th>Category</th><th>Enrollments</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody id="courseMgmtBody">${renderManagerCoursesRows(courses)}</tbody>
            </table>
          </div>`;

        const sIn = el.querySelector('#courseSearch');
        const tbody = el.querySelector('#courseMgmtBody');
        sIn.addEventListener('input', () => {
          const q = sIn.value.toLowerCase();
          tbody.innerHTML = renderManagerCoursesRows(courses.filter(c =>
            c.title.toLowerCase().includes(q) || c.instructor.toLowerCase().includes(q)
          ));
          bindManagerActions(el);
        });
        bindManagerActions(el);
      },

      approvals(el) {
        el.innerHTML = `
          <div class="section-head"><div><h2>✅ Course Approvals</h2><p>Approve or reject pending courses</p></div></div>
          ${pendingCoursesList(roleData.pendingCourses || [])}`;
        bindManagerActions(el);
      },

      categories(el) {
        const cats = roleData.categories || [];
        el.innerHTML = `
          <div class="section-head">
            <div><h2>🏷️ Categories</h2><p>Manage course categories</p></div>
            <button class="action-btn primary-action" id="addCatBtn">+ Add Category</button>
          </div>
          <div class="table-wrap">
            <table class="dash-table">
              <thead><tr><th>ID</th><th>Name</th><th>Courses</th></tr></thead>
              <tbody>${cats.map(c => `<tr><td>#${c.category_id}</td><td style="font-weight:700">${esc(c.name)}</td><td>${c.course_count}</td></tr>`).join('')}</tbody>
            </table>
          </div>`;

        el.querySelector('#addCatBtn').onclick = () => {
          openFormModal('Add Category', `
            <label style="font-size:11px;font-weight:700;color:var(--muted)">Category Name<input name="name" required style="${fieldStyle()}"></label>`,
            async (fd) => {
              const res = await apiFetch('api/manager.php?action=add_category', {
                method: 'POST',
                body: JSON.stringify({ name: fd.get('name') })
              });
              toast(res.message);
              await refreshAndRender('categories');
            });
        };
      },

      analytics(el) {
        const st = roleData.stats || {};
        const cats = roleData.categories || [];
        const maxC = Math.max(1, ...cats.map(c => Number(c.course_count)));
        el.innerHTML = `
          <div class="section-head"><div><h2>📊 Analytics & Reports</h2><p>Real-time counts from MySQL</p></div></div>
          <div class="flex-row">
            <div class="flex-col dash-panel">
              <b style="font-size:13px;display:block;margin-bottom:14px">Courses per Category</b>
              <div class="css-chart">
                ${cats.map(c => `
                  <div class="chart-bar-wrap">
                    <div class="chart-bar" data-val="${c.course_count}" style="height:${Math.round((Number(c.course_count) / maxC) * 100)}%"></div>
                    <div class="chart-label">${esc(c.name.slice(0, 6))}</div>
                  </div>`).join('')}
              </div>
            </div>
            <div class="flex-col dash-panel">
              <b style="font-size:13px;display:block;margin-bottom:14px">Platform Summary</b>
              ${[
                ['Total Students', st.totalStudents],
                ['Total Instructors', st.totalInstructors],
                ['Total Managers', st.totalManagers],
                ['Total Enrollments', st.totalEnrollments],
                ['Completion Rate', (st.completionRate ?? 0) + '%']
              ].map(([k, v]) => `
                <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);font-size:12px">
                  <span style="color:var(--muted)">${k}</span><b>${v ?? 0}</b>
                </div>`).join('')}
            </div>
          </div>`;
      }
    }
  };

  /* ── COMPONENT RENDERERS & ACTION BINDERS ── */
  function courseCard(c) {
    const pct = c.totalLessons > 0 ? Math.round((c.completedLessons / c.totalLessons) * 100) : 0;
    const isDone = c.completedLessons >= c.totalLessons;
    return `
      <div class="dash-course-card">
        <div class="dash-course-thumb">
          <img src="${esc(c.image)}" alt="${esc(c.title)}" onerror="this.style.display='none';this.parentNode.style.background='var(--pale)'">
          <span class="dash-course-status-badge status-${c.status.toLowerCase().replace(' ', '-')}">${esc(c.status)}</span>
        </div>
        <div class="dash-course-body">
          <div class="dash-course-cat">${esc(c.category)} · ${esc(c.level)}</div>
          <div class="dash-course-title">${esc(c.title)}</div>
          <div class="dash-course-instructor">👤 ${esc(c.instructor)}</div>
          <div class="progress-wrap">
            <div class="progress-label"><span>${c.completedLessons}/${c.totalLessons} lessons</span><span>${pct}%</span></div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <div class="dash-course-foot">
            <a href="${esc(c.videoUrl)}" target="_blank" class="action-btn" style="text-decoration:none">▶ Watch</a>
            ${!isDone
              ? `<button class="action-btn primary-action complete-lesson-btn" data-enrollment-id="${c.enrollment_id}">✓ Complete Next Lesson</button>`
              : `<span class="badge status-completed">🎓 Completed</span>`}
          </div>
        </div>
      </div>`;
  }

  function assessmentItem(a) {
    const today = new Date().toISOString().slice(0, 10);
    const urgency = a.submission_id ? 'upcoming' : (a.due_date && a.due_date < today ? 'overdue' : 'soon');
    const icons = { assignment: '📄', quiz: '📝', exam: '📋' };
    return `
      <div class="task-item task-${urgency}">
        <div class="task-dot"></div>
        <div class="task-info">
          <div class="task-title">${icons[a.type] || '📌'} ${esc(a.title)}</div>
          <div class="task-course">${esc(a.course)} · Max Score: ${a.max_score}</div>
          <div class="task-due">${a.submission_status === 'Graded'
            ? `✅ Graded: ${a.score}/${a.max_score}${a.feedback ? ' – ' + esc(a.feedback) : ''}`
            : a.submission_status === 'Pending'
              ? '⏳ Submitted – Awaiting Grade'
              : `📅 Due: ${esc(a.due_date || 'No deadline')}`}</div>
        </div>
        ${!a.submission_id
          ? `<button class="action-btn primary-action submit-assess-btn" data-id="${a.assessment_id}" data-title="${esc(a.title)}">Submit</button>`
          : `<span class="badge ${a.submission_status === 'Graded' ? 'status-completed' : 'status-pending'}">${esc(a.submission_status)}</span>`}
      </div>`;
  }

  function bindStudentActions(el) {
    el.querySelectorAll('.complete-lesson-btn').forEach(btn => {
      btn.onclick = async () => {
        try {
          const res = await apiFetch('api/student.php?action=complete_lesson', {
            method: 'POST',
            body: JSON.stringify({ enrollment_id: parseInt(btn.dataset.enrollmentId, 10) })
          });
          toast(res.certificate_issued ? '🎓 Course completed! Certificate issued!' : `Lesson completed (${res.completed_lessons}/${res.total_lessons}) ✓`);
          await refreshAndRender();
        } catch (err) {
          toast('❌ ' + err.message);
        }
      };
    });

    el.querySelectorAll('.submit-assess-btn').forEach(btn => {
      btn.onclick = () => {
        openFormModal(`Submit: ${btn.dataset.title}`, `
          <label style="font-size:11px;font-weight:700;color:var(--muted)">Attachment / Solution Link (optional)
            <input name="file_url" placeholder="https://..." style="${fieldStyle()}">
          </label>`,
          async (fd) => {
            const res = await apiFetch('api/student.php?action=submit_assessment', {
              method: 'POST',
              body: JSON.stringify({ assessment_id: parseInt(btn.dataset.id, 10), file_url: fd.get('file_url') })
            });
            toast(res.message);
            await refreshAndRender();
          });
      };
    });
  }

  function instrCoursesTable(courses) {
    if (!courses.length) return `<div class="empty-state"><p>No courses created yet.</p></div>`;
    return `
      <table class="dash-table">
        <thead><tr><th>Course</th><th>Status</th><th>Students</th><th>Completion</th><th>Actions</th></tr></thead>
        <tbody>
          ${courses.map(c => `
            <tr>
              <td style="font-weight:700">${esc(c.title)}</td>
              <td><span class="badge status-${c.status.toLowerCase()}">${esc(c.status)}</span></td>
              <td>${c.students}</td>
              <td>
                <div style="display:flex;align-items:center;gap:8px">
                  <div class="progress-bar-bg" style="width:80px"><div class="progress-bar-fill" style="width:${c.completionRate}%"></div></div>
                  <span style="font-size:10px;font-weight:700">${c.completionRate}%</span>
                </div>
              </td>
              <td class="action-btns">
                ${c.status === 'Draft' ? `<button class="action-btn primary-action submit-review-btn" data-id="${c.course_id}">Submit for Approval</button>` : `<span style="font-size:10px;color:var(--muted)">${esc(c.category)}</span>`}
              </td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  }

  function renderStudentsRows(students) {
    if (!students.length) return `<tr><td colspan="5" style="text-align:center;color:var(--muted)">No enrolled students found.</td></tr>`;
    return students.map(s => `
      <tr>
        <td><div class="user-cell"><div class="user-cell-avatar">${initials(s.name)}</div><div><div class="user-cell-name">${esc(s.name)}</div><div class="user-cell-email">${esc(s.email)}</div></div></div></td>
        <td>${esc(s.course)}</td>
        <td><div style="display:flex;align-items:center;gap:8px"><div class="progress-bar-bg" style="width:80px"><div class="progress-bar-fill" style="width:${s.progress}%"></div></div><span style="font-size:10px;font-weight:700">${s.progress}%</span></div></td>
        <td style="font-size:10px;color:var(--muted)">${esc(s.enrolledAt)}</td>
        <td><span class="badge status-${s.status.toLowerCase()}">${esc(s.status)}</span></td>
      </tr>`).join('');
  }

  function submissionItem(s) {
    return `
      <div class="task-item task-${s.status === 'Pending' ? 'soon' : 'upcoming'}">
        <div class="task-dot"></div>
        <div class="task-info">
          <div class="task-title">${esc(s.title)} – <span style="color:var(--muted)">${esc(s.student)}</span></div>
          <div class="task-course">${esc(s.course)} · ${esc(s.type)} · Submitted: ${esc(s.submitted)}</div>
          <div class="task-due">${s.status === 'Graded' ? `✅ Graded: ${s.score}/${s.max_score}` : '⏳ Awaiting Grade'}</div>
        </div>
        ${s.status === 'Pending'
          ? `<button class="action-btn primary-action grade-sub-btn" data-id="${s.submission_id}" data-max="${s.max_score}" data-student="${esc(s.student)}">Grade</button>`
          : `<span class="badge status-completed">Graded</span>`}
      </div>`;
  }

  function openCreateCourseModal() {
    const cats = roleData.categories || [];
    openFormModal('Create New Course', `
      <label style="font-size:11px;font-weight:700;color:var(--muted)">Title<input name="title" required style="${fieldStyle()}"></label>
      <label style="font-size:11px;font-weight:700;color:var(--muted)">Category
        <select name="category_id" style="${fieldStyle()}">${cats.map(c => `<option value="${c.category_id}">${esc(c.name)}</option>`).join('')}</select>
      </label>
      <label style="font-size:11px;font-weight:700;color:var(--muted)">Description<textarea name="description" rows="2" style="${fieldStyle()}"></textarea></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Type
          <select name="type" style="${fieldStyle()}"><option value="free">Free</option><option value="paid">Paid</option></select>
        </label>
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Price (\$)<input name="price" type="number" step="0.01" value="0" style="${fieldStyle()}"></label>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Level
          <select name="level" style="${fieldStyle()}"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
        </label>
        <label style="font-size:11px;font-weight:700;color:var(--muted)">Duration (hours)<input name="duration_hours" type="number" min="1" value="10" style="${fieldStyle()}"></label>
      </div>
      <label style="font-size:11px;font-weight:700;color:var(--muted)">Video URL<input name="video_url" placeholder="https://youtube.com/..." style="${fieldStyle()}"></label>
      <label style="font-size:11px;font-weight:700;color:var(--muted)">Initial Status
        <select name="status" style="${fieldStyle()}"><option value="Pending">Submit for Manager Approval</option><option value="Draft">Save as Draft</option></select>
      </label>`,
      async (fd) => {
        const res = await apiFetch('api/instructor.php?action=create_course', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(fd.entries()))
        });
        toast(res.message);
        await refreshAndRender();
      });
  }

  function bindInstructorActions(el) {
    el.querySelectorAll('.submit-review-btn').forEach(btn => {
      btn.onclick = async () => {
        try {
          const res = await apiFetch('api/instructor.php?action=submit_for_review', {
            method: 'POST',
            body: JSON.stringify({ course_id: parseInt(btn.dataset.id, 10) })
          });
          toast(res.message);
          await refreshAndRender();
        } catch (err) { toast('❌ ' + err.message); }
      };
    });

    el.querySelectorAll('.grade-sub-btn').forEach(btn => {
      btn.onclick = () => {
        openFormModal(`Grade: ${btn.dataset.student}`, `
          <label style="font-size:11px;font-weight:700;color:var(--muted)">Score (0 – ${btn.dataset.max})
            <input name="score" type="number" min="0" max="${btn.dataset.max}" required style="${fieldStyle()}">
          </label>
          <label style="font-size:11px;font-weight:700;color:var(--muted)">Feedback
            <textarea name="feedback" rows="3" placeholder="Great work!" style="${fieldStyle()}"></textarea>
          </label>`,
          async (fd) => {
            const res = await apiFetch('api/instructor.php?action=grade_submission', {
              method: 'POST',
              body: JSON.stringify({
                submission_id: parseInt(btn.dataset.id, 10),
                score: parseInt(fd.get('score'), 10),
                feedback: fd.get('feedback')
              })
            });
            toast(res.message);
            await refreshAndRender();
          });
      };
    });
  }

  function renderUsersRows(users) {
    return users.map(u => `
      <tr>
        <td><div class="user-cell"><div class="user-cell-avatar">${initials(u.name)}</div><div><div class="user-cell-name">${esc(u.name)}</div><div class="user-cell-email">${esc(u.email)}</div></div></div></td>
        <td><span class="badge ${u.role === 'Manager' ? 'status-pending' : u.role === 'Instructor' ? 'status-published' : 'status-completed'}">${esc(u.role)}</span></td>
        <td><span class="badge status-${u.status.toLowerCase()}">${esc(u.status)}</span></td>
        <td style="font-size:10px;color:var(--muted)">${esc(u.lastActive)}</td>
        <td>${u.courses}</td>
        <td class="action-btns">
          <button class="action-btn change-role-btn" data-id="${u.user_id}" data-role="${esc(u.role)}" data-name="${esc(u.name)}">Role</button>
          ${u.status === 'Suspended'
            ? `<button class="action-btn primary-action user-status-btn" data-id="${u.user_id}" data-status="Active">Activate</button>`
            : `<button class="action-btn danger user-status-btn" data-id="${u.user_id}" data-status="Suspended" data-name="${esc(u.name)}">Suspend</button>`}
        </td>
      </tr>`).join('');
  }

  function renderManagerCoursesRows(courses) {
    return courses.map(c => `
      <tr>
        <td style="font-weight:700;max-width:220px;white-space:normal">${esc(c.title)}</td>
        <td>${esc(c.instructor)}</td>
        <td>${esc(c.category)}</td>
        <td>${c.enrollments}</td>
        <td><span class="badge status-${c.status.toLowerCase()}">${esc(c.status)}</span></td>
        <td class="action-btns">
          ${c.status !== 'Published' ? `<button class="action-btn primary-action course-review-btn" data-id="${c.course_id}" data-status="Published">Publish</button>` : ''}
          ${c.status !== 'Archived' ? `<button class="action-btn danger course-review-btn" data-id="${c.course_id}" data-status="Archived" data-title="${esc(c.title)}">Archive</button>` : ''}
        </td>
      </tr>`).join('');
  }

  function pendingCoursesList(courses) {
    if (!courses.length) return `<div class="empty-state"><div class="empty-icon">✅</div><h3>All caught up</h3><p>No courses pending approval.</p></div>`;
    return `<div class="task-list">${courses.map(c => `
      <div class="task-item task-upcoming">
        <div class="task-dot"></div>
        <div class="task-info">
          <div class="task-title">${esc(c.title)}</div>
          <div class="task-course">${esc(c.instructor)} · ${esc(c.category)} · ${esc(c.level)}</div>
        </div>
        <div class="action-btns">
          <button class="action-btn primary-action course-review-btn" data-id="${c.course_id}" data-status="Published">Approve</button>
          <button class="action-btn danger course-review-btn" data-id="${c.course_id}" data-status="Rejected" data-title="${esc(c.title)}">Reject</button>
        </div>
      </div>`).join('')}</div>`;
  }

  function bindManagerActions(el) {
    el.querySelectorAll('.user-status-btn').forEach(btn => {
      btn.onclick = () => {
        const id = parseInt(btn.dataset.id, 10);
        const status = btn.dataset.status;
        const run = async () => {
          try {
            const res = await apiFetch('api/manager.php?action=update_user_status', {
              method: 'POST',
              body: JSON.stringify({ user_id: id, status })
            });
            toast(res.message);
            await refreshAndRender();
          } catch (err) { toast('❌ ' + err.message); }
        };
        if (status === 'Suspended') {
          confirmAction(`Suspend ${btn.dataset.name}?`, 'The user will lose access immediately.', run);
        } else run();
      };
    });

    el.querySelectorAll('.change-role-btn').forEach(btn => {
      btn.onclick = () => {
        openFormModal(`Change Role: ${btn.dataset.name}`, `
          <label style="font-size:11px;font-weight:700;color:var(--muted)">Select Role
            <select name="role" style="${fieldStyle()}">
              ${['Student', 'Instructor', 'Manager'].map(r => `<option ${r === btn.dataset.role ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
          </label>`,
          async (fd) => {
            const res = await apiFetch('api/manager.php?action=update_user_role', {
              method: 'POST',
              body: JSON.stringify({ user_id: parseInt(btn.dataset.id, 10), role: fd.get('role') })
            });
            toast(res.message);
            await refreshAndRender();
          });
      };
    });

    el.querySelectorAll('.course-review-btn').forEach(btn => {
      btn.onclick = () => {
        const id = parseInt(btn.dataset.id, 10);
        const status = btn.dataset.status;
        const run = async () => {
          try {
            const res = await apiFetch('api/manager.php?action=review_course', {
              method: 'POST',
              body: JSON.stringify({ course_id: id, status })
            });
            toast(res.message);
            await refreshAndRender();
          } catch (err) { toast('❌ ' + err.message); }
        };
        if (status === 'Rejected' || status === 'Archived') {
          confirmAction(`${status} "${btn.dataset.title}"?`, 'Confirm changing course visibility.', run);
        } else run();
      };
    });
  }

  /* ── CONFIRM DIALOG ── */
  window.confirmAction = function (title, msg, cb) {
    const dialog = $('#confirmDialog');
    $('#confirmTitle').textContent = title;
    $('#confirmMsg').textContent = msg;
    dialog.showModal();
    $('#confirmOk').onclick = () => { dialog.close(); cb(); };
    $('#confirmCancel').onclick = () => dialog.close();
  };

  /* ── NOTIFICATIONS & TOPBAR MENUS ── */
  function renderNotifications() {
    const list = $('#notifList');
    list.innerHTML = notifications.length
      ? notifications.map((n, i) => `
          <div class="notif-item ${n.read ? 'read' : ''}" data-i="${i}">
            <div class="notif-dot"></div>
            <div class="notif-text">${esc(n.text)}<div class="notif-time">${esc(n.time)}</div></div>
          </div>`).join('')
      : '<div class="empty-state" style="padding:30px"><div class="empty-icon">🔔</div><p>No notifications</p></div>';

    list.querySelectorAll('.notif-item').forEach(item => {
      item.onclick = () => {
        notifications[parseInt(item.dataset.i, 10)].read = true;
        item.classList.add('read');
        updateNotifBadge();
      };
    });
  }

  $('#notifBtn').onclick = (e) => {
    e.stopPropagation();
    $('#notifPanel').classList.toggle('hidden');
    if (!$('#notifPanel').classList.contains('hidden')) renderNotifications();
  };
  $('#notifClear').onclick = () => { notifications.forEach(n => n.read = true); updateNotifBadge(); renderNotifications(); };
  document.addEventListener('click', e => {
    if (!$('#notifPanel').contains(e.target) && e.target !== $('#notifBtn')) $('#notifPanel').classList.add('hidden');
    if (!$('#topbarProfile').contains(e.target)) $('#dotsDropdown').classList.add('hidden');
  });

  $('#dotsMenuBtn').onclick = (e) => { e.stopPropagation(); $('#dotsDropdown').classList.toggle('hidden'); };

  $$('.dots-item').forEach(item => {
    item.onclick = async (e) => {
      e.preventDefault();
      const action = item.dataset.action;
      $('#dotsDropdown').classList.add('hidden');
      if (action === 'logout') {
        try { await apiFetch('api/auth.php?action=logout', { method: 'POST' }); } catch (err) { /* ignore */ }
        localStorage.removeItem('edugreen-user');
        window.location.href = 'index.html';
      } else if (action === 'settings' || action === 'profile') {
        navigateTo('settings', 'Settings');
      } else {
        toast('Feature available in full release.');
      }
    };
  });

  /* ── MOBILE SIDEBAR ── */
  function openSidebar() { $('#sidebar').classList.add('open'); $('#sidebarOverlay').classList.add('open'); document.body.style.overflow = 'hidden'; }
  function closeSidebar() { $('#sidebar').classList.remove('open'); $('#sidebarOverlay').classList.remove('open'); document.body.style.overflow = ''; }
  $('#topbarHamburger').onclick = openSidebar;
  $('#sidebarClose').onclick = closeSidebar;
  $('#sidebarOverlay').onclick = closeSidebar;

  /* ── INIT ── */
  try {
    await loadRoleData();
    renderSidebar();
    renderTopbar();
    navigateTo('overview', NAV[currentUser.role]?.[0]?.label || 'Overview');
  } catch (err) {
    toast('❌ ' + err.message);
  }
})();
