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

  function syncToastHost() {
    const t = $("#toast");
    if (!t) return null;
    const openDialogs = $$("dialog[open]");
    const host = openDialogs[openDialogs.length - 1] || document.body;
    if (t.parentElement !== host) {
      host.appendChild(t);
    }
    return t;
  }

  function toast(msg) {
    const t = syncToastHost();
    if (!t) return;
    clearTimeout(toastTimer);
    t.textContent = msg;
    void t.offsetWidth;
    t.classList.add("show");
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  }

  function setAlert(el, msg, type = "error") {
    if (!el) return;
    if (!msg) {
      el.textContent = "";
      el.classList.add("hidden");
      el.classList.remove("info");
      return;
    }
    el.textContent = msg;
    el.classList.remove("hidden");
    el.classList.toggle("info", type === "info");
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
    setAlert($("#authAlert"), "");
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
    setAlert($("#authAlert"), "");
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
    setAlert($("#authAlert"), "");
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
      setAlert($("#authAlert"), "❌ " + err.message);
      toast("❌ " + err.message);
    }
  }

  $$("dialog").forEach(dlg => {
    dlg.addEventListener("close", syncToastHost);
  });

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
      const msg = "🔒 Registration is mandatory to access the website.";
      setAlert($("#authAlert"), msg);
      toast(msg);
      return;
    }
    document.body.style.overflow = "";
    $("#authDialog").close();
  };

  $("#authDialog").addEventListener("cancel", e => {
    if (!getStoredUser()) {
      e.preventDefault();
      const msg = "🔒 Sign in is required to explore Zatuna.";
      setAlert($("#authAlert"), msg);
      toast(msg);
    }
  });

  $("#authDialog").addEventListener("click", e => {
    if (e.target === $("#authDialog")) {
      if (!getStoredUser()) {
        const msg = "🔒 Please sign in to access the platform.";
        setAlert($("#authAlert"), msg);
        toast(msg);
        return;
      }
      document.body.style.overflow = "";
      $("#authDialog").close();
    }
  });

  // Clear inline alert while typing
  $$("#signinForm input, #signupForm input, #signupForm select").forEach(el => {
    el.addEventListener("input", () => setAlert($("#authAlert"), ""));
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
    setAlert($("#authAlert"), "");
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
      setAlert($("#authAlert"), "❌ " + err.message);
      toast("❌ " + err.message);
    }
  };

  // --- LOCAL SOCIAL LOGIN SIMULATION (Google & GitHub) ---
  const SOCIAL_PROVIDERS = {
    google: {
      label: "Google",
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>',
      presets: [
        { name: "Omar Ahmed", email: "omar.ahmed@gmail.com" },
        { name: "Nour Hassan", email: "nour.hassan@gmail.com" }
      ]
    },
    github: {
      label: "GitHub",
      iconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>',
      presets: [
        { name: "Omar Dev", email: "omar.dev@users.noreply.github.com" },
        { name: "Salma Code", email: "salma.code@users.noreply.github.com" }
      ]
    }
  };

  let activeSocialProvider = "google";

  function getSavedSocialAccounts(provider) {
    try {
      const all = JSON.parse(localStorage.getItem("zatuna-social-accounts") || "{}");
      return Array.isArray(all[provider]) ? all[provider] : [];
    } catch (_) {
      return [];
    }
  }

  function rememberSocialAccount(provider, account) {
    try {
      const all = JSON.parse(localStorage.getItem("zatuna-social-accounts") || "{}");
      const list = Array.isArray(all[provider]) ? all[provider] : [];
      const merged = [account, ...list.filter(a => a.email !== account.email)].slice(0, 5);
      all[provider] = merged;
      localStorage.setItem("zatuna-social-accounts", JSON.stringify(all));
    } catch (_) {}
  }

  function setSocialBusy(busy) {
    $$("#socialAccountsList button, #socialCustomSubmit").forEach(btn => {
      btn.disabled = busy;
    });
  }

  async function performSocialLogin(provider, name, email, role) {
    const socialAlert = $("#socialAuthAlert");
    setAlert(socialAlert, "");
    setSocialBusy(true);
    try {
      const res = await apiFetch("api/auth.php?action=social_login", {
        method: "POST",
        body: JSON.stringify({ provider, name, email, role })
      });
      rememberSocialAccount(provider, { name: res.user.name, email: res.user.email });
      setStoredUser(res.user);
      if ($("#socialAuthDialog").open) $("#socialAuthDialog").close();
      if ($("#authDialog").open) $("#authDialog").close();
      await loadCatalogFromServer();
      const label = (SOCIAL_PROVIDERS[provider] || {}).label || provider;
      toast(
        res.isNew
          ? `Account created via ${label} & saved in MySQL! Welcome, ${res.user.name} (${res.user.role}) 🎉`
          : `Signed in with ${label} as ${res.user.name} (${res.user.role}) 👋`
      );
    } catch (err) {
      setAlert(socialAlert, "❌ " + err.message);
      toast("❌ " + err.message);
    } finally {
      setSocialBusy(false);
    }
  }

  function openSocialAccountPicker(provider) {
    const cfg = SOCIAL_PROVIDERS[provider];
    const dlg = $("#socialAuthDialog");
    if (!cfg || !dlg) return;

    activeSocialProvider = provider;
    setAlert($("#authAlert"), "");
    setAlert($("#socialAuthAlert"), "");
    $("#socialProviderIcon").innerHTML = cfg.iconSvg;
    $("#socialProviderTitle").textContent = `Sign in with ${cfg.label}`;
    $("#socialCustomSubmit").textContent = `Continue with ${cfg.label} →`;
    $("#socialCustomName").value = "";
    $("#socialCustomEmail").value = "";
    $("#socialCustomEmail").placeholder = provider === "google" ? "name@gmail.com" : "username@users.noreply.github.com";

    const seen = new Set();
    const accounts = [...getSavedSocialAccounts(provider), ...cfg.presets].filter(acc => {
      const key = (acc.email || "").toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    $("#socialAccountsList").innerHTML = accounts.map(acc => `
      <button type="button" class="socialAccountItem" data-name="${escape(acc.name)}" data-email="${escape(acc.email)}">
        <span class="socialAccountAvatar">${initials(acc.name)}</span>
        <span class="socialAccountInfo">
          <b>${escape(acc.name)}</b>
          <small>${escape(acc.email)}</small>
        </span>
        <span class="socialAccountArrow">→</span>
      </button>
    `).join("");

    $$("#socialAccountsList .socialAccountItem").forEach(btn => {
      btn.onclick = () => {
        const role = $("#socialRole") ? $("#socialRole").value : "Student";
        performSocialLogin(activeSocialProvider, btn.dataset.name, btn.dataset.email, role);
      };
    });

    if (!dlg.open) dlg.showModal();
  }

  $("#googleLogin").onclick = () => openSocialAccountPicker("google");
  $("#githubLogin").onclick = () => openSocialAccountPicker("github");

  $("#closeSocialDialog").onclick = () => $("#socialAuthDialog").close();
  $("#socialAuthDialog").addEventListener("click", e => {
    if (e.target === $("#socialAuthDialog")) $("#socialAuthDialog").close();
  });

  $$("#socialCustomForm input").forEach(el => {
    el.addEventListener("input", () => setAlert($("#socialAuthAlert"), ""));
  });

  $("#socialCustomForm").onsubmit = e => {
    e.preventDefault();
    const name = $("#socialCustomName").value.trim();
    const email = $("#socialCustomEmail").value.trim().toLowerCase();
    const role = $("#socialRole") ? $("#socialRole").value : "Student";
    performSocialLogin(activeSocialProvider, name, email, role);
  };

  $("#forgotPassword").onclick = e => {
    e.preventDefault();
    const msg = "Password for seeded demo accounts is: 1234";
    setAlert($("#authAlert"), msg, "info");
    toast(msg);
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