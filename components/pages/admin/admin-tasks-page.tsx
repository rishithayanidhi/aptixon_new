"use client";

import "./admin-tasks-page.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Blocks,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Code2,
  Grip,
  ListTodo,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";

type RequirementStatus =
  | "NEW"
  | "UNDER_REVIEW"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

type WebsiteRequirement = {
  id: string;
  referenceNumber: string;
  fullName: string;
  companyName: string | null;
  email: string;
  phone: string;
  websiteType: string;
  budget: string;
  timeline: string;
  status: RequirementStatus;
  createdAt: string;
  updatedAt: string;
};

type RequirementsResponse = {
  success: boolean;
  message?: string;
  data?: unknown;
};

type StatusUpdateResponse = {
  success: boolean;
  message?: string;
  data?: {
    id?: unknown;
    status?: unknown;
    updatedAt?: unknown;
  };
};

const requirementStatuses: RequirementStatus[] = [
  "NEW",
  "UNDER_REVIEW",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
];

const columns: {
  id: RequirementStatus;
  title: string;
  icon: typeof ListTodo;
  tone: string;
}[] = [
  { id: "NEW", title: "To Do", icon: ListTodo, tone: "blue" },
  { id: "IN_PROGRESS", title: "In Progress", icon: Blocks, tone: "sky" },
  { id: "UNDER_REVIEW", title: "Review", icon: Clock3, tone: "amber" },
  { id: "COMPLETED", title: "Done", icon: CheckCircle2, tone: "green" },
  { id: "CANCELLED", title: "Cancelled", icon: XCircle, tone: "red" },
];

function isRequirementStatus(value: unknown): value is RequirementStatus {
  return requirementStatuses.some((status) => status === value);
}

function isWebsiteRequirement(value: unknown): value is WebsiteRequirement {
  if (!value || typeof value !== "object") {
    return false;
  }

  const requirement = value as Record<string, unknown>;

  return (
    typeof requirement.id === "string" &&
    typeof requirement.referenceNumber === "string" &&
    typeof requirement.fullName === "string" &&
    (typeof requirement.companyName === "string" ||
      requirement.companyName === null) &&
    typeof requirement.email === "string" &&
    typeof requirement.phone === "string" &&
    typeof requirement.websiteType === "string" &&
    typeof requirement.budget === "string" &&
    typeof requirement.timeline === "string" &&
    isRequirementStatus(requirement.status) &&
    typeof requirement.createdAt === "string" &&
    typeof requirement.updatedAt === "string"
  );
}

function getApiUrl() {
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export default function AdminTasksPage() {
  const [requirements, setRequirements] = useState<WebsiteRequirement[]>([]);
  const [search, setSearch] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<RequirementStatus | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const loadRequirements = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch(`${getApiUrl()}/api/v1/admin/quotes`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const result = (await response.json()) as RequirementsResponse;

      if (response.status === 401) {
        window.location.assign("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || "Unable to load requirements.");
      }

      if (
        !result.success ||
        !Array.isArray(result.data) ||
        !result.data.every(isWebsiteRequirement)
      ) {
        throw new Error(
          result.message || "The backend returned invalid requirements data.",
        );
      }

      setRequirements(result.data);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load requirements.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequirements();
  }, [loadRequirements]);

  const visibleRequirements = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return requirements;
    }

    return requirements.filter((requirement) =>
      [
        requirement.referenceNumber,
        requirement.fullName,
        requirement.companyName,
        requirement.email,
        requirement.phone,
        requirement.websiteType,
        requirement.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [requirements, search]);

  const counts = useMemo(
    () => ({
      total: requirements.length,
      progress: requirements.filter(
        (requirement) => requirement.status === "IN_PROGRESS",
      ).length,
      review: requirements.filter(
        (requirement) => requirement.status === "UNDER_REVIEW",
      ).length,
      completed: requirements.filter(
        (requirement) => requirement.status === "COMPLETED",
      ).length,
    }),
    [requirements],
  );

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  }

  async function moveRequirement(id: string, status: RequirementStatus) {
    const requirement = requirements.find((item) => item.id === id);

    if (!requirement || requirement.status === status || updatingId) {
      return;
    }

    const previousStatus = requirement.status;
    setUpdatingId(id);
    setError("");
    setDraggedId(null);
    setDropTarget(null);
    setRequirements((current) =>
      current.map((item) => (item.id === id ? { ...item, status } : item)),
    );

    try {
      const response = await fetch(
        `${getApiUrl()}/api/v1/admin/quotes/${encodeURIComponent(id)}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        },
      );

      const result = (await response.json()) as StatusUpdateResponse;
      const updatedRequirement = result.data;
      const updatedStatus = updatedRequirement?.status;

      if (response.status === 401) {
        window.location.assign("/login");
        throw new Error("Your session has expired. Please log in again.");
      }

      if (
        !response.ok ||
        !result.success ||
        !updatedRequirement ||
        updatedRequirement.id !== id ||
        !isRequirementStatus(updatedStatus)
      ) {
        throw new Error(result.message || "Unable to update requirement status.");
      }

      setRequirements((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status: updatedStatus,
                updatedAt:
                  typeof updatedRequirement.updatedAt === "string"
                    ? updatedRequirement.updatedAt
                    : item.updatedAt,
              }
            : item,
        ),
      );
      notify("Requirement status updated");
    } catch (updateError) {
      setRequirements((current) =>
        current.map((item) =>
          item.id === id ? { ...item, status: previousStatus } : item,
        ),
      );
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update requirement status.",
      );
    } finally {
      setUpdatingId(null);
    }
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
              <h1>Website Requirements</h1>
              <p>Review submitted requests and move them through the workflow.</p>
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
              label="Total Requests"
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
              value={counts.completed}
              label="Completed"
              tone="stat-green"
            />
          </div>
          <div className="toolbar">
            <label className="search-box">
              <Search size={19} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, customer or service..."
              />
            </label>
            <button
              className="primary-button"
              type="button"
              onClick={() => void loadRequirements()}
              disabled={isLoading || updatingId !== null}
            >
              <RefreshCw size={18} />
              {isLoading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {error && (
            <div className="board-error" role="alert">
              {error}
            </div>
          )}

          {isLoading && requirements.length === 0 ? (
            <div className="board-state" role="status">
              Loading website requirements...
            </div>
          ) : (
            <div className="board-grid">
              {columns.map((column) => {
                const Icon = column.icon;
                const columnRequirements = visibleRequirements.filter(
                  (requirement) => requirement.status === column.id,
                );

                return (
                  <section
                    key={column.id}
                    className={`board-column ${column.tone} ${
                      dropTarget === column.id ? "is-over" : ""
                    }`}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDropTarget(column.id);
                    }}
                    onDragLeave={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                        setDropTarget(null);
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id = event.dataTransfer.getData("text/plain");

                      if (id) {
                        void moveRequirement(id, column.id);
                      }
                    }}
                  >
                    <div className="column-heading">
                      <div className="column-title">
                        <Icon size={21} />
                        <strong>{column.title}</strong>
                        <span className="count-bubble">
                          {columnRequirements.length}
                        </span>
                      </div>
                    </div>
                    <div className="task-list">
                      {columnRequirements.map((requirement) => (
                        <article
                          key={requirement.id}
                          className={`task-card ${
                            draggedId === requirement.id ? "dragging" : ""
                          } ${updatingId === requirement.id ? "updating" : ""}`}
                          draggable={updatingId !== requirement.id}
                          onDragStart={(event) => {
                            setDraggedId(requirement.id);
                            event.dataTransfer.setData(
                              "text/plain",
                              requirement.id,
                            );
                            event.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDropTarget(null);
                          }}
                        >
                          <div className="task-accent" />
                          <div className="task-content">
                            <h3>{requirement.fullName}</h3>
                            <span className="requirement-reference">
                              {requirement.referenceNumber}
                            </span>
                            {requirement.companyName && (
                              <span className="requirement-company">
                                {requirement.companyName}
                              </span>
                            )}
                            <div className="task-meta">
                              <span className="category-chip">
                                <Code2 size={14} />
                                {requirement.websiteType}
                              </span>
                              <span className="date-label">
                                <ClipboardList size={15} />
                                {formatDate(requirement.createdAt)}
                              </span>
                            </div>
                            <p className="requirement-email">
                              {requirement.email}
                            </p>
                            <p className="requirement-estimate">
                              {requirement.budget} · {requirement.timeline}
                            </p>
                            <label className="task-status-control">
                              <span>Move to</span>
                              <select
                                aria-label={`Move ${requirement.referenceNumber} to status`}
                                value={requirement.status}
                                disabled={updatingId !== null}
                                onChange={(event) => {
                                  const status = event.currentTarget.value;
                                  if (isRequirementStatus(status)) {
                                    void moveRequirement(
                                      requirement.id,
                                      status,
                                    );
                                  }
                                }}
                              >
                                {columns.map((statusColumn) => (
                                  <option
                                    key={statusColumn.id}
                                    value={statusColumn.id}
                                  >
                                    {statusColumn.title}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                          <span
                            className="drag-handle"
                            title="Drag request"
                            aria-hidden="true"
                          >
                            <Grip size={16} />
                          </span>
                        </article>
                      ))}
                    </div>
                    {columnRequirements.length === 0 && (
                      <div className="empty-column">
                        {isLoading
                          ? "Refreshing requirements..."
                          : "No requirements in this stage"}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </section>
        {toast && (
          <div className="toast" role="status">
            <CheckCircle2 size={17} />
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({
  icon,
  value,
  label,
  tone,
}: {
  icon: ReactNode;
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
