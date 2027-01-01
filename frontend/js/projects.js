/* =========================================================
   BuildTrack - Projects page
   Add, edit, delete, search and filter projects.
   Projects are saved in localStorage under PROJECTS_KEY.
   Helpers (loadData, escapeHtml, showError...) come from common.js.
   ========================================================= */

/* ---------- Page state ---------- */
let projects = loadData(PROJECTS_KEY, SEED_PROJECTS); // the list of all projects
let editingId = null; // null = adding a new project, otherwise the ID being edited

/* ---------- Page elements ---------- */
const tableBody = document.getElementById("tableBody");
const searchInput = document.getElementById("search");
const statusFilter = document.getElementById("statusFilter");
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modalTitle");
const form = document.getElementById("projectForm");

// The form inputs, keyed by the same names as the project's properties,
// so a project can be copied into the form with one loop.
const fields = {
    name: document.getElementById("name"),
    location: document.getElementById("location"),
    start: document.getElementById("start"),
    deadline: document.getElementById("deadline"),
    progress: document.getElementById("progress"),
    status: document.getElementById("status")
};

/* ---------- Helpers ---------- */

// Tasks live on the Tasks page but we need them here for two rules:
// a project with tasks can't be deleted, and its deadline can't move
// before any of its tasks' due dates. Read fresh each time, in case
// the Tasks page changed them in another tab.
function tasksForProject(projectId) {
    const tasks = loadData(TASKS_KEY, SEED_TASKS);
    return tasks.filter(function (t) { return t.project === projectId; });
}

// One table row as HTML. Every value typed by a user goes through escapeHtml.
function projectRow(p) {
    const progress = Number(p.progress); // a number, so safe to put in the style attribute
    return (
        "<tr>" +
            "<td>" + escapeHtml(p.id) + "</td>" +
            "<td><strong>" + escapeHtml(p.name) + "</strong></td>" +
            "<td>" + escapeHtml(p.location) + "</td>" +
            "<td>" + formatDate(p.start) + "</td>" +
            "<td>" + formatDate(p.deadline) + "</td>" +
            '<td><div class="progress">' +
                '<div class="progress-track"><div class="progress-fill" style="width:' + progress + '%"></div></div>' +
                "<span>" + progress + "%</span>" +
            "</div></td>" +
            "<td>" + statusBadge(p.status) + "</td>" +
            '<td class="actions">' +
                '<button type="button" class="btn btn-edit" data-id="' + escapeHtml(p.id) + '">Edit</button>' +
                '<button type="button" class="btn btn-delete" data-id="' + escapeHtml(p.id) + '">Delete</button>' +
            "</td>" +
        "</tr>"
    );
}

/* ---------- Draw the table and summary cards ---------- */
function render() {
    const term = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    // filter() works like Java's stream().filter(): it keeps the items
    // for which the function returns true.
    const visible = projects.filter(function (p) {
        const matchesText = p.name.toLowerCase().includes(term) || p.location.toLowerCase().includes(term);
        const matchesStatus = status === "" || p.status === status;
        return matchesText && matchesStatus;
    });

    if (visible.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="8" class="empty">No projects found.</td></tr>';
    } else {
        tableBody.innerHTML = visible.map(projectRow).join("");
    }

    // The summary cards always count every project, not just the filtered ones
    function count(s) {
        return projects.filter(function (p) { return p.status === s; }).length;
    }
    document.getElementById("totalCount").textContent = projects.length;
    document.getElementById("activeCount").textContent = count("In Progress");
    document.getElementById("completedCount").textContent = count("Completed");
}

/* ---------- Open the form for adding (project = null) or editing ---------- */
function openForm(project) {
    form.reset();
    clearErrors(form);

    if (project) {
        editingId = project.id;
        modalTitle.textContent = "Edit Project";
        Object.keys(fields).forEach(function (key) {
            fields[key].value = project[key];
        });
    } else {
        editingId = null;
        modalTitle.textContent = "Add Project";
        fields.progress.value = 0;
    }
    openModal(modal);
}

/* ---------- Check the form. Returns true if everything is valid. ---------- */
// Every rule is checked (not stopping at the first error) so the user
// sees all problems at once.
function validate() {
    clearErrors(form);
    let ok = true;

    const name = fields.name.value.trim();
    const location = fields.location.value.trim();
    const start = fields.start.value;
    const deadline = fields.deadline.value;

    // Required text fields
    if (name.length < 3) {
        showError(fields.name, "Enter a project name (at least 3 characters).");
        ok = false;
    }
    if (location === "") {
        showError(fields.location, "Enter the project location.");
        ok = false;
    }

    // Dates: both required, and the deadline must be after the start date
    if (!start) {
        showError(fields.start, "Choose a start date.");
        ok = false;
    }
    if (!deadline) {
        showError(fields.deadline, "Choose a deadline.");
        ok = false;
    } else if (start && deadline <= start) {
        showError(fields.deadline, "Deadline must be after the start date.");
        ok = false;
    } else if (editingId) {
        // When editing: the new deadline can't fall before any of this project's task due dates
        const lateTasks = tasksForProject(editingId).filter(function (t) { return t.due > deadline; });
        if (lateTasks.length > 0) {
            showError(fields.deadline, lateTasks.length + " task(s) are due after this date. Change their due dates first.");
            ok = false;
        }
    }

    // Progress: a whole number from 0 to 100, and Completed means 100%
    const progressText = fields.progress.value;
    const progress = Number(progressText);
    if (progressText === "" || !Number.isInteger(progress) || progress < 0 || progress > 100) {
        showError(fields.progress, "Progress must be a whole number from 0 to 100.");
        ok = false;
    } else if (fields.status.value === "Completed" && progress !== 100) {
        showError(fields.progress, "A completed project must be at 100%.");
        ok = false;
    }

    return ok;
}

/* ---------- Save (add or update) ---------- */
form.addEventListener("submit", function (e) {
    e.preventDefault(); // stop the browser reloading the page
    if (!validate()) return;

    const data = {
        name: fields.name.value.trim(),
        location: fields.location.value.trim(),
        start: fields.start.value,
        deadline: fields.deadline.value,
        progress: Number(fields.progress.value),
        status: fields.status.value
    };

    if (editingId) {
        const index = projects.findIndex(function (p) { return p.id === editingId; });
        projects[index] = Object.assign({ id: editingId }, data); // keep the same ID
        showToast("Project updated");
    } else {
        projects.push(Object.assign({ id: nextId(projects, "PRJ") }, data));
        showToast("Project added");
    }

    saveData(PROJECTS_KEY, projects);
    closeModal(modal);
    render();
});

/* ---------- Delete ---------- */
function deleteProject(project) {
    // Block the delete if tasks still belong to this project
    const linked = tasksForProject(project.id).length;
    if (linked > 0) {
        showToast("Can't delete: " + linked + " task(s) still belong to this project.");
        return;
    }
    if (!confirm('Delete project "' + project.name + '"?')) return;

    projects = projects.filter(function (p) { return p.id !== project.id; });
    saveData(PROJECTS_KEY, projects);
    render();
    showToast("Project deleted");
}

/* ---------- Edit and Delete buttons ---------- */
// One listener on the whole table instead of one per button ("event delegation").
// It keeps working after render() replaces the rows.
tableBody.addEventListener("click", function (e) {
    const button = e.target.closest("button[data-id]");
    if (!button) return;

    const project = projects.find(function (p) { return p.id === button.dataset.id; });
    if (!project) return;

    if (button.classList.contains("btn-edit")) openForm(project);
    if (button.classList.contains("btn-delete")) deleteProject(project);
});

/* ---------- Other events ---------- */
document.getElementById("addBtn").addEventListener("click", function () { openForm(null); });
searchInput.addEventListener("input", render);   // re-draw on every key press
statusFilter.addEventListener("change", render);
setupModal(modal);

render(); // first draw when the page loads
