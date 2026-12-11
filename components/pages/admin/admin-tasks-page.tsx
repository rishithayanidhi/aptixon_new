"use client";

import "./admin-tasks-page.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { getApiUrl } from "@/lib/api-url";
import { getApiErrorMessage, getUiErrorMessage } from "@/lib/ui-errors";
import {
  ADMIN_ACCESS_DENIED_ROUTE,
  getLoginRedirectHref,
} from "@/lib/auth";
import {
  getSessionGeneration,
  subscribeToAuthSessionEvents,
  terminateAuthSession,
} from "@/lib/auth-session";
import EventraAdminDashboard from "./eventra-admin-dashboard";
import SportsAdminDashboard from "./sports-admin-dashboard";

import {
  AlertTriangle,
  Blocks,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Code2,
  Eye,
  Grip,
  History,
  ListTodo,
  Music2,
  RefreshCw,
  Save,
  Search,
  Trophy,
  X,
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
  age: number | null;
  phone: string;
  eventDate: string | null;
  websiteType: string;
  budget: string;
  timeline: string;
  estimatedCompletionDate: string | null;
  statusChangeReason: string | null;
  status: RequirementStatus;
  createdAt: string;
  updatedAt: string;
};

type RequirementsResponse = {
  success: boolean;
  message?: string;
  code?: string;
  data?: unknown;
};

type StatusUpdateResponse = {
  success: boolean;
  message?: string;
  code?: string;
  data?: {
    id?: unknown;
    status?: unknown;
    statusChangeReason?: unknown;
    updatedAt?: unknown;
  };
};

type TaskStatusHistoryEntry = {
  id: string;
  fromStatus: RequirementStatus | null;
  toStatus: RequirementStatus;
  reason: string | null;
  changedAt: string;
  changedBy: { fullName: string } | null;
};

type TaskDetails = WebsiteRequirement & {
  pageCount: string;
  features: string[];
  domainStatus: string;
  hostingStatus: string;
  contentStatus: string;
  designPreference: string;
  additionalRequirements: string | null;
  statusHistory: TaskStatusHistoryEntry[];
};

type TaskDetailsResponse = {
  success: boolean;
  message?: string;
  code?: string;
  data?: unknown;
};

type EstimatedDateUpdateResponse = {
  success: boolean;
  message?: string;
  code?: string;
  data?: {
    id?: unknown;
    estimatedCompletionDate?: unknown;
  };
};

type PendingStatusChange = {
  id: string;
  referenceNumber: string;
  fromStatus: RequirementStatus;
  toStatus: RequirementStatus;
  reason: string;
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

const ventures = [
  { id: "infotech", label: "Aptixon Infotech", icon: Code2 },
  { id: "eventra", label: "Aptixon EVENTRA", icon: Music2 },
  { id: "sports", label: "Aptixon Sports", icon: Trophy },
] as const;

type VentureId = (typeof ventures)[number]["id"];

function VentureNavigation({ activeVenture }: { activeVenture: VentureId }) {
  return (
    <nav className="venture-nav" aria-label="Venture workspaces">
      {ventures.map((venture) => {
        const Icon = venture.icon;
        const href =
          venture.id === "infotech"
            ? "/admin/kanban"
            : `/admin/kanban?venture=${venture.id}`;

        return (
          <Link
            key={venture.id}
            href={href}
            prefetch={false}
            className={activeVenture === venture.id ? "active" : undefined}
            aria-current={activeVenture === venture.id ? "page" : undefined}
          >
            <Icon size={17} />
            {venture.label}
          </Link>
        );
      })}
    </nav>
  );
}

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
    (typeof requirement.age === "number" ||
      requirement.age === null) &&
    typeof requirement.phone === "string" &&
    (typeof requirement.eventDate === "string" ||
      requirement.eventDate === null) &&
    typeof requirement.websiteType === "string" &&
    typeof requirement.budget === "string" &&
    typeof requirement.timeline === "string" &&
    (typeof requirement.estimatedCompletionDate === "string" ||
      requirement.estimatedCompletionDate === null) &&
    (typeof requirement.statusChangeReason === "string" ||
      requirement.statusChangeReason === null) &&
    isRequirementStatus(requirement.status) &&
    typeof requirement.createdAt === "string" &&
    typeof requirement.updatedAt === "string"
  );
}

function isTaskStatusHistoryEntry(
  value: unknown,
): value is TaskStatusHistoryEntry {
  if (!value || typeof value !== "object") {
    return false;
  }

  const entry = value as Record<string, unknown>;
  const changedBy = entry.changedBy;

  return (
    typeof entry.id === "string" &&
    (entry.fromStatus === null || isRequirementStatus(entry.fromStatus)) &&
    isRequirementStatus(entry.toStatus) &&
    (typeof entry.reason === "string" || entry.reason === null) &&
    typeof entry.changedAt === "string" &&
    (changedBy === null ||
      (typeof changedBy === "object" &&
        changedBy !== null &&
        "fullName" in changedBy &&
        typeof changedBy.fullName === "string"))
  );
}

function isTaskDetails(value: unknown): value is TaskDetails {
  if (!isWebsiteRequirement(value)) {
    return false;
  }

  const details = value as Record<string, unknown>;
  return (
    typeof details.pageCount === "string" &&
    Array.isArray(details.features) &&
    details.features.every((feature) => typeof feature === "string") &&
    typeof details.domainStatus === "string" &&
    typeof details.hostingStatus === "string" &&
    typeof details.contentStatus === "string" &&
    typeof details.designPreference === "string" &&
    (typeof details.additionalRequirements === "string" ||
      details.additionalRequirements === null) &&
    Array.isArray(details.statusHistory) &&
    details.statusHistory.every(isTaskStatusHistoryEntry)
  );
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

function formatEstimatedDate(value: string | null) {
  if (!value) {
    return "Not set";
  }

  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function statusTitle(status: RequirementStatus | null) {
  if (!status) {
    return "Submitted";
  }

  return columns.find((column) => column.id === status)?.title ?? status;
}

export default function AdminTasksPage() {
  const searchParams = useSearchParams();
  const ventureParam = searchParams.get("venture");
  const activeVenture =
    ventureParam === "eventra" || ventureParam === "sports"
      ? ventureParam
      : "infotech";
  const [requirements, setRequirements] = useState<WebsiteRequirement[]>([]);
  const [search, setSearch] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<RequirementStatus | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{
    message: string;
    tone: "success" | "warning";
  } | null>(null);
  const [pendingStatusChange, setPendingStatusChange] =
    useState<PendingStatusChange | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [taskDetails, setTaskDetails] = useState<TaskDetails | null>(null);
  const [taskDetailsTab, setTaskDetailsTab] = useState<"details" | "history">(
    "details",
  );
  const [taskDetailsLoading, setTaskDetailsLoading] = useState(false);
  const [taskDetailsError, setTaskDetailsError] = useState("");
  const [estimatedDateDraft, setEstimatedDateDraft] = useState("");
  const [isSavingEstimatedDate, setIsSavingEstimatedDate] = useState(false);
  const [detailsRefreshKey, setDetailsRefreshKey] = useState(0);
  const requestEpoch = useRef(0);
  const protectedRequestController = useRef(new AbortController());

  const clearProtectedState = useCallback(() => {
    requestEpoch.current += 1;
    protectedRequestController.current.abort();
    protectedRequestController.current = new AbortController();
    setRequirements([]);
    setSearch("");
    setDraggedId(null);
    setDropTarget(null);
    setUpdatingId(null);
    setIsLoading(false);
    setError("");
    setToast(null);
    setPendingStatusChange(null);
    setSelectedTaskId(null);
    setTaskDetails(null);
    setTaskDetailsTab("details");
    setTaskDetailsLoading(false);
    setTaskDetailsError("");
    setEstimatedDateDraft("");
    setIsSavingEstimatedDate(false);
  }, []);

  const loadRequirements = useCallback(async () => {
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch(`${getApiUrl()}/api/v1/admin/quotes`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        signal: requestSignal,
      });

      const result = (await response.json()) as RequirementsResponse;
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }

      if (response.status === 401) {
        terminateAuthSession(sessionGeneration);
        window.location.assign(getLoginRedirectHref(result.code));
        return;
      }

      if (response.status === 403) {
        clearProtectedState();
        window.location.assign(ADMIN_ACCESS_DENIED_ROUTE);
        return;
      }

      if (!response.ok) {
        throw new Error(
          getApiErrorMessage(result, "Unable to load requirements."),
        );
      }

      if (
        !result.success ||
        !Array.isArray(result.data) ||
        !result.data.every(isWebsiteRequirement)
      ) {
        throw new Error(
          getApiErrorMessage(
            result,
            "The backend returned invalid requirements data.",
          ),
        );
      }

      setRequirements(result.data);
    } catch (loadError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      setError(
        getUiErrorMessage(loadError, "Unable to load requirements."),
      );
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setIsLoading(false);
      }
    }
  }, [clearProtectedState]);

  useEffect(() => {
    if (activeVenture !== "infotech") {
      setRequirements([]);
      setIsLoading(false);
      setError("");
      setSearch("");
      setSelectedTaskId(null);
      setTaskDetails(null);
      return;
    }

    void loadRequirements();
  }, [activeVenture, loadRequirements]);

  useEffect(
    () =>
      subscribeToAuthSessionEvents((event) => {
        if (event.type === "logout") {
          clearProtectedState();
        } else if (event.type === "login") {
          clearProtectedState();
          window.location.reload();
        }
      }),
    [clearProtectedState],
  );

  useEffect(() => {
    if (!selectedTaskId) {
      setTaskDetails(null);
      setTaskDetailsLoading(false);
      return;
    }

    const taskId = selectedTaskId;
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    let active = true;
    setTaskDetails(null);
    setTaskDetailsLoading(true);
    setTaskDetailsError("");

    async function loadTaskDetails() {
      try {
        const response = await fetch(
          `${getApiUrl()}/api/v1/admin/quotes/${encodeURIComponent(taskId)}`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
            signal: requestSignal,
          },
        );
        const result = (await response.json()) as TaskDetailsResponse;
        if (
          !active ||
          requestEpoch.current !== requestEpochAtStart
        ) {
          return;
        }

        if (response.status === 401) {
          terminateAuthSession(sessionGeneration);
          window.location.assign(getLoginRedirectHref(result.code));
          throw new Error("Your session has expired. Please sign in again.");
        }

        if (response.status === 403) {
          clearProtectedState();
          window.location.assign(ADMIN_ACCESS_DENIED_ROUTE);
          return;
        }

        if (
          !response.ok ||
          !result.success ||
          !isTaskDetails(result.data)
        ) {
          throw new Error(
            getApiErrorMessage(result, "Unable to load task details."),
          );
        }

        if (active) {
          setTaskDetails(result.data);
          setEstimatedDateDraft(
            result.data.estimatedCompletionDate?.slice(0, 10) ?? "",
          );
        }
      } catch (loadError) {
        if (active && requestEpoch.current === requestEpochAtStart) {
          setTaskDetailsError(
            getUiErrorMessage(loadError, "Unable to load task details."),
          );
        }
      } finally {
        if (active && requestEpoch.current === requestEpochAtStart) {
          setTaskDetailsLoading(false);
        }
      }
    }

    void loadTaskDetails();
    return () => {
      active = false;
    };
  }, [
    selectedTaskId,
    detailsRefreshKey,
    clearProtectedState,
  ]);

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
  const boardRequirements =
    activeVenture === "infotech" ? visibleRequirements : [];
  const boardTitle =
    activeVenture === "infotech"
      ? "Website Requirements"
      : activeVenture === "eventra"
        ? "Eventra Events"
        : "Sports Events";
  const boardDescription =
    activeVenture === "infotech"
      ? "Review submitted requests and move them through the workflow."
      : activeVenture === "eventra"
        ? "Manage Eventra events and publish them to the website."
        : "Sports event requests will appear on this board.";
  const HeadingIcon =
    activeVenture === "infotech"
      ? Blocks
      : activeVenture === "eventra"
        ? Music2
        : Trophy;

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

  const fromStatusTitle = columns.find(
    (column) => column.id === pendingStatusChange?.fromStatus,
  )?.title;
  const toStatusTitle = columns.find(
    (column) => column.id === pendingStatusChange?.toStatus,
  )?.title;
  const isMovingToCancelled =
    pendingStatusChange?.toStatus === "CANCELLED";

  function notify(message: string, tone: "success" | "warning" = "success") {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 10000);
  }

  function openTaskDetails(id: string) {
    setSelectedTaskId(id);
    setTaskDetailsTab("details");
  }

  function confirmStatusChange() {
    if (!pendingStatusChange) {
      return;
    }

    const reason = pendingStatusChange.reason.trim();
    if (!reason) {
      return;
    }

    setPendingStatusChange(null);
    void moveRequirement(
      pendingStatusChange.id,
      pendingStatusChange.toStatus,
      reason,
    );
  }

  async function moveRequirement(
    id: string,
    status: RequirementStatus,
    statusChangeReason?: string,
  ) {
    const requirement = requirements.find((item) => item.id === id);

    if (!requirement || requirement.status === status || updatingId) {
      return;
    }

    const requiresReason =
      requirement.status !== status &&
      (requirement.status === "CANCELLED" || status === "CANCELLED");
    let statusChangeReasonToSave: string | undefined;
    if (requiresReason) {
      statusChangeReasonToSave = statusChangeReason?.trim();
      if (!statusChangeReasonToSave) {
        setDraggedId(null);
        setDropTarget(null);
        setPendingStatusChange({
          id,
          referenceNumber: requirement.referenceNumber,
          fromStatus: requirement.status,
          toStatus: status,
          reason: statusChangeReason ?? "",
        });
        return;
      }
    }

    const statusUpdate: {
      status: RequirementStatus;
      statusChangeReason?: string;
    } = { status };
    if (statusChangeReasonToSave) {
      statusUpdate.statusChangeReason = statusChangeReasonToSave;
    }

    const previousStatus = requirement.status;
    const previousStatusChangeReason = requirement.statusChangeReason;
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setUpdatingId(id);
    setError("");
    setDraggedId(null);
    setDropTarget(null);
    setRequirements((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              ...statusUpdate,
            }
          : item,
      ),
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
          body: JSON.stringify(statusUpdate),
          signal: requestSignal,
        },
      );

      const result = (await response.json()) as StatusUpdateResponse;
      const updatedRequirement = result.data;
      const updatedStatus = updatedRequirement?.status;
      const updatedStatusChangeReason =
        updatedRequirement?.statusChangeReason;

      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }

      if (response.status === 401) {
        terminateAuthSession(sessionGeneration);
        window.location.assign(getLoginRedirectHref(result.code));
        return;
      }

      if (response.status === 403) {
        clearProtectedState();
        window.location.assign(ADMIN_ACCESS_DENIED_ROUTE);
        return;
      }

      if (
        !response.ok ||
        !result.success ||
        !updatedRequirement ||
        updatedRequirement.id !== id ||
        !isRequirementStatus(updatedStatus) ||
        (typeof updatedStatusChangeReason !== "string" &&
          updatedStatusChangeReason !== null)
      ) {
        throw new Error(
          getApiErrorMessage(result, "Unable to update requirement status."),
        );
      }

      setRequirements((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status: updatedStatus,
                statusChangeReason: updatedStatusChangeReason,
                updatedAt:
                  typeof updatedRequirement.updatedAt === "string"
                    ? updatedRequirement.updatedAt
                    : item.updatedAt,
              }
            : item,
        ),
      );
      if (updatedStatus === "CANCELLED") {
        notify("Task moved to Cancelled State", "warning");
      } else {
        notify(`Task updated to ${updatedStatus} State`);
      }
      setDetailsRefreshKey((current) => current + 1);
    } catch (updateError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      setRequirements((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                status: previousStatus,
                statusChangeReason: previousStatusChangeReason,
              }
            : item,
        ),
      );
      setError(
        getUiErrorMessage(
          updateError,
          "Unable to update requirement status.",
        ),
      );
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setUpdatingId(null);
      }
    }
  }

  async function saveEstimatedDate() {
    if (!taskDetails || isSavingEstimatedDate) {
      return;
    }

    const id = taskDetails.id;
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setIsSavingEstimatedDate(true);
    setTaskDetailsError("");

    try {
      const response = await fetch(
        `${getApiUrl()}/api/v1/admin/quotes/${encodeURIComponent(id)}/estimated-completion-date`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            estimatedCompletionDate: estimatedDateDraft || null,
          }),
          signal: requestSignal,
        },
      );
      const result =
        (await response.json()) as EstimatedDateUpdateResponse;
      const updatedTask = result.data;
      const updatedDate = updatedTask?.estimatedCompletionDate;

      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }

      if (response.status === 401) {
        terminateAuthSession(sessionGeneration);
        window.location.assign(getLoginRedirectHref(result.code));
        return;
      }

      if (response.status === 403) {
        clearProtectedState();
        window.location.assign(ADMIN_ACCESS_DENIED_ROUTE);
        return;
      }

      if (
        !response.ok ||
        !result.success ||
        updatedTask?.id !== id ||
        (typeof updatedDate !== "string" && updatedDate !== null)
      ) {
        throw new Error(
          getApiErrorMessage(
            result,
            "Unable to update the estimated completion date.",
          ),
        );
      }

      setRequirements((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, estimatedCompletionDate: updatedDate }
            : item,
        ),
      );
      setTaskDetails((current) =>
        current?.id === id
          ? { ...current, estimatedCompletionDate: updatedDate }
          : current,
      );
      if (selectedTaskId === id) {
        setEstimatedDateDraft(updatedDate?.slice(0, 10) ?? "");
      }
      notify("Estimated completion date saved.");
    } catch (saveError) {
      if (
        requestEpoch.current === requestEpochAtStart &&
        selectedTaskId === id
      ) {
        setTaskDetailsError(
          getUiErrorMessage(
            saveError,
            "Unable to update the estimated completion date.",
          ),
        );
      }
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setIsSavingEstimatedDate(false);
      }
    }
  }

  return (
    <div className="kanban-page">
      <main className="app-shell">
        <section
          className={`main-area ${
            activeVenture === "eventra"
              ? "eventra-workspace-host"
              : activeVenture === "sports"
                ? "sports-workspace-host"
                : "admin-board-workspace"
          }`}
        >
          {activeVenture === "infotech" && (
            <div
              className={`admin-workspace-heading ${activeVenture}-workspace-banner`}
            >
              <div className="page-heading">
                <div className="heading-icon">
                  <HeadingIcon size={27} />
                </div>
                <div>
                  <span className="workspace-eyebrow">Admin workspace</span>
                  <h1>{boardTitle}</h1>
                  <p>{boardDescription}</p>
                </div>
              </div>
              <VentureNavigation activeVenture={activeVenture} />
            </div>
          )}
          {activeVenture === "infotech" && (
            <>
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
            </>
          )}

          {activeVenture === "eventra" ? (
            <EventraAdminDashboard
              ventureNavigation={
                <VentureNavigation activeVenture={activeVenture} />
              }
            />
          ) : activeVenture === "sports" ? (
            <SportsAdminDashboard
              ventureNavigation={
                <VentureNavigation activeVenture={activeVenture} />
              }
            />
          ) : activeVenture === "infotech" &&
            isLoading &&
            requirements.length === 0 ? (
            <div className="board-state" role="status">
              Loading website requirements...
            </div>
          ) : (
            <div className="board-grid">
              {columns.map((column) => {
                const Icon = column.icon;
                const columnRequirements = boardRequirements.filter(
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
                        <div
                          key={requirement.id}
                          className="task-card-wrap"
                        >
                          <article
                            className={`task-card ${
                              draggedId === requirement.id ? "dragging" : ""
                            } ${
                              updatingId === requirement.id ? "updating" : ""
                            } ${
                              selectedTaskId === requirement.id
                                ? "selected"
                                : ""
                            }`}
                            role="button"
                            tabIndex={0}
                            aria-label={`Open details for ${requirement.referenceNumber}`}
                            onClick={() => openTaskDetails(requirement.id)}
                            onKeyDown={(event) => {
                              if (
                                event.target !== event.currentTarget ||
                                (event.key !== "Enter" && event.key !== " ")
                              ) {
                                return;
                              }
                              event.preventDefault();
                              openTaskDetails(requirement.id);
                            }}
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
                              </div>
                              <p className="requirement-email">
                                {requirement.email}
                              </p>
                              <p className="requirement-estimate">
                                {requirement.budget} · {requirement.timeline}
                              </p>
                            </div>
                            <span
                              className="drag-handle"
                              title="Drag request"
                              aria-hidden="true"
                            >
                              <Grip size={16} />
                            </span>
                          </article>
                          <button
                            className="task-card-view-details"
                            type="button"
                            aria-label={`View details for ${requirement.referenceNumber}`}
                            onClick={() => openTaskDetails(requirement.id)}
                          >
                            <Eye size={14} />
                            View details
                          </button>
                        </div>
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
        {selectedTaskId && (
          <>
            <button
              className="task-details-scrim"
              type="button"
              aria-label="Close task details"
              onClick={() => setSelectedTaskId(null)}
            />
            <aside className="task-details-pane" aria-label="Task details">
              <div className="task-details-nav">
                <header className="task-details-header">
                  <div>
                    <span>Task workspace</span>
                    <h2>
                      {taskDetails?.referenceNumber ??
                        requirements.find((item) => item.id === selectedTaskId)
                          ?.referenceNumber ??
                        "Task details"}
                    </h2>
                    {taskDetails && <p>{taskDetails.fullName}</p>}
                  </div>
                  <button
                    className="task-details-close"
                    type="button"
                    aria-label="Close task details"
                    onClick={() => setSelectedTaskId(null)}
                  >
                    <X size={19} />
                  </button>
                </header>
                <nav
                  className="task-details-tabs"
                  role="tablist"
                  aria-label="Task sections"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={taskDetailsTab === "details"}
                    className={taskDetailsTab === "details" ? "active" : ""}
                    onClick={() => setTaskDetailsTab("details")}
                  >
                    <ClipboardList size={16} />
                    Details
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={taskDetailsTab === "history"}
                    className={taskDetailsTab === "history" ? "active" : ""}
                    onClick={() => setTaskDetailsTab("history")}
                  >
                    <History size={16} />
                    History
                    {taskDetails && (
                      <span>{taskDetails.statusHistory.length}</span>
                    )}
                  </button>
                </nav>
              </div>
              <div className="task-details-body">
                {taskDetailsLoading && (
                  <p className="task-details-state" role="status">
                    Loading task details...
                  </p>
                )}
                {taskDetailsError && (
                  <p className="task-details-error" role="alert">
                    {taskDetailsError}
                  </p>
                )}
                {taskDetails &&
                  !taskDetailsLoading &&
                  taskDetailsTab === "details" && (
                    <>
                      <section className="task-detail-section">
                        <h3>Customer</h3>
                        <div className="task-detail-field">
                          <span>Name</span>
                          <strong>{taskDetails.fullName}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Company</span>
                          <strong>{taskDetails.companyName || "Not provided"}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Email</span>
                          <a href={`mailto:${taskDetails.email}`}>
                            {taskDetails.email}
                          </a>
                        </div>
                        <div className="task-detail-field">
                          <span>Phone</span>
                          <a href={`tel:${taskDetails.phone}`}>
                            {taskDetails.phone}
                          </a>
                        </div>
                        <div className="task-detail-field">
                          <span>Submitted</span>
                          <strong>{formatDate(taskDetails.createdAt)}</strong>
                        </div>
                      </section>
                      <div
                        className={`task-detail-status ${
                          taskDetails.status === "CANCELLED" ? "cancelled" : ""
                        }`}
                      >
                        <span>Current status</span>
                        <strong>
                          {statusTitle(taskDetails.status)}
                        </strong>
                      </div>
                      <label className="task-detail-status-control">
                        <span>Move to</span>
                        <select
                          aria-label={`Move ${taskDetails.referenceNumber} to status`}
                          value={taskDetails.status}
                          disabled={updatingId !== null}
                          onChange={(event) => {
                            const status = event.currentTarget.value;
                            if (isRequirementStatus(status)) {
                              void moveRequirement(taskDetails.id, status);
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
                      <section className="task-detail-section">
                        <h3>Project</h3>
                        <div className="task-detail-field">
                          <span>Website type</span>
                          <strong>{taskDetails.websiteType}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Pages</span>
                          <strong>{taskDetails.pageCount}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Features</span>
                          <strong>{taskDetails.features.join(", ")}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Budget</span>
                          <strong>{taskDetails.budget}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Requested timeline</span>
                          <strong>{taskDetails.timeline}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Domain</span>
                          <strong>{taskDetails.domainStatus}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Hosting</span>
                          <strong>{taskDetails.hostingStatus}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Content</span>
                          <strong>{taskDetails.contentStatus}</strong>
                        </div>
                        <div className="task-detail-field">
                          <span>Design preference</span>
                          <strong>{taskDetails.designPreference}</strong>
                        </div>
                        <div className="task-detail-field detail-field-block">
                          <span>Additional requirements</span>
                          <strong>
                            {taskDetails.additionalRequirements ||
                              "None provided"}
                          </strong>
                        </div>
                        {taskDetails.statusChangeReason && (
                          <div className="task-detail-field detail-field-block">
                            <span>Status change reason</span>
                            <strong>{taskDetails.statusChangeReason}</strong>
                          </div>
                        )}
                      </section>
                      <section className="task-detail-section estimate-date-section">
                        <h3>Estimated completion</h3>
                        <p>
                          Optional. New requests default to five days after
                          submission.
                        </p>
                        <label>
                          <span>Estimation date</span>
                          <input
                            type="date"
                            value={estimatedDateDraft}
                            onChange={(event) =>
                              setEstimatedDateDraft(event.target.value)
                            }
                          />
                        </label>
                        <div className="estimated-date-current">
                          <CalendarDays size={15} />
                          Current:{" "}
                          {formatEstimatedDate(
                            taskDetails.estimatedCompletionDate,
                          )}
                        </div>
                        <button
                          className="save-estimated-date"
                          type="button"
                          disabled={
                            isSavingEstimatedDate ||
                            estimatedDateDraft ===
                              (taskDetails.estimatedCompletionDate?.slice(
                                0,
                                10,
                              ) ?? "")
                          }
                          onClick={() => void saveEstimatedDate()}
                        >
                          <Save size={16} />
                          {isSavingEstimatedDate ? "Saving..." : "Save date"}
                        </button>
                      </section>
                    </>
                  )}
                {taskDetails &&
                  !taskDetailsLoading &&
                  taskDetailsTab === "history" && (
                    <section className="task-history-section">
                      <h3>Status history</h3>
                      {taskDetails.statusHistory.length === 0 ? (
                        <p className="task-details-state">
                          No status changes have been recorded for this task.
                        </p>
                      ) : (
                        <ol className="task-history-list">
                          {taskDetails.statusHistory.map((entry) => (
                            <li key={entry.id}>
                              <span className="task-history-marker" />
                              <div>
                                <strong>
                                  {entry.fromStatus
                                    ? `${statusTitle(entry.fromStatus)} → ${statusTitle(entry.toStatus)}`
                                    : `Request submitted · ${statusTitle(entry.toStatus)}`}
                                </strong>
                                <time dateTime={entry.changedAt}>
                                  {formatDateTime(entry.changedAt)}
                                </time>
                                <span className="task-history-actor">
                                  {entry.changedBy?.fullName ??
                                    (entry.fromStatus
                                      ? "System"
                                      : "Customer")}
                                </span>
                                {entry.reason && (
                                  <p className="task-history-reason">
                                    <b>Reason</b>
                                    {entry.reason}
                                  </p>
                                )}
                              </div>
                            </li>
                          ))}
                        </ol>
                      )}
                    </section>
                  )}
              </div>
            </aside>
          </>
        )}
        {pendingStatusChange && (
          <div className="modal-backdrop status-change-backdrop">
            <section
              className="task-modal status-change-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="status-change-title"
            >
              <div className="modal-head">
                <div>
                  <span className="modal-kicker status-change-kicker">
                    STATUS CHANGE WARNING
                  </span>
                  <h2 id="status-change-title">
                    {isMovingToCancelled
                      ? "Move task to Cancelled?"
                      : "Move task out of Cancelled?"}
                  </h2>
                  <p>
                    {pendingStatusChange.referenceNumber} will move from{" "}
                    {fromStatusTitle ?? pendingStatusChange.fromStatus} to{" "}
                    {toStatusTitle ?? pendingStatusChange.toStatus}.
                  </p>
                </div>
              </div>
              <div className="status-change-warning" role="alert">
                <AlertTriangle size={19} />
                <p>
                  Enter a reason to continue. It will be saved with this task.
                </p>
              </div>
              <label className="status-change-reason">
                <span>Reason for status change</span>
                <textarea
                  autoFocus
                  required
                  rows={4}
                  maxLength={1000}
                  value={pendingStatusChange.reason}
                  placeholder="Explain why this task is moving to or from Cancelled..."
                  onChange={(event) =>
                    setPendingStatusChange((current) =>
                      current
                        ? { ...current, reason: event.target.value }
                        : current,
                    )
                  }
                />
              </label>
              <p className="status-change-help">
                A reason is required for transitions into or out of Cancelled
                and will remain available on the task.
              </p>
              <div className="modal-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setPendingStatusChange(null)}
                >
                  Keep current state
                </button>
                <button
                  className="confirm-status-change-button"
                  type="button"
                  disabled={!pendingStatusChange.reason.trim()}
                  onClick={confirmStatusChange}
                >
                  Confirm status change
                </button>
              </div>
            </section>
          </div>
        )}

        {toast && (
          <div
            className={`toast${toast.tone === "warning" ? " toast-warning" : ""}`}
            role="status"
          >
            {toast.tone === "warning" ? (
              <AlertTriangle size={17} />
            ) : (
              <CheckCircle2 size={17} />
            )}
            {toast.message}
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
