/* =========================================
   PayVault Demo - User Dashboard Logic
   ========================================= */

(function initDashboard() {
  const currentUser = getCurrentUser();
  if (!currentUser) {
    window.location.href = "index.html";
    return;
  }

  let activeSection = "dashboard";

  // Sidebar mobile toggle
  const sidebar = document.getElementById("sidebar");
  document.getElementById("menuToggle").addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });

  // Logout
  document.getElementById("logoutBtn").addEventListener("click", () => {
    clearSessionUser();
    window.location.href = "index.html";
  });

  // Navigation
  function switchSection(section) {
    const state = getState();
    const menus = state.settings.menus || {};
    if (menus[section] === false) {
      showToast("এই মেনুটি বর্তমানে অ্যাডমিন কর্তৃক বন্ধ আছে।");
      section = "dashboard";
    }
    activeSection = section;

    document.querySelectorAll(".section-panel").forEach((el) => {
      el.style.display = "none";
    });
    const target = document.getElementById("sec-" + section);
    if (target) target.style.display = "block";

    document.querySelectorAll("#userNav .nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.section === section);
    });

    const titles = {
      dashboard: "Dashboard",
      addMoney: "Add Money",
      gateway: "Payment Gateway",
      history: "Transaction History",
      withdraw: "Withdraw",
      profile: "Profile",
      about: "About"
    };
    document.getElementById("pageTitle").textContent = titles[section] || "Dashboard";
    sidebar.classList.remove("open");
    renderAll();
  }

  document.querySelectorAll("#userNav .nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.section));
  });

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.jump));
  });

  // Render everything from latest localStorage state
  function renderAll() {
    const state = getState();
    const user = state.users.find((u) => u.id === currentUser.id);
    if (!user) {
      clearSessionUser();
      window.location.href = "index.html";
      return;
    }

    const s = state.settings;
    document.getElementById("sideBrandName").textContent = s.brandName || "PayVault";
    document.getElementById("userGreeting").textContent = `${user.name} (${user.id})`;
    document.getElementById("topBalance").textContent = formatBDT(user.balance);
    document.getElementById("maintenanceBanner").style.display = s.maintenanceMode ? "block" : "none";

    // Apply Admin Menu visibility
    const menus = s.menus || {};
    document.querySelectorAll("#userNav .nav-item").forEach((btn) => {
      const key = btn.dataset.section;
      btn.style.display = menus[key] === false ? "none" : "flex";
    });

    // User Txns
    const myTxns = state.transactions
      .filter((t) => t.userId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const totalDeposit = myTxns
      .filter((t) => t.type === "deposit" && t.status === "approved")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const totalWithdraw = myTxns
      .filter((t) => t.type === "withdraw" && t.status === "approved")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const pendingCount = myTxns.filter((t) => t.status === "pending").length;

    document.getElementById("statBalance").textContent = formatBDT(user.balance);
    document.getElementById("statDeposit").textContent = formatBDT(totalDeposit);
    document.getElementById("statWithdraw").textContent = formatBDT(totalWithdraw);
    document.getElementById("statPending").textContent = String(pendingCount);

    document.getElementById("limitText").textContent =
      `${formatBDT(s.minWithdraw)} – ${formatBDT(s.maxWithdraw)}`;
    document.getElementById("feeText").textContent = `${s.withdrawFeePercent}%`;

    // Recent Txns
    const recentBody = document.getElementById("recentTxnBody");
    const recent = myTxns.slice(0, 5);
    recentBody.innerHTML = recent.length
      ? recent
          .map(
            (t) => `
          <tr>
            <td>${t.id}</td>
            <td>${t.type.toUpperCase()}</td>
            <td>${t.method}</td>
            <td>${formatBDT(t.amount)}</td>
            <td>${formatBDT(t.fee || 0)}</td>
            <td><span class="badge badge-${t.status}">${t.status}</span></td>
            <td>${formatDate(t.createdAt)}</td>
          </tr>
        `
          )
          .join("")
      : `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">কোনো ট্রানজ্যাকশন নেই</td></tr>`;

    // Gateway QR & Methods
    document.getElementById("qrTitle").textContent = s.banglaQrTitle || "Bangla QR Merchant";
    const qrImg = document.getElementById("banglaQrImg");
    qrImg.src = s.banglaQrImage || DEFAULT_BANGLA_QR;
    const dlBtn = document.getElementById("downloadQrBtn");
    dlBtn.href = qrImg.src;

    const enabledMethods = (s.paymentMethods || []).filter((m) => m.enabled);
    const methodsList = document.getElementById("gatewayMethodsList");
    methodsList.innerHTML = enabledMethods.length
      ? enabledMethods
          .map(
            (m) => `
          <div class="method-item">
            <div>
              <strong>${m.name}</strong>
              <div style="font-size:0.82rem; color:var(--text-muted);">${m.type || ""}</div>
              <div style="margin-top:4px; font-family:monospace; color:#22d3ee;">${m.number}</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm copy-btn" data-copy="${m.number}">Copy</button>
          </div>
        `
          )
          .join("")
      : `<p style="color:var(--text-muted);">কোনো পেমেন্ট নাম্বার সক্রিয় নেই।</p>`;

    document.querySelectorAll(".copy-btn").forEach((b) => {
      b.addEventListener("click", () => {
        navigator.clipboard?.writeText(b.dataset.copy);
        showToast(`Copied: ${b.dataset.copy}`);
      });
    });

    // Deposit Method Dropdown
    const depSelect = document.getElementById("depositMethod");
    const prevDep = depSelect.value;
    depSelect.innerHTML =
      `<option value="Bangla QR">Bangla QR</option>` +
      enabledMethods.map((m) => `<option value="${m.name}">${m.name}</option>`).join("");
    if (prevDep) depSelect.value = prevDep;

    // Full History with filters
    const filterType = document.getElementById("historyFilterType").value;
    const filterStatus = document.getElementById("historyFilterStatus").value;
    const filteredTxns = myTxns.filter((t) => {
      if (filterType !== "all" && t.type !== filterType) return false;
      if (filterStatus !== "all" && t.status !== filterStatus) return false;
      return true;
    });

    const fullBody = document.getElementById("fullTxnBody");
    fullBody.innerHTML = filteredTxns.length
      ? filteredTxns
          .map(
            (t) => `
          <tr>
            <td>${t.id}</td>
            <td>${t.type.toUpperCase()}</td>
            <td>${t.method}</td>
            <td>${t.account || "-"} <br><small style="color:var(--text-muted);">${t.trxId || ""}</small></td>
            <td>${formatBDT(t.amount)}</td>
            <td>${formatBDT(t.fee || 0)}</td>
            <td>${formatBDT(t.netAmount ?? t.amount)}</td>
            <td><span class="badge badge-${t.status}">${t.status}</span></td>
            <td>${formatDate(t.createdAt)}</td>
          </tr>
        `
          )
          .join("")
      : `<tr><td colspan="9" style="text-align:center; color:var(--text-muted);">ফিল্টার অনুযায়ী কোনো ট্রানজ্যাকশন পাওয়া যায়নি</td></tr>`;

    // Withdraw rules & calculator
    document.getElementById("withdrawRuleText").textContent =
      `Limit: ${formatBDT(s.minWithdraw)} – ${formatBDT(s.maxWithdraw)} | Charge: ${s.withdrawFeePercent}%`;
    document.getElementById("calcFeeLabel").textContent = `${s.withdrawFeePercent}%`;
    updateWithdrawCalc();

    // Profile fill (only if not actively typing)
    if (document.activeElement.tagName !== "INPUT") {
      document.getElementById("profId").value = user.id;
      document.getElementById("profName").value = user.name;
      document.getElementById("profPhone").value = user.phone;
      document.getElementById("profEmail").value = user.email;
    }

    // About
    document.getElementById("aboutTextContent").textContent = s.aboutText || "";
  }

  // Add Money Submit
  document.getElementById("addMoneyForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    if (state.settings.maintenanceMode) {
      showToast("Maintenance mode চলছে, এখন রিকোয়েস্ট পাঠানো যাবে না।");
      return;
    }

    const method = document.getElementById("depositMethod").value;
    const amount = Number(document.getElementById("depositAmount").value);
    const sender = document.getElementById("depositSender").value.trim();
    const trxId = document.getElementById("depositTrxId").value.trim();

    if (!amount || amount <= 0) {
      showToast("সঠিক অ্যামাউন্ট লিখুন।");
      return;
    }

    state.transactions.push({
      id: "TXN-" + Math.floor(10000 + Math.random() * 90000),
      userId: currentUser.id,
      type: "deposit",
      method,
      account: sender,
      trxId,
      amount,
      fee: 0,
      netAmount: amount,
      status: "pending",
      note: "Deposit request",
      createdAt: new Date().toISOString()
    });

    saveState(state);
    e.target.reset();
    showToast("Add Money রিকোয়েস্ট পাঠানো হয়েছে (Pending)!");
    renderAll();
  });

  // Withdraw Live Calculator
  function updateWithdrawCalc() {
    const state = getState();
    const s = state.settings;
    const amount = Number(document.getElementById("withdrawAmount").value || 0);
    const feePercent = Number(s.withdrawFeePercent || 0);
    const fee = (amount * feePercent) / 100;
    const net = Math.max(0, amount - fee);

    document.getElementById("calcGross").textContent = formatBDT(amount);
    document.getElementById("calcFee").textContent = formatBDT(fee);
    document.getElementById("calcNet").textContent = formatBDT(net);

    const errEl = document.getElementById("withdrawError");
    if (amount > 0 && amount < s.minWithdraw) {
      errEl.textContent = `মিনিমাম উইথড্র ${formatBDT(s.minWithdraw)}`;
    } else if (amount > s.maxWithdraw) {
      errEl.textContent = `ম্যাক্সিমাম উইথড্র ${formatBDT(s.maxWithdraw)}`;
    } else {
      errEl.textContent = "";
    }
  }

  document.getElementById("withdrawAmount").addEventListener("input", updateWithdrawCalc);

  // Withdraw Submit
  document.getElementById("withdrawForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    const s = state.settings;

    if (s.maintenanceMode) {
      showToast("Maintenance mode চলছে।");
      return;
    }

    const user = state.users.find((u) => u.id === currentUser.id);
    const method = document.getElementById("withdrawMethod").value;
    const account = document.getElementById("withdrawAccount").value.trim();
    const amount = Number(document.getElementById("withdrawAmount").value);

    if (amount < s.minWithdraw || amount > s.maxWithdraw) {
      showToast(`লিমিট ${formatBDT(s.minWithdraw)} থেকে ${formatBDT(s.maxWithdraw)} এর মধ্যে হতে হবে।`);
      return;
    }
    if (amount > user.balance) {
      showToast("আপনার ব্যালেন্স পর্যাপ্ত নয়!");
      return;
    }

    const fee = Number(((amount * Number(s.withdrawFeePercent || 0)) / 100).toFixed(2));
    const netAmount = Number((amount - fee).toFixed(2));

    // Hold balance on pending withdraw so double-spend doesn't happen
    user.balance = Number((user.balance - amount).toFixed(2));

    state.transactions.push({
      id: "TXN-" + Math.floor(10000 + Math.random() * 90000),
      userId: user.id,
      type: "withdraw",
      method,
      account,
      trxId: "WDR-" + Date.now().toString().slice(-6),
      amount,
      fee,
      netAmount,
      status: "pending",
      note: `${s.withdrawFeePercent}% fee deducted`,
      createdAt: new Date().toISOString()
    });

    saveState(state);
    e.target.reset();
    updateWithdrawCalc();
    showToast("Withdraw রিকোয়েস্ট জমা হয়েছে (Pending)!");
    renderAll();
  });

  // Profile Save
  document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    const user = state.users.find((u) => u.id === currentUser.id);
    if (!user) return;

    user.name = document.getElementById("profName").value.trim();
    user.phone = document.getElementById("profPhone").value.trim();
    user.email = document.getElementById("profEmail").value.trim().toLowerCase();

    saveState(state);
    showToast("Profile আপডেট হয়েছে!");
    renderAll();
  });

  // History filters
  document.getElementById("historyFilterType").addEventListener("change", renderAll);
  document.getElementById("historyFilterStatus").addEventListener("change", renderAll);

  // Sync across tabs
  window.addEventListener("storage", (e) => {
    if (e.key === DB_KEYS.STATE) renderAll();
  });

  renderAll();
})();
