(() => {
  const USERS_KEY = "hutema_users_v1";
  const SESSION_KEY = "hutema_current_user_v1";
  const CART_KEY = "hutema_cart_v1";
  const BOOT_PRICE = 240;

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

  // Cart helpers
  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || [];
    } catch {
      return [];
    }
  }

  function saveCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadges();
  }

  function addItemToCart(item) {
    const cart = getCart();
    cart.unshift({
      cartId: Date.now().toString() + Math.random().toString(16).slice(2, 6),
      size: item.size || "US 10",
      qty: 1,
      price: BOOT_PRICE,
      ...item
    });
    saveCart(cart);
  }

  function updateCartBadges() {
    const totalQty = getCart().reduce((sum, item) => sum + (item.qty || 1), 0);
    document.querySelectorAll(".nav-cart").forEach((link) => {
      link.style.position = "relative";
      let badge = link.querySelector(".cart-count-badge");
      if (totalQty > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "cart-count-badge";
          link.appendChild(badge);
        }
        badge.textContent = totalQty;
      } else if (badge) {
        badge.remove();
      }
    });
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
    saveBootDesign,
    addItemToCart
  };

  updateCartBadges();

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

  // 2. Wire up "Add to Cart" and "Confirm & Save Design" on customizer.html / soleplate.html
  function readCurrentBuild() {
    return {
      upperTexture: document.getElementById("summary-upper-texture")?.textContent.trim() || "Leather",
      upperBlock: document.getElementById("summary-upper-block")?.textContent.trim() || "High Sock Laces",
      upperColor: document.getElementById("summary-upper-color")?.textContent.trim() || "Black",
      soleChoice: document.getElementById("summary-sole-choice")?.textContent.trim() || "Firm Ground",
      soleBlock: document.getElementById("summary-sole-block")?.textContent.trim() || "Accuracy/Control",
      soleColor: document.getElementById("summary-sole-color")?.textContent.trim() || "White"
    };
  }

  const addCartBtn = document.getElementById("add-to-cart-btn");
  const saveBtn = document.getElementById("save-boot-btn");
  const statusEl = document.getElementById("save-boot-status");

  if (addCartBtn) {
    addCartBtn.addEventListener("click", () => {
      addItemToCart(readCurrentBuild());
      if (statusEl) {
        statusEl.innerHTML =
          'Added to cart! <a href="cart.html" style="text-decoration: underline;">View Cart →</a>';
      }
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      const res = saveBootDesign(readCurrentBuild());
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

  // 2b. Wire up Main Line "Add to Cart" buttons (main-line.html)
  document.querySelectorAll("[data-mainline-boot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      addItemToCart({
        upperTexture: btn.dataset.upperTexture || "Synthetic",
        upperBlock: btn.dataset.upperBlock || "Main Line Edition",
        upperColor: btn.dataset.upperColor || "Black",
        soleChoice: btn.dataset.soleChoice || "Firm Ground",
        soleBlock: btn.dataset.soleBlock || "Pro Plate",
        soleColor: btn.dataset.soleColor || "White"
      });

      const cardStatus = btn.parentElement?.querySelector(".save-status-msg");
      if (cardStatus) {
        cardStatus.innerHTML =
          'Added to cart! <a href="cart.html" style="text-decoration: underline;">View Cart →</a>';
      }
    });
  });

  // 3. Cart Page Logic (only runs on cart.html)
  const cartListEl = document.getElementById("cart-items-list");
  if (cartListEl) {
    const subtotalEl = document.getElementById("cart-subtotal");
    const totalEl = document.getElementById("cart-total");
    const checkoutBtn = document.getElementById("checkout-btn");
    const checkoutStatus = document.getElementById("checkout-status");

    function renderCartPage() {
      const items = getCart();
      const subtotal = items.reduce((sum, item) => sum + item.price * (item.qty || 1), 0);

      if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
      if (totalEl) totalEl.textContent = `$${subtotal.toFixed(2)}`;

      if (items.length === 0) {
        cartListEl.innerHTML = `
          <article class="info-card cart-empty-card">
            <h2>Your Cart is Empty</h2>
            <p class="card-body">Design a bespoke boot in the customizer, browse the Main Line, or add a build from your saved locker.</p>
            <div class="cart-empty-actions">
              <a class="start-button info-cta" href="customizer.html">Start Customizing</a>
              <a class="start-button info-cta" href="main-line.html">Main Line</a>
              <a class="start-button info-cta" href="account.html">Saved Boots</a>
            </div>
          </article>
        `;
        if (checkoutBtn) checkoutBtn.disabled = true;
        return;
      }

      if (checkoutBtn) checkoutBtn.disabled = false;

      const sizes = ["US 7", "US 8", "US 8.5", "US 9", "US 9.5", "US 10", "US 10.5", "US 11", "US 12"];

      cartListEl.innerHTML = items
        .map(
          (item) => `
        <article class="info-card cart-item-card">
          <div class="cart-item-top">
            <div>
              <span class="card-tag">Custom Hutema Build</span>
              <h2>${item.upperTexture} / ${item.soleChoice}</h2>
            </div>
            <strong class="cart-item-price">$${(item.price * item.qty).toFixed(2)}</strong>
          </div>

          <p class="card-body" style="margin-bottom: 14px;">
            <strong>Upper:</strong> ${item.upperTexture} (${item.upperBlock}) in ${item.upperColor}<br>
            <strong>Soleplate:</strong> ${item.soleChoice} (${item.soleBlock}) in ${item.soleColor}
          </p>

          <div class="cart-item-controls">
            <label class="cart-size-label">
              Size:
              <select class="cart-size-select" data-size-id="${item.cartId}">
                ${sizes
                  .map(
                    (s) => `<option value="${s}" ${item.size === s ? "selected" : ""}>${s}</option>`
                  )
                  .join("")}
              </select>
            </label>

            <div class="cart-qty-box">
              <button type="button" class="cart-qty-btn" data-dec-id="${item.cartId}" aria-label="Decrease quantity">−</button>
              <span>${item.qty}</span>
              <button type="button" class="cart-qty-btn" data-inc-id="${item.cartId}" aria-label="Increase quantity">+</button>
            </div>

            <button type="button" class="delete-design-btn" data-remove-id="${item.cartId}">Remove</button>
          </div>
        </article>
      `
        )
        .join("");

      cartListEl.querySelectorAll("[data-size-id]").forEach((sel) => {
        sel.addEventListener("change", () => {
          const updated = getCart().map((it) =>
            it.cartId === sel.dataset.sizeId ? { ...it, size: sel.value } : it
          );
          saveCart(updated);
        });
      });

      cartListEl.querySelectorAll("[data-inc-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const updated = getCart().map((it) =>
            it.cartId === btn.dataset.incId ? { ...it, qty: (it.qty || 1) + 1 } : it
          );
          saveCart(updated);
          renderCartPage();
        });
      });

      cartListEl.querySelectorAll("[data-dec-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const updated = getCart()
            .map((it) =>
              it.cartId === btn.dataset.decId ? { ...it, qty: (it.qty || 1) - 1 } : it
            )
            .filter((it) => it.qty > 0);
          saveCart(updated);
          renderCartPage();
        });
      });

      cartListEl.querySelectorAll("[data-remove-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const updated = getCart().filter((it) => it.cartId !== btn.dataset.removeId);
          saveCart(updated);
          renderCartPage();
        });
      });
    }

    if (checkoutBtn) {
      checkoutBtn.addEventListener("click", () => {
        const items = getCart();
        if (items.length === 0) return;
        saveCart([]);
        renderCartPage();
        if (checkoutStatus) {
          checkoutStatus.textContent = "Your order has been placed, but no real boots are in production yet!";
        }
      });
    }

    renderCartPage();
  }

  // 4. Account page logic (only runs on account.html)
  const formsView = document.getElementById("auth-forms-view");
  const dashboardView = document.getElementById("account-dashboard-view");
  if (!formsView || !dashboardView) return;

  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const loginPasswordInput = document.getElementById("login-password");
  const signupPasswordInput = document.getElementById("signup-password");
  const authTitle = document.getElementById("auth-page-title");
  const authSubtitle = document.getElementById("auth-page-subtitle");
  const authMessage = document.getElementById("auth-message");

  function checkPasswordConstraints(password) {
    const hasMinLength = password.length >= 7;
    const hasCapital = /[A-Z]/.test(password);
    const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

    return {
      hasMinLength,
      hasCapital,
      hasSpecialChar,
      valid: hasMinLength && hasCapital && hasSpecialChar
    };
  }

  function updatePasswordChecklist(password, prefix = "") {
    const { hasMinLength, hasCapital, hasSpecialChar } = checkPasswordConstraints(password);
    document.getElementById(`${prefix}rule-length`)?.classList.toggle("valid", hasMinLength);
    document.getElementById(`${prefix}rule-capital`)?.classList.toggle("valid", hasCapital);
    document.getElementById(`${prefix}rule-special`)?.classList.toggle("valid", hasSpecialChar);
  }

  loginPasswordInput?.addEventListener("input", () => {
    updatePasswordChecklist(loginPasswordInput.value, "login-");
  });

  signupPasswordInput?.addEventListener("input", () => {
    updatePasswordChecklist(signupPasswordInput.value, "");
  });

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
      updatePasswordChecklist(signupPasswordInput?.value || "", "");
    } else {
      signupForm.hidden = true;
      loginForm.hidden = false;
      document.title = "Log In | Hutema";
      authTitle.textContent = "Log In";
      authSubtitle.textContent = "Sign in to access your saved custom boot designs.";
      updatePasswordChecklist(loginPasswordInput?.value || "", "login-");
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
        <div style="margin-top: auto; display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          <a class="card-link" href="customizer.html" data-load-id="${d.id}">Open in Builder →</a>
          <button type="button" class="mini-load-btn" data-cart-id="${d.id}">+ Cart</button>
          <button type="button" class="delete-design-btn" data-delete-id="${d.id}">Delete</button>
        </div>
      </article>
    `
      )
      .join("");

    grid.querySelectorAll("[data-cart-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = designs.find((item) => item.id === btn.dataset.cartId);
        if (found) {
          addItemToCart(found);
          btn.textContent = "Added!";
          setTimeout(() => {
            btn.textContent = "+ Cart";
          }, 1500);
        }
      });
    });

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
    const password = signupPasswordInput.value;

    const check = checkPasswordConstraints(password);
    if (!check.valid) {
      updatePasswordChecklist(password, "");
      showMessage(
        "Password must be at least 7 characters long and include at least 1 capital letter and 1 special character."
      );
      return;
    }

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
    const password = loginPasswordInput.value;

    const check = checkPasswordConstraints(password);
    if (!check.valid) {
      updatePasswordChecklist(password, "login-");
      showMessage(
        "Password must be at least 7 characters long and include at least 1 capital letter and 1 special character."
      );
      return;
    }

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