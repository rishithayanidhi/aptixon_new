"use client";
import "./admin-tasks-page.css";
import { useMemo, useState } from "react";
import {
  Blocks,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Cloud,
  Code2,
  Folder,
  Grip,
  ListTodo,
  Monitor,
  MoreHorizontal,
  Plus,
  Search,
  X,
  Clock3,
  Layers,
} from "lucide-react";

type Status = "todo" | "progress" | "review" | "done";
type Task = {
  id: number;
  title: string;
  category: string;
  date: string;
  status: Status;
  project: string;
};

const initialTasks: Task[] = [
  {
    id: 1,
    title: "Set up production environment",
    category: "Infrastructure",
    date: "Dec 05",
    status: "todo",
    project: "Aptixon Website",
  },
  {
    id: 2,
    title: "Design API integration",
    category: "Backend",
    date: "Dec 07",
    status: "todo",
    project: "Integrations",
  },
  {
    id: 3,
    title: "Prepare release checklist",
    category: "DevOps",
    date: "Dec 10",
    status: "todo",
    project: "Aptixon Website",
  },
  {
    id: 4,
    title: "Implement user authentication",
    category: "Backend",
    date: "Dec 03",
    status: "progress",
    project: "Aptixon Website",
  },
  {
    id: 5,
    title: "Build admin analytics",
    category: "Frontend",
    date: "Dec 04",
    status: "progress",
    project: "Aptixon Website",
  },
  {
    id: 6,
    title: "Integrate notification service",
    category: "Backend",
    date: "Dec 06",
    status: "progress",
    project: "Integrations",
  },
  {
    id: 7,
    title: "Code review – payment module",
    category: "Backend",
    date: "Dec 03",
    status: "review",
    project: "Integrations",
  },
  {
    id: 8,
    title: "Verify test cases",
    category: "QA",
    date: "Dec 04",
    status: "review",
    project: "Mobile App",
  },
  {
    id: 9,
    title: "Validate deployment",
    category: "DevOps",
    date: "Dec 05",
    status: "review",
    project: "Aptixon Website",
  },
  {
    id: 10,
    title: "User management module",
    category: "Backend",
    date: "Nov 29",
    status: "done",
    project: "Aptixon Website",
  },
  {
    id: 11,
    title: "Project creation flow",
    category: "Frontend",
    date: "Nov 28",
    status: "done",
    project: "Integrations",
  },
  {
    id: 12,
    title: "Database schema setup",
    category: "Infrastructure",
    date: "Nov 27",
    status: "done",
    project: "Mobile App",
  },
];

const columns: {
  id: Status;
  title: string;
  icon: typeof ListTodo;
  tone: string;
}[] = [
  { id: "todo", title: "To Do", icon: ListTodo, tone: "blue" },
  { id: "progress", title: "In Progress", icon: Blocks, tone: "sky" },
  { id: "review", title: "Review", icon: Clock3, tone: "amber" },
  { id: "done", title: "Done", icon: CheckCircle2, tone: "green" },
];

const projects = ["Aptixon Website", "Integrations", "Mobile App"];

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [selectedProject, setSelectedProject] = useState("All Projects");
  const [search, setSearch] = useState("");
  const [projectMenu, setProjectMenu] = useState(false);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<Status | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Frontend");
  const [newProject, setNewProject] = useState(projects[0]);
  const [newDate, setNewDate] = useState("Dec 12");
  const [toast, setToast] = useState("");

  const visibleTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          (selectedProject === "All Projects" ||
            task.project === selectedProject) &&
          `${task.title} ${task.category} ${task.project}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [tasks, selectedProject, search],
  );

  const counts = useMemo(
    () => ({
      total: visibleTasks.length,
      progress: visibleTasks.filter((t) => t.status === "progress").length,
      review: visibleTasks.filter((t) => t.status === "review").length,
      done: visibleTasks.filter((t) => t.status === "done").length,
    }),
    [visibleTasks],
  );

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }

  function moveTask(id: number, status: Status) {
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, status } : task)),
    );
    setDraggedId(null);
    setDropTarget(null);
    notify("Task status updated");
  }

  function addTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    setTasks((current) => [
      {
        id: Math.max(0, ...current.map((t) => t.id)) + 1,
        title: newTitle.trim(),
        category: newCategory,
        date: newDate,
        status: "todo",
        project: newProject,
      },
      ...current,
    ]);
    setNewTitle("");
    setModalOpen(false);
    notify("New task added to To Do");
  }

  return (
    <div className="kanban-page">
      <main className="app-shell">
        <section className="main-area">
          <div className="page-heading">
            <div className="heading-icon">
              <Blocks size={27} />
            </div>
            <div>
              <h1>Tasks Available</h1>
              <p>View, manage and move tasks across workflow.</p>
            </div>
            <span className="admin-only">
              <CrownIcon />
              Admin Only
            </span>
          </div>
          <div className="stats-grid">
            <StatCard
              icon={<ClipboardList />}
              value={counts.total}
              label="Total Tasks"
              tone="stat-blue"
            />
            <StatCard
              icon={<Blocks />}
              value={counts.progress}
              label="In Progress"
              tone="stat-sky"
            />
            <StatCard
              icon={<Clock3 />}
              value={counts.review}
              label="Under Review"
              tone="stat-amber"
            />
            <StatCard
              icon={<CheckCircle2 />}
              value={counts.done}
              label="Completed"
              tone="stat-green"
            />
          </div>
          <div className="toolbar">
            <label className="search-box">
              <Search size={19} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
              />
            </label>
            <div className="project-select-wrap">
              <button
                className="select-button"
                onClick={() => setProjectMenu(!projectMenu)}
              >
                <Folder size={18} />
                <span>{selectedProject}</span>
                <ChevronDown size={17} />
              </button>
              {projectMenu && (
                <div className="dropdown">
                  {["All Projects", ...projects].map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        setSelectedProject(p);
                        setProjectMenu(false);
                      }}
                    >
                      {p}
                      {selectedProject === p && <Check size={15} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              className="primary-button"
              onClick={() => setModalOpen(true)}
            >
              <Plus size={20} />
              Add Task
            </button>
          </div>
          <div className="board-grid">
            {columns.map((column) => {
              const Icon = column.icon;
              const columnTasks = visibleTasks.filter(
                (task) => task.status === column.id,
              );
              return (
                <section
                  key={column.id}
                  className={`board-column ${column.tone} ${
                    dropTarget === column.id ? "is-over" : ""
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTarget(column.id);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node))
                      setDropTarget(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = Number(e.dataTransfer.getData("text/plain"));
                    if (id) moveTask(id, column.id);
                  }}
                >
                  <div className="column-heading">
                    <div className="column-title">
                      <Icon size={21} />
                      <strong>{column.title}</strong>
                      <span className="count-bubble">{columnTasks.length}</span>
                    </div>
                    <button
                      className="more-btn"
                      aria-label={`${column.title} options`}
                      onClick={() =>
                        notify(`${column.title}: ${columnTasks.length} tasks`)
                      }
                    >
                      <MoreHorizontal size={21} />
                    </button>
                  </div>
                  <div className="task-list">
                    {columnTasks.map((task) => (
                      <article
                        key={task.id}
                        className={`task-card ${
                          draggedId === task.id ? "dragging" : ""
                        }`}
                        draggable
                        onDragStart={(e) => {
                          setDraggedId(task.id);
                          e.dataTransfer.setData("text/plain", String(task.id));
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDropTarget(null);
                        }}
                      >
                        <div className="task-accent" />
                        <div className="task-content">
                          <h3>{task.title}</h3>
                          <div className="task-meta">
                            <span className="category-chip">
                              {categoryIcon(task.category)}
                              {task.category}
                            </span>
                            <span className="date-label">
                              <ClipboardList size={15} />
                              {task.date}
                            </span>
                          </div>
                        </div>
                        <span className="drag-handle" title="Drag task">
                          <Grip size={16} />
                        </span>
                      </article>
                    ))}
                  </div>
                  {columnTasks.length === 0 && (
                    <div className="empty-column">Drop a task here</div>
                  )}
                  <button
                    className="add-column-task"
                    onClick={() => {
                      setNewProject(
                        selectedProject === "All Projects"
                          ? projects[0]
                          : selectedProject,
                      );
                      setModalOpen(true);
                    }}
                  >
                    <Plus size={17} />
                    Add Task
                  </button>
                </section>
                  );
                })}
              </div>
        </section>

        {modalOpen && (
          <div
            className="modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
          >
            <form className="task-modal" onSubmit={addTask}>
              <div className="modal-head">
                <div>
                  <span className="modal-kicker">TASK MANAGEMENT</span>
                  <h2>Create new task</h2>
                  <p>Add a task to the selected project.</p>
                </div>
                <button
                  type="button"
                  className="close-btn"
                  onClick={() => setModalOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>
              <label>
                Task name
                <input
                  autoFocus
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Build project dashboard"
                />
              </label>
              <div className="form-row">
                <label>
                  Category
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                  >
                    <option>Frontend</option>
                    <option>Backend</option>
                    <option>Infrastructure</option>
                    <option>DevOps</option>
                    <option>QA</option>
                    <option>Design</option>
                  </select>
                </label>
                <label>
                  Due date
                  <input
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    placeholder="Dec 12"
                  />
                </label>
              </div>
              <label>
                Project
                <select
                  value={newProject}
                  onChange={(e) => setNewProject(e.target.value)}
                >
                  {projects.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  <Plus size={17} />
                  Create Task
                </button>
              </div>
            </form>
          </div>
        )}
        {toast && (
          <div className="toast">
            <CheckCircle2 size={17} />
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}

function categoryIcon(category: string) {
  if (category === "Infrastructure") return <Layers size={14} />;
  if (category === "DevOps") return <Cloud size={14} />;
  if (category === "QA") return <CheckCircle2 size={14} />;
  if (category === "Frontend") return <Monitor size={14} />;
  return <Code2 size={14} />;
}

function StatCard({
  icon,
  value,
  label,
  tone,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
  tone: string;
}) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-icon">{icon}</div>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

function CrownIcon() {
  return <span className="crown-small">♛</span>;
}
