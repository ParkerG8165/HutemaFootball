(() => {
  const USERS_KEY = "hutema_users_v1";
  const SESSION_KEY = "hutema_current_user_v1";

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getCurrentUserEmail() {
    return localStorage.getItem(SESSION_KEY);
  }

  function getCurrentUser() {
    const email = getCurrentUserEmail();
    if (!email) return null;
    const users = getUsers();
    return users[email] || null;
  }

  function saveBootDesign(design) {
    const email = getCurrentUserEmail();
    if (!email) return { ok: false, reason: "not_logged_in" };

    const users = getUsers();
    if (!users[email]) return { ok: false, reason: "not_logged_in" };

    users[email].designs = users[email].designs || [];
    users[email].designs.unshift({
      id: Date.now().toString(),
      savedAt: new Date().toLocaleDateString(),
      ...design
    });

    saveUsers(users);
    return { ok: true };
  }

  window.HutemaAuth = {
    getCurrentUser,
    saveBootDesign
  };

  // 1. Sync top-right Account Dropdown (index.html)
  function syncAccountDropdown() {
    const dropdown = document.getElementById("account-dropdown");
    const toggle = document.getElementById("account-toggle");
    const user = getCurrentUser();

    if (!dropdown || !user) return;

    const count = (user.designs || []).length;
    if (toggle) {
      toggle.setAttribute("title", `Signed in as ${user.name}`);
    }

    dropdown.innerHTML = `
      <section class="account-welcome">
        <h2 id="account-heading">SIGNED IN AS ${user.name.toUpperCase()}</h2>
        <p>
          You are logged in (${user.email}) with <strong>${count}</strong> saved boot design${count === 1 ? "" : "s"}.
        </p>
        <a class="account-action account-action-primary" href="account.html">
          MY ACCOUNT &amp; SAVED DESIGNS
        </a>
      </section>

      <hr class="account-divider">

      <section class="account-register">
        <h3>DONE FOR NOW?</h3>
        <p>Sign out of your Hutema locker on this browser.</p>
        <button
          type="button"
          id="dropdown-logout-btn"
          class="account-action account-action-secondary"
          style="cursor: pointer;"
        >
          SIGN OUT
        </button>
      </section>
    `;

    const dropLogout = document.getElementById("dropdown-logout-btn");
    if (dropLogout) {
      dropLogout.addEventListener("click", () => {
        localStorage.removeItem(SESSION_KEY);
        window.location.reload();
      });
    }
  }

  syncAccountDropdown();

  // 2. Wire up "Confirm & Save Design" button on customizer.html / soleplate.html
  const saveBtn = document.getElementById("save-boot-btn");
  const statusEl = document.getElementById("save-boot-status");
  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      const build = {
        upperTexture: document.getElementById("summary-upper-texture")?.textContent.trim() || "Leather",
        upperBlock: document.getElementById("summary-upper-block")?.textContent.trim() || "High Sock Laces",
        upperColor: document.getElementById("summary-upper-color")?.textContent.trim() || "Black",
        soleChoice: document.getElementById("summary-sole-choice")?.textContent.trim() || "Firm Ground",
        soleBlock: document.getElementById("summary-sole-block")?.textContent.trim() || "Accuracy/Control",
        soleColor: document.getElementById("summary-sole-color")?.textContent.trim() || "White"
      };

      const res = saveBootDesign(build);
      if (!res.ok) {
        window.location.href = "account.html?mode=login";
        return;
      }

      if (statusEl) {
        statusEl.innerHTML =
          'Design saved! <a href="account.html" style="text-decoration: underline;">View in Your Account →</a>';
      }
    });
  }

  // 3. Account page logic (only runs on account.html)
  const formsView = document.getElementById("auth-forms-view");
  const dashboardView = document.getElementById("account-dashboard-view");
  if (!formsView || !dashboardView) return;

  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const authTitle = document.getElementById("auth-page-title");
  const authSubtitle = document.getElementById("auth-page-subtitle");
  const authMessage = document.getElementById("auth-message");

  function showMessage(text, isError = true) {
    authMessage.textContent = text;
    authMessage.style.background = isError ? "#fde8e8" : "#e3f6fc";
    authMessage.style.color = isError ? "#9b1c1c" : "#004e64";
    authMessage.hidden = false;
  }

  function switchMode(mode) {
    authMessage.hidden = true;
    if (mode === "signup") {
      loginForm.hidden = true;
      signupForm.hidden = false;
      document.title = "Create Account | Hutema";
      authTitle.textContent = "Create Account";
      authSubtitle.textContent = "Create a Hutema locker to save and revisit your custom boot builds.";
    } else {
      signupForm.hidden = true;
      loginForm.hidden = false;
      document.title = "Log In | Hutema";
      authTitle.textContent = "Log In";
      authSubtitle.textContent = "Sign in to access your saved custom boot designs.";
    }
  }

  function renderDashboard(user) {
    formsView.hidden = true;
    dashboardView.hidden = false;
    document.title = "My Locker | Hutema";
    document.getElementById("dashboard-welcome").textContent = `Welcome, ${user.name}`;
    document.getElementById("dashboard-email").textContent = user.email;

    const grid = document.getElementById("saved-designs-grid");
    const designs = user.designs || [];

    if (designs.length === 0) {
      grid.innerHTML = `
        <article class="info-card" style="grid-column: 1 / -1; text-align: center;">
          <h2>No Saved Boots Yet</h2>
          <p class="card-body">Head to the Customizer to build your boot and click "Confirm & Save Design."</p>
          <a class="card-link" href="customizer.html">Open Customizer →</a>
        </article>
      `;
      return;
    }

    grid.innerHTML = designs
      .map(
        (d) => `
      <article class="info-card">
        <span class="card-tag">Saved ${d.savedAt}</span>
        <h2>${d.upperTexture} / ${d.soleChoice}</h2>
        <p class="card-body">
          <strong>Upper:</strong> ${d.upperTexture} (${d.upperBlock}) in ${d.upperColor}<br>
          <strong>Soleplate:</strong> ${d.soleChoice} (${d.soleBlock}) in ${d.soleColor}
        </p>
        <div style="margin-top: auto; display: flex; gap: 12px; align-items: center;">
          <a class="card-link" href="customizer.html" data-load-id="${d.id}">Open in Builder →</a>
          <button type="button" class="delete-design-btn" data-delete-id="${d.id}">Delete</button>
        </div>
      </article>
    `
      )
      .join("");

    grid.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-id");
        const users = getUsers();
        users[user.email].designs = (users[user.email].designs || []).filter((item) => item.id !== id);
        saveUsers(users);
        renderDashboard(users[user.email]);
      });
    });

    grid.querySelectorAll("[data-load-id]").forEach((link) => {
      link.addEventListener("click", () => {
        const id = link.getAttribute("data-load-id");
        const found = designs.find((item) => item.id === id);
        if (found) {
          localStorage.setItem("hutema_loaded_design", JSON.stringify(found));
        }
      });
    });
  }

  const currentUser = getCurrentUser();
  if (currentUser) {
    renderDashboard(currentUser);
  } else {
    const params = new URLSearchParams(window.location.search);
    switchMode(params.get("mode") === "signup" ? "signup" : "login");
  }

  document.getElementById("switch-to-signup")?.addEventListener("click", (e) => {
    e.preventDefault();
    switchMode("signup");
  });

  document.getElementById("switch-to-login")?.addEventListener("click", (e) => {
    e.preventDefault();
    switchMode("login");
  });

  signupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim().toLowerCase();
    const password = document.getElementById("signup-password").value;

    const users = getUsers();
    if (users[email]) {
      showMessage("An account with that email already exists. Please log in.");
      return;
    }

    users[email] = { name, email, password, designs: [] };
    saveUsers(users);
    localStorage.setItem(SESSION_KEY, email);
    renderDashboard(users[email]);
  });

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;

    const users = getUsers();
    const user = users[email];
    if (!user || user.password !== password) {
      showMessage("Invalid email or password.");
      return;
    }

    localStorage.setItem(SESSION_KEY, email);
    renderDashboard(user);
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    localStorage.removeItem(SESSION_KEY);
    dashboardView.hidden = true;
    formsView.hidden = false;
    switchMode("login");
  });
})();