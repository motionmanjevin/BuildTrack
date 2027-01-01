/* =========================================================
   BuildTrack - shared helpers for the Projects and Tasks pages
   (data storage, safe HTML, dates, modals, form errors, toast)

   Load this file BEFORE the page's own script, e.g.
     <script src="js/common.js"></script>
     <script src="js/projects.js"></script>
   Functions declared here become global, so the page script
   can call them (a bit like static methods in a Java utility class).
   ========================================================= */

/* ---------- Storage keys (one place, so both pages agree) ---------- */
const PROJECTS_KEY = "bt_projects";
const TASKS_KEY = "bt_tasks";

/* ---------- Data storage (localStorage) ---------- */

// Read a list from localStorage. If nothing is saved yet (first visit),
// save and return the seed data so the tables are not empty.
function loadData(key, seed) {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn("Could not read " + key + " from storage", e);
  }
  saveData(key, seed);
  return seed;
}

// Save a list to localStorage. localStorage only stores strings,
// so the array is turned into JSON text first.
function saveData(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    console.warn("Could not save " + key, e);
  }
}

// Build the next ID from the highest existing number,
// e.g. nextId(projects, "PRJ") -> "PRJ-004"
function nextId(list, prefix) {
  let max = 0;
  list.forEach(function (item) {
    const num = parseInt(item.id.split("-")[1], 10);
    if (num > max) max = num;
  });
  return prefix + "-" + String(max + 1).padStart(3, "0");
}

/* ---------- Safety: never put raw user text into innerHTML ---------- */
// Turns characters like < > & " into harmless entities, so text such as
// "<script>" is shown on screen instead of being run by the browser.
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ---------- Dates ---------- */
// Dates are stored as "YYYY-MM-DD" text. In that format, comparing two
// strings with < or > gives the same answer as comparing the dates.

// Today's date as "YYYY-MM-DD" in the user's own time zone
function todayIso() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

// "2027-01-11" -> "11 Jan 2027"
function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/* ---------- Modal (the pop-up Add/Edit form) ---------- */
function openModal(overlay) {
  overlay.classList.add("open");
  const firstInput = overlay.querySelector("input, select");
  if (firstInput) firstInput.focus();
}

function closeModal(overlay) {
  overlay.classList.remove("open");
}

// Close on the X button, on a click outside the box, or on the Esc key.
function setupModal(overlay) {
  overlay.querySelector(".close-btn").addEventListener("click", function () {
    closeModal(overlay);
  });
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) closeModal(overlay);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && overlay.classList.contains("open")) closeModal(overlay);
  });
}

/* ---------- Form errors (shown under each field) ---------- */
// Each input sits in a .form-group that also holds an empty <p class="error">.
function showError(input, message) {
  input.classList.add("invalid");
  input.closest(".form-group").querySelector(".error").textContent = message;
}

function clearErrors(form) {
  form.querySelectorAll(".invalid").forEach(function (el) { el.classList.remove("invalid"); });
  form.querySelectorAll(".error").forEach(function (el) { el.textContent = ""; });
}

/* ---------- Toast (short message in the corner) ---------- */
let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message; // textContent is always safe: no HTML is parsed
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2500);
}

/* ---------- Status badge (pill) ---------- */
// Returns the HTML for a coloured pill. The status text is escaped.
function statusBadge(status) {
  const classes = {
    "Completed": "badge-success",
    "In Progress": "badge-info",
    "Pending": "badge-pending",
    "On Hold": "badge-danger"
  };
  return '<span class="badge ' + (classes[status] || "badge-info") + '">' + escapeHtml(status) + "</span>";
}

/* ---------- Seed data (used only the first time the app opens) ---------- */
// Tasks store their project's ID (like a foreign key), not its name,
// so renaming a project does not break its tasks.
const SEED_PROJECTS = [
  { id: "PRJ-001", name: "Adum Office Complex", location: "Kumasi", start: "2026-09-01", deadline: "2027-03-30", progress: 65, status: "In Progress" },
  { id: "PRJ-002", name: "Ayeduase Hostel Block", location: "Kumasi", start: "2026-06-15", deadline: "2026-12-15", progress: 100, status: "Completed" },
  { id: "PRJ-003", name: "Tema Warehouse", location: "Tema", start: "2026-11-10", deadline: "2027-06-30", progress: 20, status: "On Hold" }
];

const SEED_TASKS = [
  { id: "TSK-001", title: "Pour foundation slab", project: "PRJ-001", assignee: "Kwame Mensah", due: "2027-01-08", status: "In Progress" },
  { id: "TSK-002", title: "Order roofing sheets", project: "PRJ-003", assignee: "Ama Owusu", due: "2026-12-20", status: "Pending" },
  { id: "TSK-003", title: "Final site inspection", project: "PRJ-002", assignee: "Kofi Boateng", due: "2026-12-14", status: "Completed" }
];
