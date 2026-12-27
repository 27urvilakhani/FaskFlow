import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

// --- FIREBASE CONFIG ---
const firebaseConfig = {
  apiKey: "AIzaSyBRmFjVLoh6Q_bYjMTX0SJE2Rlzj-vXHQQ",
  authDomain: "taskflow-95bf0.firebaseapp.com",
  projectId: "taskflow-95bf0",
  storageBucket: "taskflow-95bf0.firebasestorage.app",
  messagingSenderId: "85261766628",
  appId: "1:85261766628:web:1a6ad74a54f4e1bc1e81f1",
  measurementId: "G-NWNNV9GMXC",
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

const API_URL = "https://taskflow-4uu7.onrender.com/api";
const SOCKET_URL = "https://taskflow-4uu7.onrender.com";
const OFFLINE_QUEUE_KEY = "taskflow_offline_queue";

const DEFAULT_CATEGORIES = [
  { name: "Personal", icon: "👤", color: "#6366f1" },
  { name: "Work", icon: "💼", color: "#0ea5e9" },
  { name: "Study", icon: "📚", color: "#f59e0b" },
  { name: "Urgent", icon: "🔥", color: "#ef4444" },
];

const CATEGORY_ICONS = ["📁", "🏋️", "📚", "💼", "👤", "🎓", "🛒", "❤️", "💻", "🎯", "🔥", "🏠"];
const CATEGORY_COLORS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#14b8a6"];

const BUILTIN_AVATARS = [
  { id: "avatar-1", label: "Indigo", bg: "bg-indigo-600", emoji: "🧑‍💻" },
  { id: "avatar-2", label: "Sky", bg: "bg-sky-600", emoji: "🚀" },
  { id: "avatar-3", label: "Emerald", bg: "bg-emerald-600", emoji: "🌿" },
  { id: "avatar-4", label: "Amber", bg: "bg-amber-500", emoji: "⚡" },
  { id: "avatar-5", label: "Rose", bg: "bg-rose-500", emoji: "🎨" },
  { id: "avatar-6", label: "Violet", bg: "bg-violet-600", emoji: "✨" },
];

function getCatName(cat) {
  if (!cat) return "Uncategorized";
  if (typeof cat === "string") return cat.trim() || "Uncategorized";
  if (typeof cat === "object" && cat.name) return String(cat.name).trim() || "Uncategorized";
  return String(cat).trim() || "Uncategorized";
}

function getTodayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().split("T")[0];
}

// --- STATE ---
let socket = null;
let currentUser = null;
let tasksState = [];
let categoriesState = [];
let currentView = "dashboard"; // dashboard | all | today | completed | category | analytics | profile | appearance | about
let currentCategory = null;
let currentFilter = "all";
let selectedCatIcon = CATEGORY_ICONS[0];
let selectedCatColor = CATEGORY_COLORS[0];
let selectedAvatarId = "avatar-1";
let confirmCallback = null;

// --- DOM REFS ---
const authSection = document.getElementById("auth-section");
const appSection = document.getElementById("app-section");
const authTabs = document.getElementById("auth-tabs");
const authError = document.getElementById("auth-error");
const authSuccess = document.getElementById("auth-success");
const showLoginBtn = document.getElementById("show-login-btn");
const showRegisterBtn = document.getElementById("show-register-btn");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const verifyForm = document.getElementById("verify-form");
const forgotForm = document.getElementById("forgot-form");

const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebar-backdrop");
const openSidebarBtn = document.getElementById("open-sidebar-btn");
const closeSidebarBtn = document.getElementById("close-sidebar-btn");
const sidebarCategories = document.getElementById("sidebar-categories");
const sidebarAvatar = document.getElementById("sidebar-avatar");
const userNameEl = document.getElementById("user-name");
const userEmailSmall = document.getElementById("user-email-small");
const profileMenuBtn = document.getElementById("profile-menu-btn");
const accountMenu = document.getElementById("account-menu");
const logoutBtn = document.getElementById("logout-btn");

const pageTitle = document.getElementById("page-title");
const syncDot = document.getElementById("sync-dot");
const syncText = document.getElementById("sync-text");
const themeQuickToggle = document.getElementById("theme-quick-toggle");
const toastContainer = document.getElementById("toast-container");

// Views
const viewTasks = document.getElementById("view-tasks");
const viewAnalytics = document.getElementById("view-analytics");
const viewProfile = document.getElementById("view-profile");
const viewAppearance = document.getElementById("view-appearance");
const viewAbout = document.getElementById("view-about");

// Task View Elements
const heroGreeting = document.getElementById("hero-greeting");
const heroSubtitle = document.getElementById("hero-subtitle");
const categoryActions = document.getElementById("category-actions");
const editCurrentCatBtn = document.getElementById("edit-current-cat-btn");
const deleteCurrentCatBtn = document.getElementById("delete-current-cat-btn");
const counter = document.getElementById("totaltasks");
const compcounter = document.getElementById("completedtasks");
const remcounter = document.getElementById("remainingtasks");
const progressBar = document.getElementById("progress-bar");
const progressLabel = document.getElementById("progress-label");
const searchinput = document.getElementById("searchinput");
const clearSearchBtn = document.getElementById("clear-search-btn");
const sortselect = document.getElementById("sortselect");
const taskli = document.getElementById("tasklist");
const emptyState = document.getElementById("empty-state");
const emptyTitle = document.getElementById("empty-title");
const emptySubtitle = document.getElementById("empty-subtitle");

// Modals
const taskModal = document.getElementById("task-modal");
const taskForm = document.getElementById("task-form");
const taskModalTitle = document.getElementById("task-modal-title");
const taskEditId = document.getElementById("task-edit-id");
const taskinput = document.getElementById("taskinput");
const taskdesc = document.getElementById("taskdesc");
const taskcategory = document.getElementById("taskcategory");
const taskpriority = document.getElementById("taskpriority");
const taskdue = document.getElementById("taskdue");

const categoryModal = document.getElementById("category-modal");
const categoryForm = document.getElementById("category-form");
const catModalTitle = document.getElementById("cat-modal-title");
const catEditId = document.getElementById("cat-edit-id");
const catNameInput = document.getElementById("cat-name-input");
const catIconPicker = document.getElementById("cat-icon-picker");
const catColorPicker = document.getElementById("cat-color-picker");

const confirmModal = document.getElementById("confirm-modal");
const confirmTitle = document.getElementById("confirm-title");
const confirmMessage = document.getElementById("confirm-message");
const confirmOkBtn = document.getElementById("confirm-ok-btn");

// --- TOKEN & API ---
function getToken() { return localStorage.getItem("token"); }
function setToken(token) { localStorage.setItem("token", token); }

function showAuthMsg(msg, isError = true) {
  authError.classList.toggle("hidden", !isError);
  authSuccess.classList.toggle("hidden", isError);
  (isError ? authError : authSuccess).textContent = msg;
}
function clearAuthMsgs() {
  authError.classList.add("hidden");
  authSuccess.classList.add("hidden");
}

function showAuthView(view, emailLabel = "") {
  clearAuthMsgs();
  [loginForm, registerForm, verifyForm, forgotForm].forEach((f) => f.classList.add("hidden"));
  authTabs.classList.toggle("hidden", view !== "login" && view !== "register");

  if (view === "login") {
    loginForm.classList.remove("hidden");
    showLoginBtn.className = "py-2 text-sm font-medium rounded-lg bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm transition";
    showRegisterBtn.className = "py-2 text-sm font-medium rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition";
  } else if (view === "register") {
    registerForm.classList.remove("hidden");
    showRegisterBtn.className = "py-2 text-sm font-medium rounded-lg bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm transition";
    showLoginBtn.className = "py-2 text-sm font-medium rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition";
  } else if (view === "verify") {
    document.getElementById("verify-email-label").textContent = emailLabel || auth.currentUser?.email || "";
    verifyForm.classList.remove("hidden");
  } else if (view === "forgot") {
    forgotForm.classList.remove("hidden");
  }
}

function friendlyFirebaseError(err) {
  const code = err?.code || "";
  if (code === "auth/email-already-in-use") return "An account with this email already exists.";
  if (code === "auth/invalid-email") return "Please enter a valid email address.";
  if (code === "auth/weak-password") return "Password must be at least 6 characters.";
  if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
    return "Invalid email or password.";
  }
  if (code === "auth/too-many-requests") return "Too many attempts. Please wait a moment and try again.";
  return err?.message || "Authentication failed.";
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  const styles = {
    info: "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-100",
    success: "bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-200",
    error: "bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-500/40 text-red-800 dark:text-red-200",
    warning: "bg-amber-50 dark:bg-amber-950/90 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-200",
  };
  toast.className = `px-4 py-2.5 rounded-xl border text-xs font-medium shadow-xl transition-all duration-300 ${styles[type] || styles.info}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-2");
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// --- THEME ---
function applyTheme(pref = "dark") {
  const isDark =
    pref === "dark" ||
    (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
  themeQuickToggle.textContent = isDark ? "☀️" : "🌙";
  localStorage.setItem("taskflow_theme", pref);

  document.querySelectorAll(".theme-option-btn").forEach((btn) => {
    const active = btn.dataset.theme === pref;
    btn.classList.toggle("border-indigo-500", active);
    btn.classList.toggle("ring-2", active);
    btn.classList.toggle("ring-indigo-500/30", active);
  });
}

async function saveThemePreference(pref) {
  applyTheme(pref);
  if (!getToken()) return;
  try {
    const data = await apiFetch("/users/me", {
      method: "PUT",
      body: JSON.stringify({ themePreference: pref }),
    });
    currentUser = data.user;
    showToast(`Theme set to ${pref}.`, "success");
  } catch (err) {
    showToast(err.message || "Could not save theme.", "error");
  }
}

themeQuickToggle.addEventListener("click", () => {
  const isDark = document.documentElement.classList.contains("dark");
  saveThemePreference(isDark ? "light" : "dark");
});

document.querySelectorAll(".theme-option-btn").forEach((btn) => {
  btn.addEventListener("click", () => saveThemePreference(btn.dataset.theme));
});

// Apply saved theme immediately before auth loads
applyTheme(localStorage.getItem("taskflow_theme") || "dark");

// --- OFFLINE QUEUE & SYNC ---
function setSyncStatus(mode) {
  const queueLen = getOfflineQueue().length;
  if (mode === "live") {
    syncDot.className = "w-2 h-2 rounded-full bg-emerald-400 animate-pulse";
    syncText.textContent = "Live Sync";
  } else if (mode === "syncing") {
    syncDot.className = "w-2 h-2 rounded-full bg-indigo-400 animate-ping";
    syncText.textContent = "Syncing...";
  } else {
    syncDot.className = "w-2 h-2 rounded-full bg-amber-400";
    syncText.textContent = queueLen > 0 ? `Offline (${queueLen} queued)` : "Offline";
  }
}

function getOfflineQueue() {
  try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY)) || []; } catch { return []; }
}
function saveOfflineQueue(q) { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q)); }
function enqueueAction(action) {
  const q = getOfflineQueue();
  q.push(action);
  saveOfflineQueue(q);
  setSyncStatus("offline");
}

async function flushOfflineQueue() {
  const q = getOfflineQueue();
  if (!q.length || !getToken()) return;
  setSyncStatus("syncing");
  const remaining = [];
  for (const a of q) {
    try {
      await apiFetch(a.path, { method: a.method, body: a.body ? JSON.stringify(a.body) : undefined });
    } catch {
      if (!navigator.onLine) remaining.push(a);
    }
  }
  saveOfflineQueue(remaining);
  await loadTasks();
  setSyncStatus(navigator.onLine ? "live" : "offline");
  if (!remaining.length) showToast("Offline changes synced!", "success");
}

window.addEventListener("online", flushOfflineQueue);
window.addEventListener("offline", () => { setSyncStatus("offline"); showToast("Offline — changes queued", "warning"); });

async function apiFetch(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && path !== "/auth/firebase-login") {
    clearSession();
    throw new Error(data.error || "Session expired.");
  }
  if (!res.ok) {
    const err = new Error(data.error || "Request failed.");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// --- AUTH ---
async function syncWithBackend(firebaseUser, fallbackName = "") {
  const idToken = await firebaseUser.getIdToken(true);
  const data = await apiFetch("/auth/firebase-login", {
    method: "POST",
    body: JSON.stringify({
      idToken,
      name: firebaseUser.displayName || fallbackName || firebaseUser.email.split("@")[0],
    }),
  });
  setToken(data.token);
  await enterApp(data.user);
}

function connectSocket() {
  if (socket) socket.disconnect();
  const token = getToken();
  if (!token) return;

  socket = io(SOCKET_URL, { auth: { token }, transports: ["websocket", "polling"] });
  socket.on("connect", () => { setSyncStatus("live"); flushOfflineQueue(); });
  socket.on("disconnect", () => setSyncStatus("offline"));
  socket.on("task:created", ({ task, clientTempId }) => {
    if (clientTempId) {
      const idx = tasksState.findIndex((t) => t._id === clientTempId);
      if (idx !== -1) { tasksState[idx] = task; return renderAll(); }
    }
    if (!tasksState.some((t) => t._id === task._id)) {
      tasksState.unshift(task);
      renderAll();
    }
  });
  socket.on("task:updated", (updated) => {
    const idx = tasksState.findIndex((t) => t._id === updated._id);
    if (idx !== -1) tasksState[idx] = updated;
    else tasksState.unshift(updated);
    renderAll();
  });
  socket.on("task:deleted", ({ id }) => {
    tasksState = tasksState.filter((t) => t._id !== id);
    renderAll();
  });
  socket.on("category:created", (cat) => {
    if (!categoriesState.some((c) => c._id === cat._id)) {
      categoriesState.push(cat);
      renderCategorySelect();
      renderAll();
    }
  });
  socket.on("category:updated", ({ oldName, category }) => {
    const idx = categoriesState.findIndex((c) => c._id === category._id);
    if (idx !== -1) categoriesState[idx] = category;
    if (oldName && oldName !== category.name) {
      tasksState.forEach((t) => { if (getCatName(t.category) === oldName) t.category = category.name; });
      if (currentCategory === oldName) currentCategory = category.name;
    }
    renderCategorySelect();
    renderAll();
  });
  socket.on("category:deleted", ({ id, name }) => {
    categoriesState = categoriesState.filter((c) => c._id !== id);
    if (name) {
      tasksState.forEach((t) => { if (getCatName(t.category) === name) t.category = "Uncategorized"; });
      if (currentCategory === name) { currentCategory = null; setView("all"); }
    }
    renderCategorySelect();
    renderAll();
  });
}

showLoginBtn.addEventListener("click", () => showAuthView("login"));
showRegisterBtn.addEventListener("click", () => showAuthView("register"));
document.getElementById("forgot-link").addEventListener("click", () => showAuthView("forgot"));
document.getElementById("back-to-login-1").addEventListener("click", () => showAuthView("login"));
document.getElementById("back-to-login-2").addEventListener("click", () => showAuthView("login"));

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAuthMsgs();
  const btn = document.getElementById("register-submit-btn");
  const name = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;
  if (!name || !email || !password) return showAuthMsg("Please fill in all required fields.", true);

  btn.disabled = true;
  btn.textContent = "Creating account...";
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await sendEmailVerification(cred.user);
    registerForm.reset();
    showAuthView("verify", email);
    showAuthMsg("Verification email sent! Check your inbox and spam folder.", false);
  } catch (err) {
    showAuthMsg(friendlyFirebaseError(err), true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Create Account & Send Verification Email";
  }
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAuthMsgs();
  const btn = document.getElementById("login-submit-btn");
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  btn.disabled = true;
  btn.textContent = "Signing in...";
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await cred.user.reload();
    if (!cred.user.emailVerified) {
      showAuthView("verify", cred.user.email);
      showAuthMsg("Please verify your email before signing in.", true);
      return;
    }
    loginForm.reset();
    await syncWithBackend(cred.user);
  } catch (err) {
    showAuthMsg(friendlyFirebaseError(err), true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign In";
  }
});

document.getElementById("check-verified-btn").addEventListener("click", async () => {
  clearAuthMsgs();
  const user = auth.currentUser;
  if (!user) return showAuthView("login");
  try {
    await user.reload();
    if (!user.emailVerified) return showAuthMsg("Not verified yet. Please click the link in your email first.", true);
    await syncWithBackend(user);
    showToast("Email verified! Welcome to TaskFlow.", "success");
  } catch (err) {
    showAuthMsg(err.message || "Could not verify status.", true);
  }
});

document.getElementById("resend-otp-btn").addEventListener("click", async () => {
  clearAuthMsgs();
  const user = auth.currentUser;
  if (!user) return showAuthView("login");
  try {
    await sendEmailVerification(user);
    showAuthMsg("A new verification email has been sent.", false);
  } catch (err) {
    showAuthMsg(friendlyFirebaseError(err), true);
  }
});

forgotForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAuthMsgs();
  const btn = document.getElementById("forgot-submit-btn");
  const email = document.getElementById("forgot-email").value.trim();
  btn.disabled = true;
  btn.textContent = "Sending...";
  try {
    await sendPasswordResetEmail(auth, email);
    forgotForm.reset();
    showAuthView("login");
    showAuthMsg("Password reset link sent to your email.", false);
  } catch (err) {
    showAuthMsg(friendlyFirebaseError(err), true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Send Password Reset Link";
  }
});

function clearSession() {
  localStorage.removeItem("token");
  signOut(auth).catch(() => {});
  if (socket) { socket.disconnect(); socket = null; }
  currentUser = null;
  tasksState = [];
  categoriesState = [];
  authSection.classList.remove("hidden");
  appSection.classList.add("hidden");
  showAuthView("login");
}
logoutBtn.addEventListener("click", clearSession);

// --- USER / AVATAR UI ---
function renderUserUI() {
  if (!currentUser) return;
  userNameEl.textContent = currentUser.name;
  userEmailSmall.textContent = currentUser.email;
  document.getElementById("profile-name-display").textContent = currentUser.name;
  document.getElementById("profile-email-display").textContent = currentUser.email;
  document.getElementById("profile-name-input").value = currentUser.name;

  selectedAvatarId = currentUser.avatarId || "avatar-1";
  const av = BUILTIN_AVATARS.find((a) => a.id === selectedAvatarId) || BUILTIN_AVATARS[0];

  sidebarAvatar.className = `w-9 h-9 rounded-full ${av.bg} text-white flex items-center justify-center text-base shrink-0`;
  sidebarAvatar.textContent = av.emoji;

  const preview = document.getElementById("profile-avatar-preview");
  preview.className = `w-16 h-16 rounded-full ${av.bg} text-white flex items-center justify-center text-3xl shrink-0`;
  preview.textContent = av.emoji;

  renderAvatarPicker();
}

function renderAvatarPicker() {
  const picker = document.getElementById("avatar-picker");
  picker.innerHTML = "";
  BUILTIN_AVATARS.forEach((av) => {
    const active = selectedAvatarId === av.id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `p-3 rounded-2xl border-2 flex flex-col items-center gap-1 transition ${
      active
        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10"
        : "border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700"
    }`;
    btn.innerHTML = `<span class="w-10 h-10 rounded-full ${av.bg} flex items-center justify-center text-xl">${av.emoji}</span><span class="text-[10px] font-medium text-slate-600 dark:text-zinc-400">${av.label}</span>`;
    btn.addEventListener("click", () => {
      selectedAvatarId = av.id;
      const preview = document.getElementById("profile-avatar-preview");
      preview.className = `w-16 h-16 rounded-full ${av.bg} text-white flex items-center justify-center text-3xl shrink-0`;
      preview.textContent = av.emoji;
      renderAvatarPicker();
    });
    picker.appendChild(btn);
  });
}

document.getElementById("save-profile-btn").addEventListener("click", async () => {
  const name = document.getElementById("profile-name-input").value.trim();
  if (!name) return showToast("Display name cannot be empty.", "warning");
  try {
    const data = await apiFetch("/users/me", {
      method: "PUT",
      body: JSON.stringify({ name, avatarId: selectedAvatarId }),
    });
    currentUser = data.user;
    renderUserUI();
    renderAll();
    showToast("Profile updated!", "success");
  } catch (err) {
    showToast(err.message || "Could not update profile.", "error");
  }
});

// --- MOBILE SIDEBAR & ACCOUNT MENU ---
function openSidebar() {
  sidebar.classList.remove("-translate-x-full");
  sidebarBackdrop.classList.remove("hidden");
}
function closeSidebar() {
  sidebar.classList.add("-translate-x-full");
  sidebarBackdrop.classList.add("hidden");
}
openSidebarBtn.addEventListener("click", openSidebar);
closeSidebarBtn.addEventListener("click", closeSidebar);
sidebarBackdrop.addEventListener("click", closeSidebar);

profileMenuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  accountMenu.classList.toggle("hidden");
});
document.addEventListener("click", () => accountMenu.classList.add("hidden"));

// --- VIEW ROUTING ---
function setView(view, categoryName = null) {
  currentView = view;
  currentCategory = view === "category" ? categoryName : null;
  accountMenu.classList.add("hidden");
  closeSidebar();

  const hash = view === "category" && categoryName ? `#cat-${encodeURIComponent(categoryName)}` : `#${view}`;
  if (window.location.hash !== hash) history.replaceState(null, "", hash);

  [viewTasks, viewAnalytics, viewProfile, viewAppearance, viewAbout].forEach((v) => v.classList.add("hidden"));

  if (["dashboard", "all", "today", "completed", "category"].includes(view)) {
    viewTasks.classList.remove("hidden");
    const titles = {
      dashboard: "Dashboard",
      all: "All Tasks",
      today: "Today",
      completed: "Completed",
      category: categoryName || "Category",
    };
    pageTitle.textContent = titles[view] || "Workspace";
    renderAll();
  } else if (view === "analytics") {
    pageTitle.textContent = "Productivity Analytics";
    viewAnalytics.classList.remove("hidden");
    loadAnalytics();
  } else if (view === "profile") {
    pageTitle.textContent = "My Profile";
    viewProfile.classList.remove("hidden");
    renderUserUI();
  } else if (view === "appearance") {
    pageTitle.textContent = "Appearance";
    viewAppearance.classList.remove("hidden");
    applyTheme(currentUser?.themePreference || localStorage.getItem("taskflow_theme") || "dark");
  } else if (view === "about") {
    pageTitle.textContent = "Help & About";
    viewAbout.classList.remove("hidden");
  }

  highlightNavButtons();
}

function highlightNavButtons() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const active = currentView === btn.dataset.view;
    btn.className = active
      ? "nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-600/20 dark:text-indigo-300 transition"
      : "nav-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100 transition";
  });
}

document.querySelectorAll(".nav-btn, .account-menu-item").forEach((btn) => {
  btn.addEventListener("click", () => setView(btn.dataset.view));
});

// --- CATEGORIES ---
function getMergedCategories() {
  const customMap = new Map(categoriesState.map((c) => [c.name.trim().toLowerCase(), c]));
  const result = [];
  DEFAULT_CATEGORIES.forEach((def) => {
    const match = customMap.get(def.name.toLowerCase());
    if (match) {
      result.push({ ...match, custom: true });
      customMap.delete(def.name.toLowerCase());
    } else {
      result.push({ ...def, _id: null, custom: false });
    }
  });
  customMap.forEach((c) => result.push({ ...c, custom: true }));
  return result;
}

async function loadCategories() {
  try {
    categoriesState = await apiFetch("/categories");
    renderCategorySelect();
    renderSidebarCategories();
  } catch (err) {
    showToast(err.message || "Failed to load categories.", "error");
  }
}

function renderCategorySelect(selectValue = "") {
  const prev = selectValue || taskcategory.value || "Uncategorized";
  taskcategory.innerHTML = "";

  const uncat = document.createElement("option");
  uncat.value = "Uncategorized";
  uncat.textContent = "No Category (Uncategorized)";
  taskcategory.appendChild(uncat);

  getMergedCategories().forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c.name;
    opt.textContent = `${c.icon || "📁"} ${c.name}`;
    taskcategory.appendChild(opt);
  });

  taskcategory.value = Array.from(taskcategory.options).some((o) => o.value === prev) ? prev : "Uncategorized";
}

function renderSidebarCategories() {
  sidebarCategories.innerHTML = "";
  const items = getMergedCategories();

  items.forEach((item) => {
    const count = tasksState.filter(
      (t) => getCatName(t.category).toLowerCase() === item.name.trim().toLowerCase()
    ).length;
    const active = currentView === "category" && currentCategory?.toLowerCase() === item.name.trim().toLowerCase();

    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = active
      ? "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white transition"
      : "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100 transition";

    const left = document.createElement("span");
    left.className = "flex items-center gap-2 truncate";
    left.innerHTML = `<span class="text-sm">${item.icon || "📁"}</span><span class="truncate">${item.name}</span>`;

    const right = document.createElement("span");
    right.className = "text-[11px] px-1.5 py-0.5 rounded-full font-medium";
    right.style.color = item.color || "#6366f1";
    right.style.backgroundColor = `${item.color || "#6366f1"}18`;
    right.textContent = count;

    btn.append(left, right);
    btn.addEventListener("click", () => setView("category", item.name));
    li.appendChild(btn);
    sidebarCategories.appendChild(li);
  });
}

// --- CATEGORY MODAL ---
function renderCategoryPickers() {
  catIconPicker.innerHTML = "";
  CATEGORY_ICONS.forEach((icon) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = icon;
    btn.className = `p-2 text-lg rounded-lg border transition ${
      selectedCatIcon === icon
        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20"
        : "border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800"
    }`;
    btn.addEventListener("click", () => { selectedCatIcon = icon; renderCategoryPickers(); });
    catIconPicker.appendChild(btn);
  });

  catColorPicker.innerHTML = "";
  CATEGORY_COLORS.forEach((color) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `w-7 h-7 rounded-full border-2 transition ${
      selectedCatColor === color ? "border-slate-900 dark:border-white scale-110" : "border-transparent"
    }`;
    btn.style.backgroundColor = color;
    btn.addEventListener("click", () => { selectedCatColor = color; renderCategoryPickers(); });
    catColorPicker.appendChild(btn);
  });
}

function openCategoryModal(existingCat = null) {
  if (existingCat) {
    catModalTitle.textContent = "Edit Category";
    catEditId.value = existingCat._id || "";
    catNameInput.value = existingCat.name;
    selectedCatIcon = existingCat.icon || "📁";
    selectedCatColor = existingCat.color || "#6366f1";
  } else {
    catModalTitle.textContent = "New Category";
    catEditId.value = "";
    catNameInput.value = "";
    selectedCatIcon = CATEGORY_ICONS[0];
    selectedCatColor = CATEGORY_COLORS[0];
  }
  renderCategoryPickers();
  categoryModal.classList.remove("hidden");
  catNameInput.focus();
}

function closeCategoryModal() {
  categoryModal.classList.add("hidden");
}

document.getElementById("open-category-modal-btn").addEventListener("click", () => openCategoryModal());
document.getElementById("close-cat-modal-btn").addEventListener("click", closeCategoryModal);
document.getElementById("cancel-cat-modal-btn").addEventListener("click", closeCategoryModal);

categoryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = catNameInput.value.trim();
  if (!name) return showToast("Category name is required.", "warning");
  const editId = catEditId.value;
  const payload = { name, icon: selectedCatIcon, color: selectedCatColor };

  try {
    if (editId) {
      const updated = await apiFetch(`/categories/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
      const idx = categoriesState.findIndex((c) => c._id === editId);
      const oldName = idx !== -1 ? categoriesState[idx].name : null;
      if (idx !== -1) categoriesState[idx] = updated;
      if (oldName && oldName !== updated.name) {
        tasksState.forEach((t) => { if (getCatName(t.category) === oldName) t.category = updated.name; });
      }
      renderCategorySelect(updated.name);
      setView("category", updated.name);
      showToast("Category updated!", "success");
    } else {
      const created = await apiFetch("/categories", { method: "POST", body: JSON.stringify(payload) });
      if (!categoriesState.some((c) => c._id === created._id)) categoriesState.push(created);
      renderCategorySelect(created.name);
      setView("category", created.name);
      showToast(`Category "${created.name}" created!`, "success");
    }
    closeCategoryModal();
  } catch (err) {
    showToast(err.message || "Could not save category.", "error");
  }
});

editCurrentCatBtn.addEventListener("click", () => {
  const cat = categoriesState.find((c) => c.name.toLowerCase() === (currentCategory || "").toLowerCase());
  if (cat) openCategoryModal(cat);
  else showToast("Customize this starter category by creating a new one with the same name.", "info");
});

deleteCurrentCatBtn.addEventListener("click", () => {
  const cat = categoriesState.find((c) => c.name.toLowerCase() === (currentCategory || "").toLowerCase());
  if (!cat) return showToast("Starter categories cannot be deleted.", "info");
  openConfirm(
    `Delete "${cat.name}"?`,
    "Existing tasks in this category will NOT be deleted—they will safely move to Uncategorized.",
    async () => {
      try {
        await apiFetch(`/categories/${cat._id}`, { method: "DELETE" });
        categoriesState = categoriesState.filter((c) => c._id !== cat._id);
        tasksState.forEach((t) => { if (getCatName(t.category) === cat.name) t.category = "Uncategorized"; });
        renderCategorySelect();
        setView("all");
        showToast(`"${cat.name}" deleted. Tasks moved to Uncategorized.`, "info");
      } catch (err) {
        showToast(err.message || "Could not delete category.", "error");
      }
    }
  );
});

// --- CONFIRM MODAL ---
function openConfirm(title, message, onConfirm) {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmCallback = onConfirm;
  confirmModal.classList.remove("hidden");
}
function closeConfirm() {
  confirmModal.classList.add("hidden");
  confirmCallback = null;
}
document.getElementById("confirm-cancel-btn").addEventListener("click", closeConfirm);
confirmOkBtn.addEventListener("click", async () => {
  const fn = confirmCallback;
  closeConfirm();
  if (fn) await fn();
});

// --- TASK MODAL ---
function openTaskModal(task = null) {
  renderCategorySelect(task ? getCatName(task.category) : currentCategory || "Uncategorized");
  if (task) {
    taskModalTitle.textContent = "Edit Task";
    taskEditId.value = task._id;
    taskinput.value = task.tasktext;
    taskdesc.value = task.description || "";
    taskpriority.value = task.priority || "medium";
    taskdue.value = task.dueDate || "";
  } else {
    taskModalTitle.textContent = "Add New Task";
    taskEditId.value = "";
    taskinput.value = "";
    taskdesc.value = "";
    taskpriority.value = "medium";
    taskdue.value = currentView === "today" ? getTodayISO() : "";
  }
  taskModal.classList.remove("hidden");
  taskinput.focus();
}
function closeTaskModal() {
  taskModal.classList.add("hidden");
}

document.getElementById("open-task-modal-btn").addEventListener("click", () => openTaskModal());
document.getElementById("empty-add-btn").addEventListener("click", () => openTaskModal());
document.getElementById("close-task-modal-btn").addEventListener("click", closeTaskModal);
document.getElementById("cancel-task-modal-btn").addEventListener("click", closeTaskModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeTaskModal();
    closeCategoryModal();
    closeConfirm();
    accountMenu.classList.add("hidden");
  }
});

taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = taskinput.value.trim();
  if (!title) return showToast("Task title is required.", "warning");

  const editId = taskEditId.value;
  const payload = {
    tasktext: title,
    description: taskdesc.value.trim(),
    category: taskcategory.value || "Uncategorized",
    priority: taskpriority.value,
    dueDate: taskdue.value,
  };

  closeTaskModal();

  if (editId) {
    const task = tasksState.find((t) => t._id === editId);
    if (task) await updateTask(task, payload);
  } else {
    await addTask(payload);
  }
});

// --- CRUD ---
async function loadTasks() {
  try {
    tasksState = await apiFetch("/tasks");
    renderAll();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function addTask(payload) {
  const clientTempId = "temp-" + Date.now();
  const body = { ...payload, clientTempId };
  tasksState.unshift({
    _id: clientTempId,
    ...payload,
    iscompleted: false,
    createdAt: new Date().toISOString(),
    __v: 0,
    optimistic: true,
  });
  renderAll();

  if (!navigator.onLine) return enqueueAction({ path: "/tasks", method: "POST", body });

  try {
    setSyncStatus("syncing");
    const saved = await apiFetch("/tasks", { method: "POST", body: JSON.stringify(body) });
    const idx = tasksState.findIndex((t) => t._id === clientTempId);
    if (idx !== -1) tasksState[idx] = saved;
    renderAll();
    setSyncStatus("live");
    showToast("Task added!", "success");
  } catch (err) {
    tasksState = tasksState.filter((t) => t._id !== clientTempId);
    renderAll();
    setSyncStatus("live");
    showToast(err.message || "Failed to add task.", "error");
  }
}

async function updateTask(task, updates) {
  const prev = { ...task };
  Object.assign(task, updates);
  renderAll();

  if (!navigator.onLine) {
    return enqueueAction({ path: `/tasks/${task._id}`, method: "PUT", body: { ...updates, version: prev.__v } });
  }

  try {
    setSyncStatus("syncing");
    const updated = await apiFetch(`/tasks/${task._id}`, {
      method: "PUT",
      body: JSON.stringify({ ...updates, version: prev.__v }),
    });
    const idx = tasksState.findIndex((t) => t._id === task._id);
    if (idx !== -1) tasksState[idx] = updated;
    renderAll();
    setSyncStatus("live");
  } catch (err) {
    const idx = tasksState.findIndex((t) => t._id === task._id);
    if (err.status === 409 && err.data?.latestTask) {
      if (idx !== -1) tasksState[idx] = err.data.latestTask;
      showToast(err.message, "warning");
    } else {
      if (idx !== -1) tasksState[idx] = prev;
      showToast(err.message || "Update failed.", "error");
    }
    renderAll();
    setSyncStatus("live");
  }
}

async function deleteTask(task) {
  const snap = [...tasksState];
  tasksState = tasksState.filter((t) => t._id !== task._id);
  renderAll();

  if (!navigator.onLine) return enqueueAction({ path: `/tasks/${task._id}`, method: "DELETE" });

  try {
    setSyncStatus("syncing");
    await apiFetch(`/tasks/${task._id}`, { method: "DELETE" });
    setSyncStatus("live");
    showToast("Task deleted.", "info");
  } catch (err) {
    tasksState = snap;
    renderAll();
    setSyncStatus("live");
    showToast(err.message || "Delete failed.", "error");
  }
}

// --- ANALYTICS ---
async function loadAnalytics() {
  const days = document.getElementById("analytics-range").value || "7";
  try {
    const data = await apiFetch(`/analytics/overview?days=${days}`);
    document.getElementById("ana-created").textContent = data.createdInPeriod;
    document.getElementById("ana-completed").textContent = data.completedInPeriod;
    document.getElementById("ana-rate").textContent = `${data.completionRate}%`;
    document.getElementById("ana-best-day").textContent = data.mostProductiveDay;

    const chart = document.getElementById("ana-weekly-chart");
    chart.innerHTML = "";
    const maxVal = Math.max(1, ...data.weekly.map((w) => w.completed));
    data.weekly.forEach((w) => {
      const pct = Math.round((w.completed / maxVal) * 100);
      const col = document.createElement("div");
      col.className = "flex-1 flex flex-col items-center justify-end h-full gap-1.5";
      col.innerHTML = `
        <span class="text-[11px] font-semibold text-slate-600 dark:text-zinc-300">${w.completed}</span>
        <div class="w-full max-w-[34px] bg-slate-100 dark:bg-zinc-800 rounded-t-lg h-32 flex items-end overflow-hidden">
          <div class="w-full bg-indigo-600 rounded-t-lg transition-all duration-500" style="height: ${pct}%"></div>
        </div>
        <span class="text-[10px] font-medium text-slate-500 dark:text-zinc-400">${w.label}</span>
      `;
      chart.appendChild(col);
    });

    const catList = document.getElementById("ana-category-list");
    catList.innerHTML = "";
    if (!data.categories.length) {
      catList.innerHTML = `<p class="text-xs text-slate-500 dark:text-zinc-400">No task data yet.</p>`;
    } else {
      data.categories.forEach((c) => {
        const pct = c.total === 0 ? 0 : Math.round((c.completed / c.total) * 100);
        const row = document.createElement("div");
        row.innerHTML = `
          <div class="flex justify-between text-xs mb-1">
            <span class="font-medium text-slate-700 dark:text-zinc-200">${c.name}</span>
            <span class="text-slate-500 dark:text-zinc-400">${c.completed}/${c.total} (${pct}%)</span>
          </div>
          <div class="w-full h-2 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div class="h-full bg-emerald-500 rounded-full" style="width: ${pct}%"></div>
          </div>
        `;
        catList.appendChild(row);
      });
    }
  } catch (err) {
    showToast(err.message || "Failed to load analytics.", "error");
  }
}

document.getElementById("analytics-range").addEventListener("change", loadAnalytics);

// --- RENDER WORKSPACE ---
function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const PRIORITY_RANK = { high: 3, medium: 2, low: 1 };
const PRIORITY_BADGE = {
  high: "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30",
  medium: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  low: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
};

function renderAll() {
  const today = getTodayISO();

  // Nav counts
  document.getElementById("nav-count-all").textContent = tasksState.length;
  document.getElementById("nav-count-today").textContent = tasksState.filter((t) => t.dueDate === today).length;
  document.getElementById("nav-count-completed").textContent = tasksState.filter((t) => t.iscompleted).length;

  renderSidebarCategories();

  // Hero Banner
  const firstName = (currentUser?.name || "there").split(" ")[0];
  if (currentView === "category" && currentCategory) {
    const matched = getMergedCategories().find((c) => c.name.toLowerCase() === currentCategory.toLowerCase());
    heroGreeting.textContent = `${matched?.icon || "📁"} ${currentCategory}`;
    heroSubtitle.textContent = `Manage tasks inside your ${currentCategory} category.`;
    categoryActions.classList.toggle("hidden", !matched?.custom);
  } else if (currentView === "today") {
    heroGreeting.textContent = "📅 Today's Focus";
    heroSubtitle.textContent = `Tasks due on ${today}.`;
    categoryActions.classList.add("hidden");
  } else if (currentView === "completed") {
    heroGreeting.textContent = "✅ Completed Tasks";
    heroSubtitle.textContent = "Great job! Review or reopen finished items.";
    categoryActions.classList.add("hidden");
  } else if (currentView === "all") {
    heroGreeting.textContent = "📋 All Tasks";
    heroSubtitle.textContent = "Everything across all your categories.";
    categoryActions.classList.add("hidden");
  } else {
    heroGreeting.textContent = `${getGreeting()}, ${firstName}!`;
    heroSubtitle.textContent = "Let's organize your day and get things done.";
    categoryActions.classList.add("hidden");
  }

// Scope tasks by view
  let scopedTasks = [...tasksState];
  if (currentView === "today") {
    scopedTasks = scopedTasks.filter((t) => t.dueDate === today);
  } else if (currentView === "completed") {
    scopedTasks = scopedTasks.filter((t) => t.iscompleted);
  } else if (currentView === "category" && currentCategory) {
    scopedTasks = scopedTasks.filter(
      (t) => getCatName(t.category).toLowerCase() === currentCategory.toLowerCase()
    );
  }

  // Stats
  const total = scopedTasks.length;
  const completed = scopedTasks.filter((t) => t.iscompleted).length;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  counter.textContent = total;
  compcounter.textContent = completed;
  remcounter.textContent = total - completed;
  progressBar.style.width = `${pct}%`;
  progressLabel.textContent = `${pct}%`;

  // Search & Filters
  const q = searchinput.value.trim().toLowerCase();
  clearSearchBtn.classList.toggle("hidden", !q);

  let visible = scopedTasks.filter((t) => {
    const catName = getCatName(t.category);
    const matchText =
      t.tasktext.toLowerCase().includes(q) ||
      (t.description || "").toLowerCase().includes(q) ||
      catName.toLowerCase().includes(q);
    const matchFilter =
      currentFilter === "all" ||
      (currentFilter === "active" && !t.iscompleted) ||
      (currentFilter === "completed" && t.iscompleted);
    return matchText && matchFilter;
  });

  // Sort
  const sortBy = sortselect.value;
  if (sortBy === "priority") {
    visible.sort((a, b) => (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0));
  } else if (sortBy === "due") {
    visible.sort((a, b) => (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31"));
  }

  // Render Task Cards
  taskli.innerHTML = "";
  emptyState.classList.toggle("hidden", visible.length > 0);
  if (!visible.length) {
    emptyTitle.textContent = q ? "No matching tasks" : currentView === "completed" ? "No completed tasks yet" : "No tasks here yet";
    emptySubtitle.textContent = q ? "Try a different search keyword or clear the filter." : "Click Add Task to get started.";
  }

  const allCats = getMergedCategories();

  visible.forEach((task) => {
    const isOverdue = !task.iscompleted && task.dueDate && task.dueDate < today;
    const catName = getCatName(task.category);
    const matchedCat = allCats.find((c) => c.name.toLowerCase() === catName.toLowerCase());

    const li = document.createElement("li");
    li.className = `group p-4 rounded-2xl border transition shadow-sm ${
      task.optimistic
        ? "bg-indigo-50/40 dark:bg-zinc-900/50 border-indigo-300 dark:border-indigo-500/40"
        : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700"
    }`;

    const row = document.createElement("div");
    row.className = "flex items-start gap-3.5";

    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = task.iscompleted;
    check.className = "mt-1 w-4 h-4 accent-indigo-600 cursor-pointer shrink-0";
    check.addEventListener("change", () => updateTask(task, { iscompleted: check.checked }));

    const body = document.createElement("div");
    body.className = "flex-1 min-w-0";

    const title = document.createElement("p");
    title.textContent = task.tasktext;
    title.className = `text-sm font-semibold break-words ${
      task.iscompleted ? "line-through text-slate-400 dark:text-zinc-500" : "text-slate-900 dark:text-white"
    }`;
    body.appendChild(title);

    if (task.description) {
      const desc = document.createElement("p");
      desc.textContent = task.description;
      desc.className = "text-xs text-slate-500 dark:text-zinc-400 mt-1 break-words";
      body.appendChild(desc);
    }

    const meta = document.createElement("div");
    meta.className = "flex flex-wrap items-center gap-1.5 mt-2.5";

    const pBadge = document.createElement("span");
    pBadge.textContent = task.priority.toUpperCase();
    pBadge.className = `text-[10px] font-bold px-2 py-0.5 rounded-full border ${PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.medium}`;
    meta.appendChild(pBadge);

    const cBadge = document.createElement("span");
    cBadge.textContent = `${matchedCat?.icon || "📁"} ${catName}`;
    cBadge.className = "text-[10px] font-medium px-2 py-0.5 rounded-full border";
    const col = matchedCat?.color || "#64748b";
    cBadge.style.borderColor = `${col}50`;
    cBadge.style.color = col;
    cBadge.style.backgroundColor = `${col}15`;
    meta.appendChild(cBadge);

    if (task.dueDate) {
      const dBadge = document.createElement("span");
      dBadge.textContent = isOverdue ? `Overdue: ${task.dueDate}` : `Due: ${task.dueDate}`;
      dBadge.className = `text-[10px] font-medium px-2 py-0.5 rounded-full border ${
        isOverdue
          ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30"
          : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-zinc-950 dark:text-zinc-400 dark:border-zinc-700"
      }`;
      meta.appendChild(dBadge);
    }

    body.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "flex items-center gap-1.5 shrink-0";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.className = "px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 transition";
    editBtn.addEventListener("click", () => openTaskModal(task));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.textContent = "Delete";
    delBtn.className = "px-2.5 py-1.5 text-xs font-medium rounded-lg bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 transition";
    delBtn.addEventListener("click", () =>
      openConfirm("Delete task?", `Are you sure you want to delete "${task.tasktext}"?`, () => deleteTask(task))
    );

    actions.append(editBtn, delBtn);
    row.append(check, body, actions);
    li.appendChild(row);
    taskli.appendChild(li);
  });

  // Update filter button styles
  document.querySelectorAll(".filter-btn").forEach((b) => {
    const active = b.dataset.filter === currentFilter;
    b.className = active
      ? "filter-btn px-3 py-1.5 rounded-lg font-medium bg-indigo-600 text-white transition"
      : "filter-btn px-3 py-1.5 rounded-lg font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition";
  });
}

searchinput.addEventListener("input", renderAll);
clearSearchBtn.addEventListener("click", () => { searchinput.value = ""; renderAll(); });
sortselect.addEventListener("change", renderAll);
document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => { currentFilter = btn.dataset.filter; renderAll(); });
});

// --- INIT ---
async function enterApp(user) {
  currentUser = user;
  if (user.themePreference) applyTheme(user.themePreference);
  renderUserUI();
  authSection.classList.add("hidden");
  appSection.classList.remove("hidden");
  connectSocket();
  await Promise.all([loadCategories(), loadTasks()]);

  const hash = window.location.hash;
  if (hash.startsWith("#cat-")) {
    setView("category", decodeURIComponent(hash.replace("#cat-", "")));
  } else if (["#all", "#today", "#completed", "#analytics", "#profile", "#appearance", "#about"].includes(hash)) {
    setView(hash.replace("#", ""));
  } else {
    setView("dashboard");
  }
}

(async function init() {
  if (!getToken()) return clearSession();
  try {
    const data = await apiFetch("/auth/me");
    await enterApp(data.user);
  } catch {
    clearSession();
  }
})();