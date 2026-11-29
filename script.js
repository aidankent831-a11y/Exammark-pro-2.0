// ============================================================
// ExamMark Pro – Firebase Version
// Shared online data + Admin password protection
// ============================================================

const firebaseConfig = {
  apiKey: "AIzaSyCies6cj5At_IOQsCZG4UfRwxb9mosw_tY",
  authDomain: "exammark-pro.firebaseapp.com",
  databaseURL: "https://exammark-pro-default-rtdb.firebaseio.com",
  projectId: "exammark-pro",
  storageBucket: "exammark-pro.firebasestorage.app",
  messagingSenderId: "755159823797",
  appId: "1:755159823797:web:161503246ea19a725cd5fc"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// ---------- Admin Password (CHANGE THIS!) ----------
// List of emails that have Admin privileges (add your Gmail here)
const ADMIN_EMAILS = [
  "aidankent831@gmail.com"   // ← CHANGE THIS to your real Gmail
];

// ---------- State ----------
let exams = [];
let results = [];
let settings = {
  defaultPassMark: 75,
  gradeScale: [
    { min: 90, label: "Excellent", color: "#10b981" },
    { min: 85, label: "Very Good", color: "#34d399" },
    { min: 80, label: "Good", color: "#60a5fa" },
    { min: 75, label: "Passed", color: "#93c5fd" },
    { min: 0,  label: "Failed", color: "#f87171" }
  ]
};

let isAdmin = false;
let editingResultId = null;
let distChart = null;
let gradeChart = null;

// ============================================================
// INIT
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  setupNavigation();
  setupEventListeners();
  applyTheme();
  setupLoginScreen();
  listenToData();
  showToast("Connected to online database", "success");
});

function listenToData() {
  db.ref("exams").on("value", snap => {
    const val = snap.val() || {};
    exams = Object.keys(val).map(key => ({ id: key, ...val[key] }));
    renderAll();
  });

  db.ref("results").on("value", snap => {
    const val = snap.val() || {};
    results = Object.keys(val).map(key => ({ id: key, ...val[key] }));
    renderAll();
  });

  db.ref("settings").on("value", snap => {
    const val = snap.val();
    if (val) settings = { ...settings, ...val };
    renderGradeScaleEditor();
  });
}

// ============================================================
// ADMIN
// ============================================================


// ============================================================
// FIREBASE AUTH
// ============================================================

let currentUser = null;

function setupLoginScreen() {
  const loginScreen = document.getElementById("loginScreen");
  const mainApp = document.getElementById("mainApp");

  // Tab switching
  document.querySelectorAll(".auth-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".auth-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      const target = tab.dataset.tab;
      document.getElementById("loginForm").style.display = target === "login" ? "block" : "none";
      document.getElementById("registerForm").style.display = target === "register" ? "block" : "none";
    });
  });

  // Email Login
  document.getElementById("emailLoginBtn").addEventListener("click", async () => {
    const email = document.getElementById("loginEmail").value.trim();
    const pass = document.getElementById("loginPass").value;
    if (!email || !pass) return showToast("Enter email and password", "error");
    try {
      await firebase.auth().signInWithEmailAndPassword(email, pass);
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Email Register
  document.getElementById("emailRegisterBtn").addEventListener("click", async () => {
    const name = document.getElementById("regName").value.trim();
    const email = document.getElementById("regEmail").value.trim();
    const pass = document.getElementById("regPass").value;
    if (!name || !email || !pass) return showToast("Fill all fields", "error");
    if (pass.length < 6) return showToast("Password must be at least 6 characters", "error");
    try {
      const cred = await firebase.auth().createUserWithEmailAndPassword(email, pass);
      await cred.user.updateProfile({ displayName: name });
      showToast("Account created! Welcome " + name, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  // Google Login / Register
  const googleLogin = async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      await firebase.auth().signInWithPopup(provider);
    } catch (err) {
      showToast(err.message, "error");
    }
  };
  document.getElementById("googleLoginBtn").addEventListener("click", googleLogin);
  document.getElementById("googleRegisterBtn").addEventListener("click", googleLogin);

  const facebookLogin = async () => {
    const provider = new firebase.auth.FacebookAuthProvider();
    try {
      await firebase.auth().signInWithPopup(provider);
    } catch (err) {
      showToast(err.message, "error");
    }
  };
  document.getElementById("facebookLoginBtn").addEventListener("click", facebookLogin);
  document.getElementById("facebookRegisterBtn").addEventListener("click", facebookLogin);

  // Guest
  document.getElementById("forgotPassBtn")?.addEventListener("click", async () => {
    const email = document.getElementById("loginEmail").value.trim();
    if (!email) return showToast("Enter your email first", "error");
    try {
      await firebase.auth().sendPasswordResetEmail(email);
      showToast("Password reset email sent! Check your inbox.", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("guestBtn").addEventListener("click", () => {
    enterAsGuest();
  });

  // Auth state listener
  firebase.auth().onAuthStateChanged(user => {
    if (user) {
      currentUser = user;
      enterAsUser(user);
    }
  });
}

function enterAsUser(user) {
  document.getElementById("loginScreen").style.display = "none";
  document.getElementById("mainApp").style.display = "flex";

  const email = (user.email || "").toLowerCase();
  const isAdminUser = ADMIN_EMAILS.map(e => e.toLowerCase()).includes(email);

  // Show user info
  const userInfo = document.getElementById("userInfo");
  if (userInfo) {
    userInfo.style.display = "block";
    document.getElementById("userName").textContent = user.displayName || "User";
    document.getElementById("userEmail").textContent = user.email || "";
  }

  if (isAdminUser) {
    enableAdmin();
    document.getElementById("adminStatus").textContent = "🔑 Admin Mode";
    showToast("Welcome Admin: " + (user.displayName || user.email), "success");
  } else {
    disableAdmin();
    document.getElementById("adminStatus").textContent = "👤 Logged in";
    showToast("Welcome " + (user.displayName || user.email), "success");
  }
}

function enterAsGuest() {
  currentUser = null;
  document.getElementById("loginScreen").style.display = "none";
  document.getElementById("mainApp").style.display = "flex";
  disableAdmin();
  document.getElementById("adminStatus").textContent = "👁 Guest (View only)";
  showToast("Entered as Guest", "info");
}

function enableAdmin() {
  isAdmin = true;
  document.body.classList.add("is-admin");
}

function disableAdmin() {
  isAdmin = false;
  document.body.classList.remove("is-admin");
}

function toggleAdmin() {
  // Logout
  if (currentUser) {
    firebase.auth().signOut().then(() => {
      currentUser = null;
      document.getElementById("mainApp").style.display = "none";
      document.getElementById("loginScreen").style.display = "flex";
      disableAdmin();
      showToast("Logged out", "info");
    });
  } else {
    // Guest → go back to login
    document.getElementById("mainApp").style.display = "none";
    document.getElementById("loginScreen").style.display = "flex";
  }
}

function setupNavigation() {
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const section = btn.dataset.section;
      showSection(section);
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("sidebar").classList.remove("open");
    });
  });

  document.getElementById("menuToggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });
}

function showSection(id) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  const target = document.getElementById(id);
  if (target) target.classList.add("active");

  const titles = {
    dashboard: "Dashboard", examinations: "Examinations", results: "Student Results",
    statistics: "Statistics", compare: "Compare Exams", settings: "Settings", account: "My Account"
  };
  document.getElementById("pageTitle").textContent = titles[id] || id;

  if (id === "dashboard") updateDashboard();
  if (id === "statistics") updateStatistics();
  if (id === "compare") populateExamSelectors();
  if (id === "settings") renderGradeScaleEditor();
  if (id === "account") renderAccountInfo();
}

function setupEventListeners() {
  document.getElementById("examForm").addEventListener("submit", e => {
    e.preventDefault();
    if (!isAdmin) return showToast("Admin only", "error");
    createExam();
  });

  document.getElementById("resultForm").addEventListener("submit", e => {
    e.preventDefault();
    if (!isAdmin) return showToast("Admin only", "error");
    saveResult();
  });

  document.getElementById("cancelEditBtn").addEventListener("click", cancelEdit);

  ["searchInput", "sectionFilter", "sortBy"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", displayResults);
      el.addEventListener("change", displayResults);
    }
  });

  document.getElementById("examSelector").addEventListener("change", () => {
    displayResults();
    updateActiveExamBadge();
  });
  document.getElementById("statsExamSelector").addEventListener("change", updateStatistics);

  document.getElementById("exportCsvBtn").addEventListener("click", exportCSV);
  document.getElementById("exportJsonBtn").addEventListener("click", exportJSON);
  document.getElementById("importJsonBtn").addEventListener("click", () => document.getElementById("importFile").click());
  document.getElementById("importFile").addEventListener("change", importJSON);
  document.getElementById("printBtn").addEventListener("click", () => window.print());
  document.getElementById("clearExamResultsBtn").addEventListener("click", clearCurrentExamResults);
  document.getElementById("runCompareBtn").addEventListener("click", runComparison);
  document.getElementById("saveGradesBtn").addEventListener("click", saveGradeScale);
  document.getElementById("savePassMarkBtn").addEventListener("click", saveDefaultPassMark);
  document.getElementById("resetAllBtn").addEventListener("click", resetSystem);
  document.getElementById("themeToggle").addEventListener("click", toggleTheme);
  document.getElementById("logoutFromAccount")?.addEventListener("click", () => toggleAdmin());
  const refreshBtn = document.getElementById("refreshBtn");
  if (refreshBtn) refreshBtn.addEventListener("click", () => {
    showToast("Refreshing data...", "info");
    // Force re-render
    renderAll();
    updateLastUpdated();
  });
  document.getElementById("adminLoginBtn").addEventListener("click", toggleAdmin);

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && editingResultId) cancelEdit();
  });
}

function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(40px)";
    toast.style.transition = "all 0.3s";
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function applyTheme() {
  const theme = localStorage.getItem("exammark_theme") || "light";
  document.documentElement.setAttribute("data-theme", theme);
  updateThemeButton(theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const next = current === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("exammark_theme", next);
  updateThemeButton(next);
}

function updateThemeButton(theme) {
  document.getElementById("themeIcon").textContent = theme === "dark" ? "☀️" : "🌙";
  document.getElementById("themeText").textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
}

// ============================================================
// EXAMS
// ============================================================

function createExam() {
  if (!isAdmin) return;
  const name = document.getElementById("examName").value.trim();
  const date = document.getElementById("examDate").value;
  const subject = document.getElementById("examSubject").value.trim() || "General";
  const passMark = Number(document.getElementById("examPassMark").value) || settings.defaultPassMark;

  if (!name || !date) return showToast("Please fill name and date", "error");

  db.ref("exams").push({ name, subject, date, passMark })
    .then(() => {
      document.getElementById("examForm").reset();
      document.getElementById("examPassMark").value = settings.defaultPassMark;
      showToast(`Examination "${name}" created`, "success");
    })
    .catch(err => showToast("Error: " + err.message, "error"));
}

function deleteExam(id) {
  if (!isAdmin) return;
  const exam = exams.find(e => e.id === id);
  if (!exam) return;
  if (!confirm(`Delete "${exam.name}" and all its results?`)) return;

  db.ref("exams/" + id).remove();
  results.filter(r => r.examId === id).forEach(r => db.ref("results/" + r.id).remove());
  showToast("Examination deleted", "success");
}

function renameExam(id) {
  if (!isAdmin) return;
  const exam = exams.find(e => e.id === id);
  if (!exam) return;
  const newName = prompt("New examination name:", exam.name);
  if (newName === null || !newName.trim()) return;

  db.ref("exams/" + id).update({ name: newName.trim() })
    .then(() => showToast("Examination renamed", "success"))
    .catch(err => showToast(err.message, "error"));
}

function displayExams() {
  const tbody = document.getElementById("examTableBody");
  tbody.innerHTML = "";

  if (exams.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">No examinations yet</td></tr>`;
    return;
  }

  const sorted = [...exams].sort((a, b) => b.date.localeCompare(a.date));
  sorted.forEach(exam => {
    const count = results.filter(r => r.examId === exam.id).length;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${esc(exam.name)}</strong></td>
      <td>${esc(exam.subject || "—")}</td>
      <td>${exam.date}</td>
      <td>${exam.passMark}%</td>
      <td>${count}</td>
      <td class="admin-only">
        <button class="btn btn-sm secondary" onclick="renameExam('${exam.id}')">Rename</button>
        <button class="btn btn-sm danger" onclick="deleteExam('${exam.id}')">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });
  document.getElementById("examCount").textContent = `${exams.length} exam${exams.length !== 1 ? "s" : ""}`;
}

function populateExamSelectors() {
  ["examSelector", "statsExamSelector", "compareA", "compareB"].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const current = sel.value;
    sel.innerHTML = "";
    if (exams.length === 0) {
      sel.innerHTML = `<option value="">No examinations</option>`;
      return;
    }
    exams.forEach(exam => {
      const opt = document.createElement("option");
      opt.value = exam.id;
      opt.textContent = `${exam.name} (${exam.date})`;
      sel.appendChild(opt);
    });
    if (current && exams.some(e => e.id === current)) sel.value = current;
  });
}

// ============================================================
// RESULTS
// ============================================================

function saveResult() {
  if (!isAdmin) return;
  const examId = document.getElementById("examSelector").value;
  if (!examId) return showToast("Select an examination first", "error");

  const studentId = document.getElementById("studentId").value.trim();
  const name = document.getElementById("studentName").value.trim();
  const section = document.getElementById("studentSection").value.trim();
  const score = Number(document.getElementById("studentScore").value);

  if (!studentId || !name || !section) return showToast("Please fill all required fields", "error");
  if (isNaN(score) || score < 0 || score > 100) return showToast("Score must be 0–100", "error");

  const duplicate = results.some(r =>
    r.examId === examId && r.studentId.toLowerCase() === studentId.toLowerCase() && r.id !== editingResultId
  );
  if (duplicate) return showToast("This Student ID already exists in this exam", "error");

  const data = { examId, studentId, name, section, score };

  if (editingResultId) {
    db.ref("results/" + editingResultId).update(data)
      .then(() => { showToast("Result updated", "success"); cancelEdit(); })
      .catch(err => showToast(err.message, "error"));
  } else {
    db.ref("results").push(data)
      .then(() => { showToast("Result added", "success"); document.getElementById("resultForm").reset(); })
      .catch(err => showToast(err.message, "error"));
  }
}

function editResult(id) {
  if (!isAdmin) return;
  const r = results.find(x => x.id === id);
  if (!r) return;
  document.getElementById("examSelector").value = r.examId;
  document.getElementById("studentId").value = r.studentId;
  document.getElementById("studentName").value = r.name;
  document.getElementById("studentSection").value = r.section;
  document.getElementById("studentScore").value = r.score;
  editingResultId = id;
  document.getElementById("submitResultBtn").textContent = "Update Result";
  document.getElementById("cancelEditBtn").hidden = false;
  document.getElementById("formTitle").textContent = "Edit Student Result";
  document.getElementById("resultForm").scrollIntoView({ behavior: "smooth" });
}

function cancelEdit() {
  editingResultId = null;
  document.getElementById("resultForm").reset();
  document.getElementById("submitResultBtn").textContent = "Add Result";
  document.getElementById("cancelEditBtn").hidden = true;
  document.getElementById("formTitle").textContent = "Add Student Result";
}

function deleteResult(id) {
  if (!isAdmin) return;
  const r = results.find(x => x.id === id);
  if (!r) return;
  if (!confirm(`Delete result of ${r.name}?`)) return;
  db.ref("results/" + id).remove()
    .then(() => showToast("Result deleted", "success"))
    .catch(err => showToast(err.message, "error"));
}

function displayResults() {
  const tbody = document.getElementById("resultsTableBody");
  tbody.innerHTML = "";
  const examId = document.getElementById("examSelector").value;
  if (!examId) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-muted)">Select an examination</td></tr>`;
    return;
  }

  let list = results.filter(r => r.examId === examId);
  const search = document.getElementById("searchInput").value.toLowerCase().trim();
  if (search) list = list.filter(r => r.name.toLowerCase().includes(search) || r.studentId.toLowerCase().includes(search));
  const section = document.getElementById("sectionFilter").value;
  if (section) list = list.filter(r => r.section === section);

  const ranked = [...list].sort((a, b) => b.score - a.score);
  const rankMap = {};
  let currentRank = 1;
  ranked.forEach((r, i) => {
    if (i > 0 && ranked[i - 1].score === r.score) rankMap[r.id] = rankMap[ranked[i - 1].id];
    else rankMap[r.id] = currentRank;
    currentRank = i + 2;
  });

  const sortBy = document.getElementById("sortBy").value;
  if (sortBy === "rank") list.sort((a, b) => b.score - a.score);
  else if (sortBy === "score-asc") list.sort((a, b) => a.score - b.score);
  else if (sortBy === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  else if (sortBy === "id") list.sort((a, b) => a.studentId.localeCompare(b.studentId));

  const exam = exams.find(e => e.id === examId);
  const passMark = exam ? exam.passMark : settings.defaultPassMark;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-muted)">No results found</td></tr>`;
  } else {
    list.forEach(r => {
      const rank = rankMap[r.id];
      const grade = getGrade(r.score);
      const passed = r.score >= passMark;
      const rankClass = rank === 1 ? "rank-1" : rank === 2 ? "rank-2" : rank === 3 ? "rank-3" : "";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><span class="rank-badge ${rankClass}">${rank}</span></td>
        <td>${esc(r.studentId)}</td>
        <td>${esc(r.name)}</td>
        <td>${esc(r.section)}</td>
        <td><strong>${r.score}</strong></td>
        <td><span class="grade-badge" style="background:${grade.color}22;color:${grade.color}">${grade.label}</span></td>
        <td><span class="status-badge ${passed ? "status-passed" : "status-failed"}">${passed ? "Passed" : "Failed"}</span></td>
        <td class="admin-only">
          <button class="btn btn-sm secondary" onclick="editResult('${r.id}')">Edit</button>
          <button class="btn btn-sm danger" onclick="deleteResult('${r.id}')">Delete</button>
        </td>`;
      tbody.appendChild(tr);
    });
  }
  updateSectionFilter(examId);
  updateActiveExamBadge();
}

function updateSectionFilter(examId) {
  const filter = document.getElementById("sectionFilter");
  const current = filter.value;
  const sections = [...new Set(results.filter(r => r.examId === examId).map(r => r.section))].sort();
  filter.innerHTML = `<option value="">All Sections</option>`;
  sections.forEach(s => {
    const opt = document.createElement("option");
    opt.value = s; opt.textContent = s;
    filter.appendChild(opt);
  });
  if (sections.includes(current)) filter.value = current;
}

function updateActiveExamBadge() {
  const examId = document.getElementById("examSelector").value;
  const exam = exams.find(e => e.id === examId);
  document.getElementById("activeExamBadge").textContent = exam ? exam.name : "No exam selected";
}

function clearCurrentExamResults() {
  if (!isAdmin) return;
  const examId = document.getElementById("examSelector").value;
  if (!examId) return;
  const exam = exams.find(e => e.id === examId);
  if (!confirm(`Clear ALL results for "${exam?.name}"?`)) return;
  results.filter(r => r.examId === examId).forEach(r => db.ref("results/" + r.id).remove());
  showToast("Results cleared", "success");
}

// ============================================================
// HELPERS
// ============================================================

function getGrade(score) {
  for (const g of settings.gradeScale) if (score >= g.min) return g;
  return settings.gradeScale[settings.gradeScale.length - 1];
}

function calcStats(scores) {
  if (!scores.length) return { count: 0, avg: null, median: null, std: null, high: null, low: null };
  const sorted = [...scores].sort((a, b) => a - b);
  const sum = scores.reduce((a, b) => a + b, 0);
  const avg = sum / scores.length;
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const variance = scores.reduce((acc, s) => acc + Math.pow(s - avg, 2), 0) / scores.length;
  return { count: scores.length, avg, median, std: Math.sqrt(variance), high: Math.max(...scores), low: Math.min(...scores) };
}

function updateDashboard() {
  document.getElementById("dashExams").textContent = exams.length;
  document.getElementById("dashStudents").textContent = results.length;
  if (results.length === 0) {
    document.getElementById("dashAverage").textContent = "—";
    document.getElementById("dashPassRate").textContent = "—";
  } else {
    const scores = results.map(r => r.score);
    document.getElementById("dashAverage").textContent = (scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1);
    let passed = 0;
    results.forEach(r => {
      const exam = exams.find(e => e.id === r.examId);
      if (r.score >= (exam ? exam.passMark : settings.defaultPassMark)) passed++;
    });
    document.getElementById("dashPassRate").textContent = ((passed/results.length)*100).toFixed(1) + "%";
  }

  const recent = [...exams].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  const list = document.getElementById("recentExamsList");
  if (recent.length === 0) list.innerHTML = `<p class="list-empty">No examinations yet</p>`;
  else list.innerHTML = recent.map(e => {
    const count = results.filter(r => r.examId === e.id).length;
    return `<div style="padding:8px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between">
      <span><strong>${esc(e.name)}</strong> <small style="color:var(--text-muted)">${e.date}</small></span>
      <span>${count} result${count!==1?"s":""}</span></div>`;
  }).join("");

  const examId = document.getElementById("examSelector")?.value;
  const qs = document.getElementById("quickStats");
  if (!examId) { qs.innerHTML = `<p>Select an examination</p>`; return; }
  const examResults = results.filter(r => r.examId === examId);
  const exam = exams.find(e => e.id === examId);
  if (examResults.length === 0) { qs.innerHTML = `<p>No results yet</p>`; return; }
  const scores = examResults.map(r => r.score);
  const stats = calcStats(scores);
  const passed = examResults.filter(r => r.score >= exam.passMark).length;
  qs.innerHTML = `<p><strong>${esc(exam.name)}</strong></p>
    <p>Students: ${stats.count}</p><p>Average: ${stats.avg.toFixed(2)}</p>
    <p>Highest: ${stats.high} | Lowest: ${stats.low}</p>
    <p>Pass Rate: ${((passed/stats.count)*100).toFixed(1)}% (${passed}/${stats.count})</p>`;
}

function updateStatistics() {
  const examId = document.getElementById("statsExamSelector").value;
  const examResults = results.filter(r => r.examId === examId);
  const exam = exams.find(e => e.id === examId);
  const passMark = exam ? exam.passMark : settings.defaultPassMark;

  if (examResults.length === 0) {
    ["statCount","statAvg","statMedian","statStd","statHigh","statLow","statPassed","statFailed","statPassRate"]
      .forEach(id => document.getElementById(id).textContent = (id.includes("Count")||id.includes("Passed")||id.includes("Failed")) ? "0" : "—");
    updateCharts([]);
    document.getElementById("sectionPerformance").innerHTML = `<p class="list-empty">No data</p>`;
    return;
  }

  const scores = examResults.map(r => r.score);
  const stats = calcStats(scores);
  const passed = examResults.filter(r => r.score >= passMark).length;
  document.getElementById("statCount").textContent = stats.count;
  document.getElementById("statAvg").textContent = stats.avg.toFixed(2);
  document.getElementById("statMedian").textContent = stats.median.toFixed(2);
  document.getElementById("statStd").textContent = stats.std.toFixed(2);
  document.getElementById("statHigh").textContent = stats.high;
  document.getElementById("statLow").textContent = stats.low;
  document.getElementById("statPassed").textContent = passed;
  document.getElementById("statFailed").textContent = stats.count - passed;
  document.getElementById("statPassRate").textContent = ((passed/stats.count)*100).toFixed(1) + "%";
  updateCharts(scores);
  updateSectionPerformance(examResults, passMark);
}

function updateCharts(scores) {
  const ranges = [
    { label: "90–100", min: 90, max: 100 }, { label: "80–89", min: 80, max: 89 },
    { label: "75–79", min: 75, max: 79 }, { label: "60–74", min: 60, max: 74 },
    { label: "0–59", min: 0, max: 59 }
  ];
  const distData = ranges.map(r => scores.filter(s => s >= r.min && s <= r.max).length);
  if (distChart) distChart.destroy();
  distChart = new Chart(document.getElementById("distChart").getContext("2d"), {
    type: "bar",
    data: { labels: ranges.map(r => r.label), datasets: [{ label: "Students", data: distData, backgroundColor: ["#10b981","#34d399","#60a5fa","#fbbf24","#f87171"], borderRadius: 6 }] },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
  });

  const gradeCounts = {};
  settings.gradeScale.forEach(g => gradeCounts[g.label] = 0);
  scores.forEach(s => gradeCounts[getGrade(s).label]++);
  if (gradeChart) gradeChart.destroy();
  gradeChart = new Chart(document.getElementById("gradeChart").getContext("2d"), {
    type: "doughnut",
    data: { labels: Object.keys(gradeCounts), datasets: [{ data: Object.values(gradeCounts), backgroundColor: settings.gradeScale.map(g => g.color), borderWidth: 0 }] },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } }
  });
}

function updateSectionPerformance(examResults, passMark) {
  const sections = {};
  examResults.forEach(r => { if (!sections[r.section]) sections[r.section] = []; sections[r.section].push(r.score); });
  const container = document.getElementById("sectionPerformance");
  if (!Object.keys(sections).length) { container.innerHTML = `<p class="list-empty">No data</p>`; return; }
  let html = `<div class="table-wrap"><table><thead><tr><th>Section</th><th>Students</th><th>Average</th><th>Pass Rate</th></tr></thead><tbody>`;
  Object.entries(sections).sort((a,b)=>a[0].localeCompare(b[0])).forEach(([sec, scores]) => {
    const avg = scores.reduce((a,b)=>a+b,0)/scores.length;
    const rate = (scores.filter(s=>s>=passMark).length / scores.length * 100).toFixed(1);
    html += `<tr><td><strong>${esc(sec)}</strong></td><td>${scores.length}</td><td>${avg.toFixed(2)}</td><td>${rate}%</td></tr>`;
  });
  html += `</tbody></table></div>`;
  container.innerHTML = html;
}

function runComparison() {
  const idA = document.getElementById("compareA").value;
  const idB = document.getElementById("compareB").value;
  if (!idA || !idB) return showToast("Select two examinations", "error");
  if (idA === idB) return showToast("Choose two different exams", "error");

  const examA = exams.find(e => e.id === idA);
  const examB = exams.find(e => e.id === idB);
  const resA = results.filter(r => r.examId === idA);
  const resB = results.filter(r => r.examId === idB);
  const statsA = calcStats(resA.map(r => r.score));
  const statsB = calcStats(resB.map(r => r.score));

  document.getElementById("compareStats").innerHTML = `
    <div class="stat-card"><div><p class="stat-label">${esc(examA.name)}</p><h3>${statsA.count} students</h3><p>Avg: ${statsA.avg?.toFixed(2)??"—"}</p></div></div>
    <div class="stat-card"><div><p class="stat-label">${esc(examB.name)}</p><h3>${statsB.count} students</h3><p>Avg: ${statsB.avg?.toFixed(2)??"—"}</p></div></div>`;

  const mapA = {};
  resA.forEach(r => mapA[r.studentId.toLowerCase()] = r);
  const common = [];
  resB.forEach(r => {
    const key = r.studentId.toLowerCase();
    if (mapA[key]) common.push({ studentId: r.studentId, name: r.name, scoreA: mapA[key].score, scoreB: r.score, diff: r.score - mapA[key].score });
  });

  const tbody = document.getElementById("compareTableBody");
  tbody.innerHTML = "";
  if (!common.length) tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">No common students</td></tr>`;
  else {
    common.sort((a,b)=>b.diff-a.diff);
    common.forEach(c => {
      const cls = c.diff > 0 ? "change-up" : c.diff < 0 ? "change-down" : "change-same";
      const sign = c.diff > 0 ? "+" : "";
      tbody.innerHTML += `<tr><td>${esc(c.studentId)}</td><td>${esc(c.name)}</td><td>${c.scoreA}</td><td>${c.scoreB}</td><td class="${cls}">${sign}${c.diff.toFixed(1)}</td></tr>`;
    });
  }
  document.getElementById("compareResults").classList.remove("hidden");
}

function renderGradeScaleEditor() {
  const container = document.getElementById("gradeScaleEditor");
  container.innerHTML = settings.gradeScale.map((g,i) => `
    <div class="form-grid" style="margin-bottom:12px;align-items:end">
      <div class="form-group"><label>Min Score</label><input type="number" class="grade-min" data-i="${i}" value="${g.min}" min="0" max="100" /></div>
      <div class="form-group"><label>Label</label><input type="text" class="grade-label" data-i="${i}" value="${esc(g.label)}" /></div>
      <div class="form-group"><label>Color</label><input type="color" class="grade-color" data-i="${i}" value="${g.color}" /></div>
    </div>`).join("");
  document.getElementById("defaultPassMark").value = settings.defaultPassMark;
}

function saveGradeScale() {
  if (!isAdmin) return;
  const mins = document.querySelectorAll(".grade-min");
  const labels = document.querySelectorAll(".grade-label");
  const colors = document.querySelectorAll(".grade-color");
  const newScale = [];
  for (let i=0; i<mins.length; i++) newScale.push({ min: Number(mins[i].value), label: labels[i].value.trim()||"Grade", color: colors[i].value });
  newScale.sort((a,b)=>b.min-a.min);
  settings.gradeScale = newScale;
  db.ref("settings").update({ gradeScale: newScale }).then(() => showToast("Grade scale saved", "success")).catch(err => showToast(err.message, "error"));
}

function saveDefaultPassMark() {
  if (!isAdmin) return;
  const val = Number(document.getElementById("defaultPassMark").value);
  if (isNaN(val) || val < 0 || val > 100) return showToast("Invalid pass mark", "error");
  settings.defaultPassMark = val;
  db.ref("settings").update({ defaultPassMark: val }).then(() => showToast("Default pass mark saved", "success")).catch(err => showToast(err.message, "error"));
}


function exportJSON() {
  if (!isAdmin) return showToast("Admin only", "error");
  const data = { exams, results, settings, exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `exammark-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Backup exported", "success");
}

function importJSON(e) {
  if (!isAdmin) return showToast("Admin only", "error");
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!data.exams || !data.results) throw new Error("Invalid backup file");
      if (!confirm("This will overwrite all current data. Continue?")) return;

      // Clear existing
      db.ref("exams").remove();
      db.ref("results").remove();

      // Write new data
      const examUpdates = {};
      data.exams.forEach(ex => {
        const id = ex.id || db.ref("exams").push().key;
        const { id: _, ...rest } = ex;
        examUpdates[id] = rest;
      });
      db.ref("exams").update(examUpdates);

      const resultUpdates = {};
      data.results.forEach(r => {
        const id = r.id || db.ref("results").push().key;
        const { id: _, ...rest } = r;
        resultUpdates[id] = rest;
      });
      db.ref("results").update(resultUpdates);

      if (data.settings) db.ref("settings").update(data.settings);

      showToast("Backup imported successfully", "success");
    } catch (err) {
      showToast("Import failed: " + err.message, "error");
    }
    e.target.value = "";
  };
  reader.readAsText(file);
}

function exportCSV() {
  const examId = document.getElementById("examSelector").value;
  let data = results;
  let filename = "all-results.csv";
  if (examId) {
    data = results.filter(r => r.examId === examId);
    const exam = exams.find(e => e.id === examId);
    filename = `${(exam?.name||"exam").replace(/[^a-z0-9]/gi,"_")}_results.csv`;
  }
  if (!data.length) return showToast("No results to export", "warning");

  const headers = ["Student ID","Name","Section","Score","Grade","Status","Exam"];
  const rows = data.map(r => {
    const exam = exams.find(e => e.id === r.examId);
    const pm = exam ? exam.passMark : settings.defaultPassMark;
    return [r.studentId, r.name, r.section, r.score, getGrade(r.score).label, r.score >= pm ? "Passed" : "Failed", exam?.name||""];
  });
  let csv = headers.join(",") + "\n";
  rows.forEach(row => csv += row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",") + "\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
  showToast("CSV exported", "success");
}

function resetSystem() {
  if (!isAdmin) return;
  if (!confirm("Delete ALL examinations and results?")) return;
  if (!confirm("Are you absolutely sure?")) return;
  db.ref("exams").remove();
  db.ref("results").remove();
  showToast("System reset complete", "success");
}

function renderAccountInfo() {
  const box = document.getElementById("accountInfo");
  if (!box) return;
  if (currentUser) {
    box.innerHTML = `
      <p><strong>Name:</strong> ${esc(currentUser.displayName || "—")}</p>
      <p><strong>Email:</strong> ${esc(currentUser.email || "—")}</p>
      <p><strong>Role:</strong> ${isAdmin ? "Administrator" : "User"}</p>
      <p style="margin-top:12px;color:var(--text-muted);font-size:0.9rem;">You are securely logged in via Firebase Authentication.</p>
    `;
  } else {
    box.innerHTML = `<p>You are currently browsing as <strong>Guest</strong>.</p>
      <p style="color:var(--text-muted);">Login to save your session and access more features.</p>`;
  }
}

function updateTopPerformers() {
  const box = document.getElementById("topPerformers");
  if (!box) return;
  const examId = document.getElementById("examSelector")?.value;
  if (!examId) {
    box.innerHTML = `<p class="list-empty">Select an examination to see top students</p>`;
    return;
  }
  const list = results.filter(r => r.examId === examId).sort((a,b) => b.score - a.score).slice(0, 5);
  if (list.length === 0) {
    box.innerHTML = `<p class="list-empty">No results yet</p>`;
    return;
  }
  box.innerHTML = list.map((r, i) => {
    const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i+1}`;
    return `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
      <span>${medal} <strong>${esc(r.name)}</strong> <small style="color:var(--text-muted)">${esc(r.section)}</small></span>
      <strong>${r.score}</strong>
    </div>`;
  }).join("");
}

function updateLastUpdated() {
  const el = document.getElementById("lastUpdated");
  if (el) {
    const now = new Date();
    el.innerHTML = `Last updated: ${now.toLocaleTimeString()} <span class="loading-spinner" style="display:none" id="dataSpinner"></span>`;
  }
}

function renderAll() {
  updateLastUpdated();
  updateTopPerformers();

  displayExams();
  populateExamSelectors();
  displayResults();
  updateDashboard();
  updateStatistics();
  updateActiveExamBadge();
}

function esc(str) {
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

window.renameExam = renameExam;
window.deleteExam = deleteExam;
window.editResult = editResult;
window.deleteResult = deleteResult;
