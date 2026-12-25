/* =========================================
   PayVault Demo - Admin Panel Logic
   ========================================= */

(function initAdmin() {
  const gate = document.getElementById("adminGate");
  const shell = document.getElementById("adminShell");
  let draftQrDataUrl = null;
  let hydratedInputs = false;

  function checkAuth() {
    if (isAdminLoggedIn()) {
      gate.style.display = "none";
      shell.style.display = "flex";
      renderAdmin();
    } else {
      gate.style.display = "grid";
      shell.style.display = "none";
    }
  }

  document.getElementById("adminLoginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const pin = document.getElementById("adminPinInput").value.trim();
    const state = getState();
    if (pin === String(state.settings.adminPin || "1234")) {
      setAdminLoggedIn(true);
      showToast("Admin Panel unlocked!");
      checkAuth();
    } else {
      showToast("ভুল Admin PIN!");
    }
  });

  document.getElementById("adminLockBtn").addEventListener("click", () => {
    setAdminLoggedIn(false);
    checkAuth();
  });

  document.getElementById("adminMenuToggle").addEventListener("click", () => {
    document.getElementById("adminSidebar").classList.toggle("open");
  });

  // Tab navigation
  document.querySelectorAll("#adminNav .nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll("#adminNav .nav-item").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === tab);
      });
      document.querySelectorAll(".admin-panel").forEach((panel) => {
        panel.style.display = "none";
      });
      document.getElementById("tab-" + tab).style.display = "block";
      document.getElementById("adminTitle").textContent = btn.textContent.trim();
      document.getElementById("adminSidebar").classList.remove("open");
    });
  });

  function renderAdmin() {
    const state = getState();
    const s = state.settings;

    // Overview stats
    const pendingDep = state.transactions.filter((t) => t.type === "deposit" && t.status === "pending");
    const pendingWdr = state.transactions.filter((t) => t.type === "withdraw" && t.status === "pending");
    const collectedFees = state.transactions
      .filter((t) => t.type === "withdraw" && t.status !== "rejected")
      .reduce((sum, t) => sum + Number(t.fee || 0), 0);

    document.getElementById("admUsers").textContent = String(state.users.length);
    document.getElementById("admPendingDep").textContent = String(pendingDep.length);
    document.getElementById("admPendingWdr").textContent = String(pendingWdr.length);
    document.getElementById("admFees").textContent = formatBDT(collectedFees);

    // Deposit table
    const depTxns = state.transactions
      .filter((t) => t.type === "deposit")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    document.getElementById("admDepositBody").innerHTML = depTxns.length
      ? depTxns
          .map((t) => {
            const u = state.users.find((x) => x.id === t.userId);
            return `
              <tr>
                <td>${t.id}</td>
                <td>${u ? u.name : t.userId}</td>
                <td>${t.method}</td>
                <td><code>${t.trxId || "-"}</code></td>
                <td>${formatBDT(t.amount)}</td>
                <td><span class="badge badge-${t.status}">${t.status}</span></td>
                <td>
                  ${
                    t.status === "pending"
                      ? `<button class="btn btn-success btn-sm" onclick="window.__pvTxnAction('${t.id}','approve')">Approve</button>
                         <button class="btn btn-danger btn-sm" onclick="window.__pvTxnAction('${t.id}','reject')">Reject</button>`
                      : "-"
                  }
                </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">কোনো Deposit রিকোয়েস্ট নেই</td></tr>`;

    // Withdraw table
    const wdrTxns = state.transactions
      .filter((t) => t.type === "withdraw")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    document.getElementById("admWithdrawBody").innerHTML = wdrTxns.length
      ? wdrTxns
          .map((t) => {
            const u = state.users.find((x) => x.id === t.userId);
            return `
              <tr>
                <td>${t.id}</td>
                <td>${u ? u.name : t.userId}</td>
                <td>${t.method}<br><small style="color:var(--text-muted);">${t.account || ""}</small></td>
                <td>${formatBDT(t.amount)}</td>
                <td>${formatBDT(t.fee || 0)}</td>
                <td>${formatBDT(t.netAmount ?? t.amount)}</td>
                <td><span class="badge badge-${t.status}">${t.status}</span></td>
                <td>
                  ${
                    t.status === "pending"
                      ? `<button class="btn btn-success btn-sm" onclick="window.__pvTxnAction('${t.id}','approve')">Approve</button>
                         <button class="btn btn-danger btn-sm" onclick="window.__pvTxnAction('${t.id}','reject')">Reject</button>`
                      : "-"
                  }
                </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="8" style="text-align:center; color:var(--text-muted);">কোনো Withdraw রিকোয়েস্ট নেই</td></tr>`;

    // QR & Methods
    if (!hydratedInputs) {
      document.getElementById("qrTitleInput").value = s.banglaQrTitle || "Bangla QR Merchant";
      document.getElementById("brandNameInput").value = s.brandName || "PayVault";
      document.getElementById("minWithdrawInput").value = s.minWithdraw;
      document.getElementById("maxWithdrawInput").value = s.maxWithdraw;
      document.getElementById("feePercentInput").value = s.withdrawFeePercent;
      document.getElementById("adminPinInputSetting").value = s.adminPin || "1234";
      document.getElementById("maintenanceToggle").checked = Boolean(s.maintenanceMode);
      document.getElementById("aboutEditor").value = s.aboutText || "";
      hydratedInputs = true;
    }

    document.getElementById("admQrPreview").src = draftQrDataUrl || s.banglaQrImage || DEFAULT_BANGLA_QR;

    const methods = s.paymentMethods || [];
    document.getElementById("admMethodsList").innerHTML = methods.length
      ? methods
          .map(
            (m) => `
          <div class="method-item">
            <div>
              <strong>${m.name}</strong>
              <div style="font-family:monospace; color:#22d3ee;">${m.number}</div>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-ghost btn-sm" onclick="window.__pvToggleMethod('${m.id}')">
                ${m.enabled ? "Disable" : "Enable"}
              </button>
              <button class="btn btn-danger btn-sm" onclick="window.__pvDeleteMethod('${m.id}')">Delete</button>
            </div>
          </div>
        `
          )
          .join("")
      : `<p style="color:var(--text-muted);">কোনো মেথড যোগ করা নেই।</p>`;

    // Users table
    document.getElementById("admUsersBody").innerHTML = state.users
      .map(
        (u) => `
        <tr>
          <td>${u.id}</td>
          <td>${u.name}</td>
          <td>${u.phone}<br><small style="color:var(--text-muted);">${u.email}</small></td>
          <td><strong>${formatBDT(u.balance)}</strong></td>
          <td><span class="badge badge-${u.status}">${u.status}</span></td>
          <td style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-success btn-sm" onclick="window.__pvAdjustBalance('${u.id}', 500)">+৳500</button>
            <button class="btn btn-ghost btn-sm" onclick="window.__pvToggleUserStatus('${u.id}')">
              ${u.status === "active" ? "Block" : "Unblock"}
            </button>
          </td>
        </tr>
      `
      )
      .join("");

    // Menu toggles
    const menus = s.menus || {};
    const menuLabels = [
      ["dashboard", "Dashboard"],
      ["addMoney", "Add Money"],
      ["gateway", "Payment Gateway (QR & Numbers)"],
      ["history", "Transaction History"],
      ["withdraw", "Withdraw"],
      ["profile", "Profile"],
      ["about", "About"]
    ];
    document.getElementById("menuTogglesContainer").innerHTML = menuLabels
      .map(
        ([key, label]) => `
        <div class="switch-row">
          <span>${label}</span>
          <input type="checkbox" class="adm-menu-check" data-menu="${key}" ${menus[key] !== false ? "checked" : ""} />
        </div>
      `
      )
      .join("");
  }

  // Global actions for table buttons
  window.__pvTxnAction = function (txnId, action) {
    const state = getState();
    const txn = state.transactions.find((t) => t.id === txnId);
    if (!txn || txn.status !== "pending") return;

    const user = state.users.find((u) => u.id === txn.userId);
    if (action === "approve") {
      txn.status = "approved";
      if (txn.type === "deposit" && user) {
        user.balance = Number((Number(user.balance) + Number(txn.amount)).toFixed(2));
      }
      showToast(`${txn.id} Approved!`);
    } else if (action === "reject") {
      txn.status = "rejected";
      if (txn.type === "withdraw" && user) {
        // Refund held withdraw amount back to user balance
        user.balance = Number((Number(user.balance) + Number(txn.amount)).toFixed(2));
      }
      showToast(`${txn.id} Rejected!`);
    }
    saveState(state);
    renderAdmin();
  };

  window.__pvToggleMethod = function (id) {
    const state = getState();
    const m = state.settings.paymentMethods.find((x) => x.id === id);
    if (m) m.enabled = !m.enabled;
    saveState(state);
    renderAdmin();
  };

  window.__pvDeleteMethod = function (id) {
    const state = getState();
    state.settings.paymentMethods = state.settings.paymentMethods.filter((x) => x.id !== id);
    saveState(state);
    renderAdmin();
  };

  window.__pvAdjustBalance = function (userId, delta) {
    const state = getState();
    const u = state.users.find((x) => x.id === userId);
    if (!u) return;
    u.balance = Math.max(0, Number((Number(u.balance) + delta).toFixed(2)));
    saveState(state);
    showToast(`${u.name} ব্যালেন্স আপডেট হয়েছে!`);
    renderAdmin();
  };

  window.__pvToggleUserStatus = function (userId) {
    const state = getState();
    const u = state.users.find((x) => x.id === userId);
    if (!u) return;
    u.status = u.status === "active" ? "blocked" : "active";
    saveState(state);
    renderAdmin();
  };

  // QR File Upload
  document.getElementById("qrFileInput").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      draftQrDataUrl = reader.result;
      document.getElementById("admQrPreview").src = draftQrDataUrl;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("saveQrBtn").addEventListener("click", () => {
    const state = getState();
    state.settings.banglaQrTitle = document.getElementById("qrTitleInput").value.trim() || "Bangla QR Merchant";
    if (draftQrDataUrl) {
      state.settings.banglaQrImage = draftQrDataUrl;
    }
    saveState(state);
    showToast("Bangla QR সেভ হয়েছে!");
    renderAdmin();
  });

  // Add Payment Method
  document.getElementById("addMethodForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("methodName").value.trim();
    const number = document.getElementById("methodNumber").value.trim();
    const state = getState();
    state.settings.paymentMethods.push({
      id: "m-" + Date.now(),
      name,
      number,
      type: "Configured by Admin",
      enabled: true
    });
    saveState(state);
    e.target.reset();
    showToast("নতুন পেমেন্ট নাম্বার যোগ হয়েছে!");
    renderAdmin();
  });

  // Save Rules
  document.getElementById("rulesForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    const minW = Number(document.getElementById("minWithdrawInput").value);
    const maxW = Number(document.getElementById("maxWithdrawInput").value);
    if (minW >= maxW) {
      showToast("Min Withdraw অবশ্যই Max Withdraw-এর কম হতে হবে।");
      return;
    }
    state.settings.brandName = document.getElementById("brandNameInput").value.trim() || "PayVault";
    state.settings.minWithdraw = minW;
    state.settings.maxWithdraw = maxW;
    state.settings.withdrawFeePercent = Number(document.getElementById("feePercentInput").value);
    state.settings.adminPin = document.getElementById("adminPinInputSetting").value.trim() || "1234";
    state.settings.maintenanceMode = document.getElementById("maintenanceToggle").checked;
    saveState(state);
    showToast("System rules সেভ হয়েছে!");
    renderAdmin();
  });

  // Save Menu & About
  document.getElementById("saveMenuAboutBtn").addEventListener("click", () => {
    const state = getState();
    document.querySelectorAll(".adm-menu-check").forEach((chk) => {
      state.settings.menus[chk.dataset.menu] = chk.checked;
    });
    state.settings.aboutText = document.getElementById("aboutEditor").value;
    saveState(state);
    showToast("Menu ও About আপডেট হয়েছে!");
    renderAdmin();
  });

  // Reset Demo Data
  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    if (!confirm("সব ডেমো ডেটা রিসেট করতে চান?")) return;
    resetStateToDefault();
    draftQrDataUrl = null;
    hydratedInputs = false;
    showToast("Demo data reset সম্পন্ন!");
    renderAdmin();
  });

  window.addEventListener("storage", (e) => {
    if (e.key === DB_KEYS.STATE && isAdminLoggedIn()) renderAdmin();
  });

  checkAuth();
})();
