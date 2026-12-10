(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const search = $("#search");
  const category = $("#category");
  const type = $("#type");
  const sort = $("#sort");
  let toastTimer;

  // Live data loaded from MySQL API (falls back to courses.js if API unreachable)
  let coursesData = window.COURSES || [];
  let categoriesData = window.COURSE_CATEGORIES || [];
  let enrolledCourseIds = [];

  const escape = s => String(s || "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

  const initials = n => {
    if (!n) return "??";
    return String(n).trim().split(/\s+/).map(x => x[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "??";
  };

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
  }

  async function apiFetch(url, options = {}) {
    if (window.location.protocol === "file:") {
      throw new Error("Please open the project via XAMPP (http://localhost/Zatuna) so PHP & MySQL can run.");
    }
    const res = await fetch(url, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => null);
    if (!data) throw new Error("Invalid server response.");
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || "Request failed.");
    }
    return data;
  }

  function theme(t) {
    root.dataset.theme = t;
    localStorage.setItem("edugreen-theme", t);
    $("#themeBtn").textContent = t === "dark" ? "☼" : "☾";
    $("#themeBtn").ariaLabel = t === "dark" ? "Switch to light mode" : "Switch to dark mode";
  }

  theme(localStorage.getItem("edugreen-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  $("#themeBtn").onclick = () => theme(root.dataset.theme === "dark" ? "light" : "dark");

  function populateCategorySelect() {
    while (category.options.length > 1) category.remove(1);
    categoriesData.forEach(c => category.add(new Option(c, c)));
  }

  function card(c) {
    let image = c.image ? `<img src="${escape(c.image)}" alt="${escape(c.title)} cover">` : "";
    let teacherName = c.instructor || c.channel || "Instructor";
    let user = getStoredUser();
    let isEnrolled = c.course_id && enrolledCourseIds.includes(c.course_id);
    let enrollBtn = (c.course_id && (!user || user.role === "Student"))
      ? `<button type="button" class="watchLink enrollBtn" data-course-id="${c.course_id}" ${isEnrolled ? "disabled style='opacity:0.7'" : ""}>${isEnrolled ? "✓ Enrolled" : "+ Enroll"}</button>`
      : "";

    return `
      <article class="course" data-id="${escape(c.id)}" data-course-id="${c.course_id || ""}" data-url="${escape(c.videoUrl)}">
        <div class="courseImage">
          ${image}
          <div class="placeholder ${c.image ? "hidden" : ""}">
            <span class="pic">▶</span>
            <b>${escape(c.id)}</b>
            <small>Click to watch video</small>
          </div>
          <span class="ribbon ${c.type === "paid" ? "paid" : ""}">${c.type === "free" ? "FREE" : escape(c.currency) + c.price}</span>
        </div>
        <div class="courseBody">
          <span class="cat">${escape(c.category)}</span>
          <h4>${escape(c.title)}</h4>
          <div class="meta">
            <span class="teacher"><i>${initials(teacherName)}</i><span>${escape(teacherName)}</span></span>
            <span class="duration">◷ ${c.durationHours} hours</span>
          </div>
          <div class="courseFoot">
            <span class="price ${c.type === "free" ? "free" : ""}">${c.type === "free" ? "Free" : escape(c.currency) + c.price}</span>
            <div style="display:flex;gap:6px;align-items:center">
              ${enrollBtn}
              <a href="${escape(c.videoUrl)}" target="_blank" rel="noopener noreferrer" class="watchLink" onclick="event.stopPropagation()">Watch ↗</a>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function render() {
    let q = search.value.toLowerCase().trim();
    let items = coursesData.filter(c => {
      let teacherName = c.instructor || c.channel || "";
      return (!q || `${c.title} ${teacherName} ${c.category} ${c.id}`.toLowerCase().includes(q)) &&
        (category.value === "all" || c.category === category.value) &&
        (type.value === "all" || c.type === type.value);
    });

    switch (sort.value) {
      case "title": items.sort((a, b) => (a.title || "").localeCompare(b.title || "")); break;
      case "duration": items.sort((a, b) => (a.durationHours || 0) - (b.durationHours || 0)); break;
      case "price-low": items.sort((a, b) => (a.price || 0) - (b.price || 0)); break;
      case "price-high": items.sort((a, b) => (b.price || 0) - (a.price || 0)); break;
    }

    let f = items.filter(c => c.type === "free");
    let p = items.filter(c => c.type === "paid");

    $("#freeGrid").innerHTML = f.map(card).join("");
    $("#paidGrid").innerHTML = p.map(card).join("");

    $("#freeCount").textContent = f.length + " courses";
    $("#paidCount").textContent = p.length + " courses";
    $("#summary").textContent = `Showing ${items.length} of ${coursesData.length} courses`;

    $("#free-courses").classList.toggle("hidden", !f.length);
    $("#paid-courses").classList.toggle("hidden", !p.length);
    $("#empty").classList.toggle("hidden", !!items.length);

    $$(".course").forEach(b => {
      b.onclick = () => {
        let url = b.dataset.url;
        if (url) window.open(url, "_blank");
      };
    });

    $$(".enrollBtn").forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const courseId = parseInt(btn.dataset.courseId, 10);
        if (!courseId) return;
        try {
          const res = await apiFetch("api/courses.php?action=enroll", {
            method: "POST",
            body: JSON.stringify({ course_id: courseId })
          });
          if (!enrolledCourseIds.includes(courseId)) {
            enrolledCourseIds.push(courseId);
          }
          toast(res.message || "Enrolled successfully!");
          render();
        } catch (err) {
          toast("⚠️ " + err.message);
        }
      };
    });
  }

  function clear() {
    search.value = "";
    category.value = "all";
    type.value = "all";
    sort.value = "default";
    $$(".categoryCard").forEach(b => b.classList.remove("selected"));
    render();
  }

  function categories() {
    let symbols = {
      "Web Development": "⌘",
      "Programming": "</>",
      "Data Science": "▥",
      "Artificial Intelligence": "✳",
      "Graphic Design": "◈",
      "Business": "↗",
      "Marketing": "◎",
      "Personal Development": "✦",
      "Mathematics": "∑"
    };

    $("#categoryGrid").innerHTML = categoriesData.map(c => `
      <button class="categoryCard" data-cat="${escape(c)}">
        <span class="catIcon">${symbols[c] || "✳"}</span>
        <span><b>${escape(c)}</b><small>${coursesData.filter(x => x.category === c).length} courses</small></span>
        <span>↗</span>
      </button>
    `).join("");

    $$(".categoryCard").forEach(b => b.onclick = () => {
      category.value = b.dataset.cat;
      $$(".categoryCard").forEach(x => x.classList.toggle("selected", x === b));
      render();
      $("#courses").scrollIntoView({ behavior: "smooth" });
    });
  }

  // --- AUTHENTICATION LOGIC ---
  function getStoredUser() {
    try {
      return JSON.parse(localStorage.getItem("edugreen-user"));
    } catch (e) {
      return null;
    }
  }

  function setStoredUser(user) {
    if (user) {
      localStorage.setItem("edugreen-user", JSON.stringify(user));
      document.body.style.overflow = "";
    } else {
      localStorage.removeItem("edugreen-user");
      document.body.style.overflow = "hidden";
    }
    renderUserHeader();
    updateAuthModalState();
  }

  function updateAuthModalState() {
    const user = getStoredUser();
    const closeBtn = $("#closeAuthDialog");
    if (closeBtn) {
      closeBtn.style.display = user ? "block" : "none";
    }
  }

  function renderUserHeader() {
    const container = $("#userActions");
    if (!container) return;
    const user = getStoredUser();

    if (user) {
      container.innerHTML = `
        <div class="userProfile">
          <span class="userAvatar">${initials(user.name || user.email)}</span>
          <span class="userName">${escape(user.name || user.email.split("@")[0])}</span>
          <span class="roleBadge">${escape(user.role || "User")}</span>
          <a href="dashboard.html" class="btn primary" style="padding:6px 14px;font-size:12px;text-decoration:none">Dashboard ↗</a>
          <button id="signOutBtn" class="signOutBtn">Sign Out</button>
        </div>
      `;
      $("#signOutBtn").onclick = async () => {
        try {
          await apiFetch("api/auth.php?action=logout", { method: "POST" });
        } catch (e) { /* ignore */ }
        enrolledCourseIds = [];
        setStoredUser(null);
        render();
        toast("You have signed out.");
        setTimeout(() => openAuthModal("signin"), 200);
      };
    } else {
      container.innerHTML = `
        <button class="btn ghost auth" id="signinBtn">Sign in</button>
        <button class="btn primary auth" id="signupBtn">Get started ↗</button>
      `;
      bindAuthButtons();
    }
  }

  function openAuthModal(mode = "signin") {
    const authDialog = $("#authDialog");
    if (!authDialog) return;
    switchAuthTab(mode);
    updateAuthModalState();

    if (!getStoredUser()) {
      document.body.style.overflow = "hidden";
    }

    if (!authDialog.open) {
      authDialog.showModal();
    }
  }

  function switchAuthTab(mode) {
    const isSignin = mode === "signin";
    $("#tabSignin").classList.toggle("active", isSignin);
    $("#tabSignup").classList.toggle("active", !isSignin);
    $("#signinForm").classList.toggle("hidden", !isSignin);
    $("#signupForm").classList.toggle("hidden", isSignin);
  }

  function bindAuthButtons() {
    const signinBtn = $("#signinBtn");
    const signupBtn = $("#signupBtn");
    if (signinBtn) signinBtn.onclick = () => openAuthModal("signin");
    if (signupBtn) signupBtn.onclick = () => openAuthModal("signup");
    $$(".auth").forEach(a => {
      a.onclick = (e) => {
        e.preventDefault();
        let href = a.getAttribute("href") || "";
        openAuthModal(href.includes("signup") ? "signup" : "signin");
      };
    });
  }

  async function performLogin(email, password) {
    try {
      const res = await apiFetch("api/auth.php?action=login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      setStoredUser(res.user);
      $("#authDialog").close();
      await loadCatalogFromServer();
      toast(`Welcome, ${res.user.name}! (${res.user.role}) 👋`);
    } catch (err) {
      toast("❌ " + err.message);
    }
  }

  // Bind global UI controls
  [search, category, type, sort].forEach(el => el.addEventListener(el === search ? "input" : "change", render));
  $("#clear").onclick = clear;
  $("#emptyClear").onclick = clear;
  $("#closeDialog").onclick = () => $("#dialog").close();
  $("#dialog").addEventListener("click", e => {
    if (e.target === $("#dialog")) $("#dialog").close();
  });

  $("#menuBtn").onclick = () => $("#navLinks").classList.toggle("open");
  $$(".links a").forEach(a => a.onclick = () => $("#navLinks").classList.remove("open"));

  // Bind auth modal controls
  $("#tabSignin").onclick = () => switchAuthTab("signin");
  $("#tabSignup").onclick = () => switchAuthTab("signup");

  // Prevent closing when user is not signed in
  $("#closeAuthDialog").onclick = () => {
    if (!getStoredUser()) {
      toast("🔒 Registration is mandatory to access the website.");
      return;
    }
    document.body.style.overflow = "";
    $("#authDialog").close();
  };

  $("#authDialog").addEventListener("cancel", e => {
    if (!getStoredUser()) {
      e.preventDefault();
      toast("🔒 Sign in is required to explore Zatuna.");
    }
  });

  $("#authDialog").addEventListener("click", e => {
    if (e.target === $("#authDialog")) {
      if (!getStoredUser()) {
        toast("🔒 Please sign in to access the platform.");
        return;
      }
      document.body.style.overflow = "";
      $("#authDialog").close();
    }
  });

  // Handle Demo Buttons (authenticates via PHP + MySQL)
  $$(".demoBtn").forEach(btn => {
    btn.onclick = () => {
      const email = btn.dataset.email;
      $("#signinEmail").value = email;
      $("#signinPassword").value = "1234";
      performLogin(email, "1234");
    };
  });

  $("#signinForm").onsubmit = e => {
    e.preventDefault();
    const email = $("#signinEmail").value.trim().toLowerCase();
    const password = $("#signinPassword").value;
    performLogin(email, password);
  };

  $("#signupForm").onsubmit = async e => {
    e.preventDefault();
    const name = $("#signupName").value.trim();
    const email = $("#signupEmail").value.trim().toLowerCase();
    const role = $("#signupRole") ? $("#signupRole").value : "Student";
    const password = $("#signupPassword").value;

    try {
      const res = await apiFetch("api/auth.php?action=register", {
        method: "POST",
        body: JSON.stringify({ name, email, role, password })
      });
      setStoredUser(res.user);
      $("#authDialog").close();
      await loadCatalogFromServer();
      toast(`Account created as ${res.user.role}! Welcome, ${res.user.name}! 🎉`);
    } catch (err) {
      toast("❌ " + err.message);
    }
  };

  $("#googleLogin").onclick = () => {
    toast("Use Sign In / Create Account or Demo buttons to connect with MySQL.");
  };

  $("#githubLogin").onclick = () => {
    toast("Use Sign In / Create Account or Demo buttons to connect with MySQL.");
  };

  $("#forgotPassword").onclick = e => {
    e.preventDefault();
    toast("Password for seeded demo accounts is: 1234");
  };

  async function loadCatalogFromServer() {
    try {
      const data = await apiFetch("api/courses.php?action=list", { method: "GET" });
      if (Array.isArray(data.courses) && data.courses.length > 0) {
        coursesData = data.courses;
      }
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        categoriesData = data.categories;
      }
      enrolledCourseIds = data.enrolledCourseIds || [];
    } catch (e) {
      // Fallback to local courses.js if API not yet reachable
    }
    populateCategorySelect();
    categories();
    render();
  }

  async function init() {
    if (window.location.protocol !== "file:") {
      try {
        const me = await apiFetch("api/auth.php?action=me", { method: "GET" });
        setStoredUser(me.user || null);
      } catch (e) {
        setStoredUser(null);
      }
    } else {
      toast("⚠️ Open via http://localhost/Zatuna on XAMPP to enable database features.");
    }

    await loadCatalogFromServer();

    if (!getStoredUser()) {
      document.body.style.overflow = "hidden";
      setTimeout(() => openAuthModal("signin"), 300);
    }
  }

  init();
})();