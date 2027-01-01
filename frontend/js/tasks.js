/* =========================================================
   BuildTrack - Tasks page
   Add, edit, delete, search and filter tasks.
   Each task belongs to a project from the Projects page: it stores
   the project's ID, like a foreign key in a database table.
   Tasks are saved in localStorage under TASKS_KEY.
   Helpers (loadData, escapeHtml, showError...) come from common.js.
   ========================================================= */

/* ---------- Page state ---------- */
let tasks = loadData(TASKS_KEY, SEED_TASKS);
const projects = loadData(PROJECTS_KEY, SEED_PROJECTS); // read-only on this page
let editingId = null; // null = adding a new task, otherwise the ID being edited

/* ---------- Page elements ---------- */
const tableBody = document.getElementById("tableBody");
const searchInput = document.getElementById("search");
const statusFilter = document.getElementById("statusFilter");
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modalTitle");
const form = document.getElementById("taskForm");

// The form inputs, keyed by the same names as the task's properties
const fields = {
    title: document.getElementById("title"),
    project: document.getElementById("project"),
    assignee: document.getElementById("assignee"),
    due: document.getElementById("due"),
    status: document.getElementById("status")
};

/* ---------- Helpers ---------- */

// Find a project by its ID (returns undefined if it doesn't exist,
// much like a Map.get() returning null in Java)
function findProject(id) {
    return projects.find(function (p) { return p.id === id; });
}

// Fill the Project dropdown from the saved projects
function fillProjectOptions() {
    let html = '<option value="">Choose a project</option>';
    projects.forEach(function (p) {
        html += '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + "</option>";
    });
    fields.project.innerHTML = html;
}

// A task is overdue if its due date has passed and it isn't completed yet
function isOverdue(task) {
    return task.status !== "Completed" && task.due < todayIso();
}

// One table row as HTML. Every value typed by a user goes through escapeHtml.
function taskRow(t) {
    const project = findProject(t.project);
    const projectCell = project
        ? escapeHtml(project.name)
        : '<span class="missing-project">(project removed)</span>';
    const overdue = isOverdue(t)
        ? '<span class="badge badge-danger overdue-badge">Overdue</span>'
        : "";

    return (
        "<tr>" +
            "<td>" + escapeHtml(t.id) + "</td>" +
            "<td><strong>" + escapeHtml(t.title) + "</strong></td>" +
            "<td>" + projectCell + "</td>" +
            "<td>" + escapeHtml(t.assignee) + "</td>" +
            "<td>" + formatDate(t.due) + overdue + "</td>" +
            "<td>" + statusBadge(t.status) + "</td>" +
            '<td class="actions">' +
                '<button type="button" class="btn btn-edit" data-id="' + escapeHtml(t.id) + '">Edit</button>' +
                '<button type="button" class="btn btn-delete" data-id="' + escapeHtml(t.id) + '">Delete</button>' +
            "</td>" +
        "</tr>"
    );
}

/* ---------- Draw the table and summary cards ---------- */
function render() {
    const term = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    const visible = tasks.filter(function (t) {
        const project = findProject(t.project);
        const projectName = project ? project.name.toLowerCase() : "";
        const matchesText =
            t.title.toLowerCase().includes(term) ||
            t.assignee.toLowerCase().includes(term) ||
            projectName.includes(term);
        const matchesStatus = status === "" || t.status === status;
        return matchesText && matchesStatus;
    });

    if (visible.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="empty">No tasks found.</td></tr>';
    } else {
        tableBody.innerHTML = visible.map(taskRow).join("");
    }

    // The summary cards always count every task, not just the filtered ones
    function count(s) {
        return tasks.filter(function (t) { return t.status === s; }).length;
    }
    document.getElementById("totalCount").textContent = tasks.length;
    document.getElementById("pendingCount").textContent = count("Pending");
    document.getElementById("progressCount").textContent = count("In Progress");
    document.getElementById("completedCount").textContent = count("Completed");
}

/* ---------- Open the form for adding (task = null) or editing ---------- */
function openForm(task) {
    form.reset();
    clearErrors(form);
    fillProjectOptions();

    if (task) {
        editingId = task.id;
        modalTitle.textContent = "Edit Task";
        Object.keys(fields).forEach(function (key) {
            fields[key].value = task[key];
        });
    } else {
        editingId = null;
        modalTitle.textContent = "Add Task";
    }
    openModal(modal);
}

/* ---------- Check the form. Returns true if everything is valid. ---------- */
function validate() {
    clearErrors(form);
    let ok = true;

    const title = fields.title.value.trim();
    const assignee = fields.assignee.value.trim();
    const due = fields.due.value;
    const project = findProject(fields.project.value);

    if (title.length < 3) {
        showError(fields.title, "Describe the task (at least 3 characters).");
        ok = false;
    }
    if (!project) {
        showError(fields.project, "Choose the project this task belongs to.");
        ok = false;
    }

    // Letters, spaces, dots, apostrophes and hyphens, e.g. "Ama O'Neil-Mensah"
    if (!/^[A-Za-z][A-Za-z .'-]+$/.test(assignee)) {
        showError(fields.assignee, "Enter the staff member's name (letters only).");
        ok = false;
    }

    // The due date is required and can't be after the project's deadline
    if (!due) {
        showError(fields.due, "Choose a due date.");
        ok = false;
    } else if (project && due > project.deadline) {
        showError(fields.due, "Due date is after the project deadline (" + formatDate(project.deadline) + ").");
        ok = false;
    }

    return ok;
}

/* ---------- Save (add or update) ---------- */
form.addEventListener("submit", function (e) {
    e.preventDefault(); // stop the browser reloading the page
    if (!validate()) return;

    const data = {
        title: fields.title.value.trim(),
        project: fields.project.value,
        assignee: fields.assignee.value.trim(),
        due: fields.due.value,
        status: fields.status.value
    };

    if (editingId) {
        const index = tasks.findIndex(function (t) { return t.id === editingId; });
        tasks[index] = Object.assign({ id: editingId }, data); // keep the same ID
        showToast("Task updated");
    } else {
        tasks.push(Object.assign({ id: nextId(tasks, "TSK") }, data));
        showToast("Task added");
    }

    saveData(TASKS_KEY, tasks);
    closeModal(modal);
    render();
});

/* ---------- Delete ---------- */
function deleteTask(task) {
    if (!confirm('Delete task "' + task.title + '"?')) return;

    tasks = tasks.filter(function (t) { return t.id !== task.id; });
    saveData(TASKS_KEY, tasks);
    render();
    showToast("Task deleted");
}

/* ---------- Edit and Delete buttons (one listener for the whole table) ---------- */
tableBody.addEventListener("click", function (e) {
    const button = e.target.closest("button[data-id]");
    if (!button) return;

    const task = tasks.find(function (t) { return t.id === button.dataset.id; });
    if (!task) return;

    if (button.classList.contains("btn-edit")) openForm(task);
    if (button.classList.contains("btn-delete")) deleteTask(task);
});

/* ---------- Other events ---------- */
document.getElementById("addBtn").addEventListener("click", function () { openForm(null); });
searchInput.addEventListener("input", render);
statusFilter.addEventListener("change", render);
setupModal(modal);

render(); // first draw when the page loads
