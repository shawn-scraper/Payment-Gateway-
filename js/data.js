/* =========================================
   PayVault Demo - Local Storage Database
   ========================================= */

const DB_KEYS = {
  STATE: "payvault_state_v1",
  SESSION: "payvault_session_v1",
  ADMIN_SESSION: "payvault_admin_session_v1"
};

// Default Bangla QR (SVG data URI placeholder - replaceable from Admin Panel)
const DEFAULT_BANGLA_QR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
      <rect width="240" height="240" rx="18" fill="#ffffff"/>
      <rect x="18" y="18" width="56" height="56" rx="8" fill="#0f172a"/>
      <rect x="28" y="28" width="36" height="36" rx="4" fill="#ffffff"/>
      <rect x="36" y="36" width="20" height="20" rx="2" fill="#0f172a"/>
      <rect x="166" y="18" width="56" height="56" rx="8" fill="#0f172a"/>
      <rect x="176" y="28" width="36" height="36" rx="4" fill="#ffffff"/>
      <rect x="184" y="36" width="20" height="20" rx="2" fill="#0f172a"/>
      <rect x="18" y="166" width="56" height="56" rx="8" fill="#0f172a"/>
      <rect x="28" y="176" width="36" height="36" rx="4" fill="#ffffff"/>
      <rect x="36" y="184" width="20" height="20" rx="2" fill="#0f172a"/>
      <rect x="92" y="26" width="16" height="16" fill="#0f172a"/>
      <rect x="118" y="42" width="16" height="16" fill="#0f172a"/>
      <rect x="92" y="92" width="56" height="56" rx="10" fill="#4f46e5"/>
      <text x="120" y="126" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#fff" text-anchor="middle">BQR</text>
      <rect x="166" y="102" width="16" height="16" fill="#0f172a"/>
      <rect x="196" y="126" width="24" height="16" fill="#0f172a"/>
      <rect x="96" y="172" width="22" height="16" fill="#0f172a"/>
      <rect x="132" y="192" width="28" height="22" fill="#0f172a"/>
      <rect x="176" y="176" width="42" height="42" rx="6" fill="#0f172a"/>
      <text x="120" y="234" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#0f172a" text-anchor="middle">BANGLA QR DEMO</text>
    </svg>
  `);

const DEFAULT_STATE = {
  settings: {
    brandName: "PayVault",
    adminPin: "1234",
    minWithdraw: 1000,
    maxWithdraw: 25000,
    withdrawFeePercent: 10,
    maintenanceMode: false,
    banglaQrTitle: "Bangla QR Merchant",
    banglaQrImage: DEFAULT_BANGLA_QR,
    paymentMethods: [
      { id: "bkash", name: "bKash", number: "01700000000", type: "Send Money / Merchant", enabled: true },
      { id: "nagad", name: "Nagad", number: "01800000000", type: "Send Money / Merchant", enabled: true },
      { id: "rocket", name: "Rocket", number: "01900000000", type: "Personal / Agent", enabled: true }
    ],
    menus: {
      dashboard: true,
      addMoney: true,
      gateway: true,
      history: true,
      withdraw: true,
      profile: true,
      about: true
    },
    aboutText:
      "PayVault হলো একটি প্রিমিয়াম ডেমো পেমেন্ট গেটওয়ে ও ডিজিটাল ওয়ালেট ইন্টারফেস। এখানে ইউজাররা Bangla QR ও মোবাইল ওয়ালেট নাম্বার দেখে Add Money রিকোয়েস্ট পাঠাতে পারে, ট্রানজ্যাকশন হিস্ট্রি দেখতে পারে এবং নির্ধারিত লিমিট ও চার্জ অনুযায়ী Withdraw রিকোয়েস্ট করতে পারে। পুরো সিস্টেমটি Admin Panel থেকে নিয়ন্ত্রণযোগ্য।"
  },
  users: [
    {
      id: "USR-1001",
      name: "Demo User",
      phone: "01711111111",
      email: "demo@payvault.local",
      password: "user123",
      balance: 2500,
      status: "active",
      createdAt: new Date().toISOString()
    }
  ],
  transactions: [
    {
      id: "TXN-9001",
      userId: "USR-1001",
      type: "deposit",
      method: "Bangla QR",
      account: "BQR-MERCHANT",
      trxId: "DEMO-INIT-01",
      amount: 2500,
      fee: 0,
      netAmount: 2500,
      status: "approved",
      note: "Initial demo balance",
      createdAt: new Date().toISOString()
    }
  ]
};

function cloneDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function getState() {
  try {
    const raw = localStorage.getItem(DB_KEYS.STATE);
    if (!raw) {
      const fresh = cloneDefaultState();
      saveState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    return {
      ...cloneDefaultState(),
      ...parsed,
      settings: {
        ...cloneDefaultState().settings,
        ...(parsed.settings || {}),
        menus: {
          ...cloneDefaultState().settings.menus,
          ...((parsed.settings && parsed.settings.menus) || {})
        }
      },
      users: Array.isArray(parsed.users) ? parsed.users : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
    };
  } catch (err) {
    console.error("DB Read Error:", err);
    return cloneDefaultState();
  }
}

function saveState(state) {
  localStorage.setItem(DB_KEYS.STATE, JSON.stringify(state));
}

function resetStateToDefault() {
  const fresh = cloneDefaultState();
  saveState(fresh);
  return fresh;
}

function getSessionUserId() {
  return localStorage.getItem(DB_KEYS.SESSION);
}

function setSessionUserId(userId) {
  localStorage.setItem(DB_KEYS.SESSION, userId);
}

function clearSessionUser() {
  localStorage.removeItem(DB_KEYS.SESSION);
}

function getCurrentUser() {
  const id = getSessionUserId();
  if (!id) return null;
  const state = getState();
  return state.users.find((u) => u.id === id) || null;
}

function isAdminLoggedIn() {
  return localStorage.getItem(DB_KEYS.ADMIN_SESSION) === "true";
}

function setAdminLoggedIn(val) {
  if (val) {
    localStorage.setItem(DB_KEYS.ADMIN_SESSION, "true");
  } else {
    localStorage.removeItem(DB_KEYS.ADMIN_SESSION);
  }
}

function formatBDT(amount) {
  const num = Number(amount || 0);
  return "৳" + num.toLocaleString("en-BD", { maximumFractionDigits: 2 });
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return iso;
  }
}

function showToast(message) {
  let toast = document.getElementById("pvToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "pvToast";
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(window.__pvToastTimer);
  window.__pvToastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}
