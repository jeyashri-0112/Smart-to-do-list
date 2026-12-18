const STORAGE_KEY = "taskflow_tasks_v1";
const THEME_KEY = "taskflow_theme_v1";

const $ = (id) => document.getElementById(id);

const taskForm = $("taskForm");
const taskInput = $("taskInput");
const dueDateInput = $("dueDate");
const priorityInput = $("priority");
const taskList = $("taskList");
const emptyState = $("emptyState");
const formMessage = $("formMessage");

let tasks = loadTasks();
let activeFilter = "all";
let calendarCursor = new Date();
let selectedCalendarDate = dateKey(new Date());

// LOAD SAVED TASKS

function loadTasks() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    return Array.isArray(saved)
      ? saved.filter(t => t && typeof t.text === "string")
      : [];

  } catch {
    return [];
  }
}

// SAVE TASKS

function saveTasks() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(tasks)
  );
}

// FORMAT DATE

function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}

function prettyDate(value) {
  if (!value) return "No due date";

  const [y, m, d] = value.split("-").map(Number);

  return new Date(y, m - 1, d).toLocaleDateString(
    undefined,
    {
      month: "short",
      day: "numeric"
    }
  );
}

// FILTER AND SORT TASKS

function getVisibleTasks() {
  const today = dateKey(new Date());

  let visible = tasks.filter(task => {

    if (activeFilter === "today") {
      return task.dueDate === today;
    }

    if (activeFilter === "upcoming") {
      return task.dueDate &&
        task.dueDate > today &&
        !task.completed;
    }

    if (activeFilter === "completed") {
      return task.completed;
    }

    return true;
  });

  const sort = $("sortSelect").value;

  if (sort === "priority") {

    const rank = {
      high: 0,
      medium: 1,
      low: 2
    };

    visible.sort(
      (a, b) =>
        (rank[a.priority] ?? 1) -
        (rank[b.priority] ?? 1)
    );

  } else if (sort === "newest") {

    visible.sort(
      (a, b) => b.createdAt - a.createdAt
    );

  } else {

    visible.sort(
      (a, b) =>
        (a.dueDate || "9999-12-31").localeCompare(
          b.dueDate || "9999-12-31"
        )
    );
  }

  return visible;
}

// DISPLAY TASKS

function renderTasks() {

  const visible = getVisibleTasks();

  taskList.replaceChildren();

  $("visibleCount").textContent = visible.length;

  $("taskSectionTitle").firstChild.textContent = ({
    all: "All tasks ",
    today: "Today's tasks ",
    upcoming: "Upcoming tasks ",
    completed: "Completed tasks "
  })[activeFilter];

  visible.forEach(task => {

    const item = document.createElement("article");

    item.className =
      `task-item${task.completed ? " done" : ""}`;

    // CHECKBOX

    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = Boolean(task.completed);

    checkbox.setAttribute(
      "aria-label",
      `Mark ${task.text} as ${
        task.completed ? "pending" : "completed"
      }`
    );

    checkbox.addEventListener("change", () => {

      task.completed = checkbox.checked;

      saveTasks();
      render();

    });

    // TASK DETAILS

    const copy = document.createElement("div");

    copy.className = "task-copy";

    const name = document.createElement("span");

    name.className = "task-name";
    name.textContent = task.text;

    const meta = document.createElement("div");

    meta.className = "task-meta";

    const priority = document.createElement("span");

    priority.className =
      `priority ${
        ["low", "medium", "high"].includes(task.priority)
          ? task.priority
          : "medium"
      }`;

    priority.textContent =
      `${task.priority || "medium"} priority`;

    const date = document.createElement("span");

    date.textContent = `◷ ${prettyDate(task.dueDate)}`;

    meta.append(priority, date);

    copy.append(name, meta);

    // DELETE BUTTON

    const del = document.createElement("button");

    del.className = "delete-button";
    del.type = "button";
    del.textContent = "⌫";
    del.title = "Delete task";

    del.setAttribute(
      "aria-label",
      `Delete ${task.text}`
    );

    del.addEventListener("click", () => {

      tasks = tasks.filter(
        t => t.id !== task.id
      );

      saveTasks();
      render();

    });

    item.append(checkbox, copy, del);

    taskList.append(item);

  });

  emptyState.classList.toggle(
    "show",
    visible.length === 0
  );
}

// UPDATE STATISTICS

function renderStats() {

  const total = tasks.length;

  const completed = tasks.filter(
    t => t.completed
  ).length;

  const pending = total - completed;

  const percent = total
    ? Math.round(completed / total * 100)
    : 0;

  $("totalStat").textContent = total;

  $("completedStat").textContent = completed;

  $("pendingStat").textContent = pending;

  $("completionStat").textContent =
    `${percent}%`;

  // UPDATE CIRCULAR CHART

  $("donutPercent").textContent =
    `${percent}%`;

  $("donutChart").style.setProperty(
    "--progress",
    `${percent}%`
  );

  $("donutChart").setAttribute(
    "aria-label",
    `${percent} percent of tasks completed`
  );

  $("legendCompleted").textContent =
    completed;

  $("legendPending").textContent =
    pending;

  // MOTIVATIONAL MESSAGE

  $("encouragement").textContent =
    total === 0
      ? "Add your first task and get started. ✨"
      : percent === 100
      ? "Amazing! You've completed every task. 🎉"
      : `${completed} of ${total} tasks completed. Keep going! ✨`;

  // SIDEBAR COUNTS

  $("allCount").textContent = total;

  $("todayCount").textContent =
    tasks.filter(
      t => t.dueDate === dateKey(new Date())
    ).length;

}

// INTERACTIVE CALENDAR

function renderCalendar() {

  const year = calendarCursor.getFullYear();

  const month = calendarCursor.getMonth();

  $("calendarMonth").textContent =
    calendarCursor.toLocaleDateString(
      undefined,
      {
        month: "long",
        year: "numeric"
      }
    );

  const firstDay =
    new Date(year, month, 1).getDay();

  const daysInMonth =
    new Date(year, month + 1, 0).getDate();

  const prevMonthDays =
    new Date(year, month, 0).getDate();

  const cells = [];

  for (let i = 0; i < 42; i++) {

    let day;
    let date;
    let other = false;

    if (i < firstDay) {

      day = prevMonthDays - firstDay + i + 1;

      date = new Date(
        year,
        month - 1,
        day
      );

      other = true;

    } else if (i >= firstDay + daysInMonth) {

      day = i - firstDay - daysInMonth + 1;

      date = new Date(
        year,
        month + 1,
        day
      );

      other = true;

    } else {

      day = i - firstDay + 1;

      date = new Date(
        year,
        month,
        day
      );

    }

    const key = dateKey(date);

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = day;

    if (other) {
      button.classList.add("muted-day");
    }

    if (key === dateKey(new Date())) {
      button.classList.add("today");
    }

    if (key === selectedCalendarDate) {
      button.classList.add("selected");
    }

    if (tasks.some(t => t.dueDate === key)) {
      button.classList.add("has-task");
    }

    button.setAttribute(
      "aria-label",
      date.toDateString()
    );

    button.addEventListener("click", () => {

      selectedCalendarDate = key;

      calendarCursor = new Date(
        date.getFullYear(),
        date.getMonth(),
        1
      );

      renderCalendar();

      activeFilter = "date";

      $("taskSectionTitle").firstChild.textContent =
        `${prettyDate(key)} tasks `;

      const dayTasks = tasks.filter(
        t => t.dueDate === key
      );

      renderCustomDateTasks(dayTasks);

      document.querySelectorAll(".nav-link")
        .forEach(b => b.classList.remove("active"));

    });

    cells.push(button);

  }

  $("calendarDays").replaceChildren(...cells);

}

// DISPLAY TASKS FOR SELECTED DATE

function renderCustomDateTasks(dayTasks) {

  taskList.replaceChildren();

  $("visibleCount").textContent =
    dayTasks.length;

  dayTasks.forEach(task => {

    const item = document.createElement("article");

    item.className =
      `task-item${task.completed ? " done" : ""}`;

    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = Boolean(task.completed);

    checkbox.addEventListener("change", () => {

      task.completed = checkbox.checked;

      saveTasks();
      render();

    });

    const copy = document.createElement("div");

    copy.className = "task-copy";

    const name = document.createElement("span");

    name.className = "task-name";
    name.textContent = task.text;

    const meta = document.createElement("div");

    meta.className = "task-meta";

    const priority = document.createElement("span");

    priority.className = `priority ${task.priority}`;

    priority.textContent =
      `${task.priority} priority`;

    meta.append(priority);

    copy.append(name, meta);

    const del = document.createElement("button");

    del.className = "delete-button";
    del.textContent = "⌫";
    del.title = "Delete task";

    del.addEventListener("click", () => {

      tasks = tasks.filter(
        t => t.id !== task.id
      );

      saveTasks();
      render();

    });

    item.append(checkbox, copy, del);

    taskList.append(item);

  });

  emptyState.classList.toggle(
    "show",
    dayTasks.length === 0
  );

}

// REFRESH EVERYTHING

function render() {

  if (activeFilter === "date") {
    activeFilter = "all";
  }

  renderStats();
  renderTasks();
  renderCalendar();

}

// CHANGE TASK FILTER

function setFilter(filter) {

  activeFilter = filter;

  document.querySelectorAll(".nav-link")
    .forEach(button => {

      button.classList.toggle(
        "active",
        button.dataset.filter === filter
      );

    });

  renderTasks();

}

// ADD NEW TASK

taskForm.addEventListener("submit", event => {

  event.preventDefault();

  const text = taskInput.value.trim();

  if (!text) {

    formMessage.textContent =
      "Please enter a task name.";

    taskInput.focus();

    return;
  }

  tasks.push({

    id: (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,

    text: text,

    dueDate: dueDateInput.value,

    priority: priorityInput.value,

    completed: false,

    createdAt: Date.now()

  });

  saveTasks();

  taskInput.value = "";

  dueDateInput.value = "";

  priorityInput.value = "medium";

  formMessage.textContent =
    "Task added successfully!";

  setTimeout(() => {
    formMessage.textContent = "";
  }, 1800);

  setFilter("all");

  render();

  taskInput.focus();

});

// SIDEBAR FILTER BUTTONS

document.querySelectorAll(".nav-link")
  .forEach(button => {

    button.addEventListener("click", () => {

      activeFilter = button.dataset.filter;

      document.querySelectorAll(".nav-link")
        .forEach(b => {

          b.classList.toggle(
            "active",
            b === button
          );

        });

      renderTasks();

    });

  });

// SORT TASKS

$("sortSelect").addEventListener(
  "change",
  renderTasks
);

// CALENDAR MONTH NAVIGATION

$("prevMonth").addEventListener("click", () => {

  calendarCursor.setMonth(
    calendarCursor.getMonth() - 1
  );

  renderCalendar();

});

$("nextMonth").addEventListener("click", () => {

  calendarCursor.setMonth(
    calendarCursor.getMonth() + 1
  );

  renderCalendar();

});

// DARK / LIGHT MODE

function applyTheme(theme) {

  document.body.classList.toggle(
    "dark",
    theme === "dark"
  );

  $("themeToggle").innerHTML =
    theme === "dark"
      ? "☾ <span>Dark mode</span>"
      : "☼ <span>Light mode</span>";

  localStorage.setItem(
    THEME_KEY,
    theme
  );

}

$("themeToggle").addEventListener("click", () => {

  applyTheme(
    document.body.classList.contains("dark")
      ? "light"
      : "dark"
  );

});

// SHOW CURRENT DATE

$("todayLabel").textContent =
  new Date().toLocaleDateString(
    undefined,
    {
      weekday: "long",
      month: "long",
      day: "numeric"
    }
  ).toUpperCase();

// INITIALIZE APPLICATION

applyTheme(
  localStorage.getItem(THEME_KEY) || "light"
);

render();