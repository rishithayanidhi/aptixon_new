"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  CalendarDays,
  Clock3,
  Globe,
  LayoutDashboard,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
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
import { useToast } from "@/components/feedback/toast-provider";
import "./sports-admin-dashboard.css";

type SportsEvent = {
  id: string;
  title: string;
  sport: string;
  playersPerTeam: number;
  ageCategory: string;
  state: string;
  gameArea: string;
  description: string;
  published: boolean;
  startsAt: string;
  endsAt: string | null;
  _count: { registrations: number };
};

type EventForm = Omit<SportsEvent, "id" | "_count" | "startsAt" | "endsAt"> & {
  startsAt: string;
  endsAt: string;
};

type SportsRegistration = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  teamName: string | null;
  createdAt: string;
  event: {
    id: string;
    title: string;
    sport: string;
    playersPerTeam: number;
    startsAt: string;
  };
};

type ApiResponse = {
  success: boolean;
  message?: string;
  code?: string;
  data?: unknown;
};

type DashboardSection = "overview" | "events" | "registrations";

const emptyForm: EventForm = {
  title: "",
  sport: "",
  playersPerTeam: 1,
  ageCategory: "",
  state: "",
  gameArea: "",
  description: "",
  published: true,
  startsAt: "",
  endsAt: "",
};

function isSportsEvent(value: unknown): value is SportsEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Record<string, unknown>;
  const counts = event._count;
  return (
    typeof event.id === "string" &&
    typeof event.title === "string" &&
    typeof event.sport === "string" &&
    typeof event.playersPerTeam === "number" &&
    typeof event.ageCategory === "string" &&
    typeof event.state === "string" &&
    typeof event.gameArea === "string" &&
    typeof event.description === "string" &&
    typeof event.published === "boolean" &&
    typeof event.startsAt === "string" &&
    (typeof event.endsAt === "string" || event.endsAt === null) &&
    typeof counts === "object" &&
    counts !== null &&
    "registrations" in counts &&
    typeof counts.registrations === "number"
  );
}

function isSportsRegistration(value: unknown): value is SportsRegistration {
  if (!value || typeof value !== "object") {
    return false;
  }

  const registration = value as Record<string, unknown>;
  const event = registration.event;
  return (
    typeof registration.id === "string" &&
    typeof registration.fullName === "string" &&
    typeof registration.email === "string" &&
    typeof registration.phone === "string" &&
    (typeof registration.teamName === "string" ||
      registration.teamName === null) &&
    typeof registration.createdAt === "string" &&
    typeof event === "object" &&
    event !== null &&
    "id" in event &&
    typeof event.id === "string" &&
    "title" in event &&
    typeof event.title === "string" &&
    "sport" in event &&
    typeof event.sport === "string" &&
    "playersPerTeam" in event &&
    typeof event.playersPerTeam === "number" &&
    "startsAt" in event &&
    typeof event.startsAt === "string"
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function toLocalDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function sortEvents(events: SportsEvent[]) {
  return [...events].sort(
    (first, second) =>
      new Date(first.startsAt).getTime() -
      new Date(second.startsAt).getTime(),
  );
}

export default function SportsAdminDashboard({
  ventureNavigation,
}: {
  ventureNavigation: ReactNode;
}) {
  const { showToast } = useToast();
  const [activeSection, setActiveSection] =
    useState<DashboardSection>("overview");
  const [events, setEvents] = useState<SportsEvent[]>([]);
  const [registrations, setRegistrations] = useState<SportsRegistration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const requestEpoch = useRef(0);
  const protectedRequestController = useRef(new AbortController());

  const clearProtectedState = useCallback(() => {
    requestEpoch.current += 1;
    protectedRequestController.current.abort();
    protectedRequestController.current = new AbortController();
    setEvents([]);
    setRegistrations([]);
    setIsLoading(false);
    setHasLoaded(false);
    setIsSaving(false);
    setBusyEventId(null);
    setError("");
    setNotice("");
    setIsFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }, []);

  const loadData = useCallback(async () => {
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setIsLoading(true);
    setError("");

    try {
      const baseUrl = `${getApiUrl()}/api/v1/admin/sports-events`;
      const [eventsResponse, registrationsResponse] = await Promise.all([
        fetch(baseUrl, {
          credentials: "include",
          cache: "no-store",
          signal: requestSignal,
        }),
        fetch(`${baseUrl}/registrations`, {
          credentials: "include",
          cache: "no-store",
          signal: requestSignal,
        }),
      ]);
      const [eventsResult, registrationsResult] = (await Promise.all([
        eventsResponse.json(),
        registrationsResponse.json(),
      ])) as [ApiResponse, ApiResponse];

      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }

      if (eventsResponse.status === 401 || registrationsResponse.status === 401) {
        const code =
          eventsResponse.status === 401
            ? eventsResult.code
            : registrationsResult.code;
        terminateAuthSession(sessionGeneration);
        window.location.assign(getLoginRedirectHref(code));
        return;
      }

      if (eventsResponse.status === 403 || registrationsResponse.status === 403) {
        clearProtectedState();
        window.location.assign(ADMIN_ACCESS_DENIED_ROUTE);
        return;
      }

      if (
        !eventsResponse.ok ||
        !eventsResult.success ||
        !Array.isArray(eventsResult.data) ||
        !eventsResult.data.every(isSportsEvent)
      ) {
        throw new Error(
          getApiErrorMessage(eventsResult, "Unable to load sports events."),
        );
      }

      if (
        !registrationsResponse.ok ||
        !registrationsResult.success ||
        !Array.isArray(registrationsResult.data) ||
        !registrationsResult.data.every(isSportsRegistration)
      ) {
        throw new Error(
          getApiErrorMessage(
            registrationsResult,
            "Unable to load sports registrations.",
          ),
        );
      }

      setEvents(sortEvents(eventsResult.data));
      setRegistrations(registrationsResult.data);
      setHasLoaded(true);
    } catch (loadError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(
        loadError,
        "Unable to load the Sports workspace.",
      );
      setError(message);
      showToast(message, "error");
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setIsLoading(false);
      }
    }
  }, [clearProtectedState, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(
    () =>
      subscribeToAuthSessionEvents((event) => {
        if (event.type === "logout") {
          clearProtectedState();
        } else if (event.type === "login") {
          clearProtectedState();
        }
      }),
    [clearProtectedState],
  );

  const eventCounts = useMemo(() => {
    const now = Date.now();
    const upcoming = events.filter(
      (event) => new Date(event.startsAt).getTime() >= now,
    );

    return {
      upcoming,
      registrations: registrations.length,
    };
  }, [events, registrations]);

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setIsFormOpen(true);
  }

  function openEditForm(event: SportsEvent) {
    setEditingId(event.id);
    setForm({
      title: event.title,
      sport: event.sport,
      playersPerTeam: event.playersPerTeam,
      ageCategory: event.ageCategory,
      state: event.state,
      gameArea: event.gameArea,
      description: event.description,
      published: event.published,
      startsAt: toLocalDateTime(event.startsAt),
      endsAt: event.endsAt ? toLocalDateTime(event.endsAt) : "",
    });
    setError("");
    setIsFormOpen(true);
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) {
      return;
    }

    const startsAt = new Date(form.startsAt);
    const endsAt = form.endsAt ? new Date(form.endsAt) : null;
    if (
      Number.isNaN(startsAt.getTime()) ||
      (endsAt && Number.isNaN(endsAt.getTime()))
    ) {
      const message = "Enter a valid start and end date.";
      setError(message);
      showToast(message, "error");
      return;
    }

    if (endsAt && endsAt <= startsAt) {
      const message = "The end date and time must be after the start.";
      setError(message);
      showToast(message, "error");
      return;
    }

    const payload = {
      title: form.title.trim(),
      sport: form.sport.trim(),
      playersPerTeam: Number(form.playersPerTeam),
      ageCategory: form.ageCategory.trim(),
      state: form.state.trim(),
      gameArea: form.gameArea.trim(),
      description: form.description.trim(),
      published: form.published,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt?.toISOString() ?? null,
    };

    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${getApiUrl()}/api/v1/admin/sports-events${
          editingId ? `/${encodeURIComponent(editingId)}` : ""
        }`,
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: requestSignal,
        },
      );
      const result = (await response.json()) as ApiResponse;
      const savedEvent = result.data;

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

      if (!response.ok || !result.success || !isSportsEvent(savedEvent)) {
        throw new Error(
          getApiErrorMessage(
            result,
            editingId
              ? "Unable to update this sports event."
              : "Unable to create this sports event.",
          ),
        );
      }

      setEvents((current) =>
        sortEvents(
          editingId
            ? current.map((item) =>
                item.id === savedEvent.id ? savedEvent : item,
              )
            : [...current, savedEvent],
        ),
      );
      const successMessage = editingId
        ? savedEvent.published
          ? "Sports event updated."
          : "Sports event saved as a draft."
        : savedEvent.published
          ? "Sports event created and published."
          : "Sports event saved as a draft.";
      setNotice(successMessage);
      showToast(successMessage);
      setIsFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch (saveError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(
        saveError,
        "Unable to save this sports event.",
      );
      setError(message);
      showToast(message, "error");
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setIsSaving(false);
      }
    }
  }

  async function deleteEvent(event: SportsEvent) {
    if (
      busyEventId ||
      !window.confirm(
        `Delete "${event.title}" and its registrations? This cannot be undone.`,
      )
    ) {
      return;
    }

    setBusyEventId(event.id);
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${getApiUrl()}/api/v1/admin/sports-events/${encodeURIComponent(
          event.id,
        )}`,
        {
          method: "DELETE",
          credentials: "include",
          signal: requestSignal,
        },
      );
      const result = (await response.json()) as ApiResponse;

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

      if (!response.ok || !result.success) {
        throw new Error(
          getApiErrorMessage(result, "Unable to delete this sports event."),
        );
      }

      setEvents((current) => current.filter((item) => item.id !== event.id));
      setRegistrations((current) =>
        current.filter((item) => item.event.id !== event.id),
      );
      setNotice("Sports event and its registrations deleted.");
      showToast("Sports event and registrations deleted.", "destructive");
    } catch (deleteError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(
        deleteError,
        "Unable to delete this sports event.",
      );
      setError(message);
      showToast(message, "error");
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setBusyEventId(null);
      }
    }
  }

  async function publishEvent(event: SportsEvent) {
    if (busyEventId || event.published) {
      return;
    }

    setBusyEventId(event.id);
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${getApiUrl()}/api/v1/admin/sports-events/${encodeURIComponent(
          event.id,
        )}/publish`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ published: true }),
          signal: requestSignal,
        },
      );
      const result = (await response.json()) as ApiResponse;
      const updatedEvent = result.data;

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
        !isSportsEvent(updatedEvent) ||
        !updatedEvent.published
      ) {
        throw new Error(
          getApiErrorMessage(result, "Unable to publish this sports event."),
        );
      }

      setEvents((current) =>
        sortEvents(
          current.map((item) =>
            item.id === updatedEvent.id ? updatedEvent : item,
          ),
        ),
      );
      setNotice("Sports event published on the website.");
      showToast("Sports event published on the website.");
    } catch (publishError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(
        publishError,
        "Unable to publish this sports event.",
      );
      setError(message);
      showToast(message, "error");
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setBusyEventId(null);
      }
    }
  }

  const upcomingEvents = eventCounts.upcoming.slice(0, 4);

  return (
    <section
      className="sports-admin-layout"
      aria-label="Sports event management"
    >
      <aside className="sports-admin-sidebar">
        <div className="sports-admin-brand">
          <span className="sports-admin-brand-mark">
            <Trophy size={19} />
          </span>
          <span>
            <strong>SPORTS</strong>
            <small>Events & tournaments</small>
          </span>
        </div>
        <span className="sports-sidebar-label">WORKSPACE</span>
        <nav className="sports-admin-nav" aria-label="Sports workspace">
          <button
            type="button"
            className={activeSection === "overview" ? "active" : ""}
            aria-current={activeSection === "overview" ? "page" : undefined}
            onClick={() => setActiveSection("overview")}
          >
            <LayoutDashboard size={18} />
            Overview
          </button>
          <button
            type="button"
            className={activeSection === "events" ? "active" : ""}
            aria-current={activeSection === "events" ? "page" : undefined}
            onClick={() => setActiveSection("events")}
          >
            <CalendarDays size={18} />
            Events
            <span className="sports-nav-count">
              {hasLoaded ? events.length : "—"}
            </span>
          </button>
          <button
            type="button"
            className={activeSection === "registrations" ? "active" : ""}
            aria-current={
              activeSection === "registrations" ? "page" : undefined
            }
            onClick={() => setActiveSection("registrations")}
          >
            <Users size={18} />
            Registrations
            <span className="sports-nav-count">
              {hasLoaded ? registrations.length : "—"}
            </span>
          </button>
        </nav>
      </aside>

      <div className="sports-admin-content">
        <header className="sports-admin-heading">
          <div className="sports-admin-heading-copy">
            <span className="sports-admin-eyebrow">SPORTS WORKSPACE</span>
            <h2>
              {activeSection === "overview"
                ? "Overview"
                : activeSection === "events"
                  ? "Manage sports events"
                  : "Event registrations"}
            </h2>
            <p>
              {activeSection === "overview"
                ? "Manage upcoming games, tournaments and registrations."
                : activeSection === "events"
                  ? "Create events and publish them for players to join."
                  : "Review players and teams registered through the website."}
            </p>
          </div>
          <div className="sports-admin-heading-right">
            {ventureNavigation}
            <div className="sports-admin-heading-actions">
              <button
                type="button"
                className="sports-refresh-button"
                onClick={() => void loadData()}
                disabled={isLoading}
                aria-label="Refresh sports events and registrations"
              >
                <RefreshCw size={17} />
              </button>
              <button
                type="button"
                className="sports-create-button"
                onClick={openCreateForm}
              >
                <Plus size={18} />
                Add event
              </button>
            </div>
          </div>
        </header>

        {error && (
          <div className="sports-admin-alert" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="sports-admin-notice" role="status">
            {notice}
          </div>
        )}

        {activeSection === "overview" ? (
          <div className="sports-overview">
            <div className="sports-stat-grid">
              <article className="sports-stat-card">
                <span className="sports-stat-icon blue">
                  <CalendarDays size={20} />
                </span>
                <div>
                  <span>Total events</span>
                  <strong>{isLoading || !hasLoaded ? "—" : events.length}</strong>
                </div>
              </article>
              <article className="sports-stat-card">
                <span className="sports-stat-icon green">
                  <Clock3 size={20} />
                </span>
                <div>
                  <span>Upcoming</span>
                  <strong>
                    {isLoading || !hasLoaded
                      ? "—"
                      : eventCounts.upcoming.length}
                  </strong>
                </div>
              </article>
              <article className="sports-stat-card">
                <span className="sports-stat-icon amber">
                  <Users size={20} />
                </span>
                <div>
                  <span>Registrations</span>
                  <strong>
                    {isLoading || !hasLoaded
                      ? "—"
                      : eventCounts.registrations}
                  </strong>
                </div>
              </article>
            </div>

            <section className="sports-admin-panel">
              <div className="sports-panel-heading">
                <div>
                  <h3>Upcoming events</h3>
                  <p>Your next scheduled games and tournaments.</p>
                </div>
                <button
                  type="button"
                  className="sports-text-button"
                  onClick={() => setActiveSection("events")}
                >
                  View all events
                </button>
              </div>
              {isLoading && !hasLoaded ? (
                <p className="sports-admin-state" role="status">
                  Loading sports events...
                </p>
              ) : !hasLoaded ? (
                <p className="sports-admin-state" role="status">
                  Sports information is unavailable. Use refresh to try again.
                </p>
              ) : upcomingEvents.length ? (
                <div className="sports-upcoming-list">
                  {upcomingEvents.map((event) => (
                    <article className="sports-upcoming-row" key={event.id}>
                      <span className="sports-upcoming-icon">
                        <Trophy size={18} />
                      </span>
                      <div className="sports-upcoming-info">
                        <strong>{event.title}</strong>
                        <span>
                          {formatDate(event.startsAt)} · {event.gameArea},{" "}
                          {event.state}
                        </span>
                      </div>
                      <span className="sports-sport-pill">{event.sport}</span>
                      {!event.published && (
                        <span className="sports-draft-pill">Draft</span>
                      )}
                      <button
                        type="button"
                        className="sports-icon-button"
                        aria-label={`Edit ${event.title}`}
                        onClick={() => openEditForm(event)}
                      >
                        <Pencil size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="sports-admin-empty">
                  <Trophy size={28} />
                  <strong>No upcoming events yet</strong>
                  <p>Add a game or tournament to publish it on the website.</p>
                  <button
                    type="button"
                    className="sports-text-button"
                    onClick={openCreateForm}
                  >
                    Create your first event
                  </button>
                </div>
              )}
            </section>
          </div>
        ) : activeSection === "events" ? (
          <section className="sports-admin-panel sports-events-panel">
            <div className="sports-panel-heading">
              <div>
                <h3>All sports events</h3>
                <p>
                  {events.length} event{events.length === 1 ? "" : "s"}
                </p>
              </div>
              <span className="sports-public-label">
                <span className="sports-live-indicator" />
                Published events appear publicly
              </span>
            </div>
            {isLoading && !hasLoaded ? (
              <p className="sports-admin-state" role="status">
                Loading sports events...
              </p>
            ) : !hasLoaded ? (
              <p className="sports-admin-state" role="status">
                Sports event information is unavailable. Use refresh to try
                again.
              </p>
            ) : events.length ? (
              <div className="sports-event-list">
                {events.map((event) => {
                  const isPast =
                    new Date(event.startsAt).getTime() < Date.now();

                  return (
                    <article className="sports-event-row" key={event.id}>
                      <span className="sports-event-date-tile">
                        <CalendarDays size={20} />
                      </span>
                      <div className="sports-event-main">
                        <div className="sports-event-title-line">
                          <h4>{event.title}</h4>
                          <span className={isPast ? "past" : "upcoming"}>
                            {isPast ? "Past" : "Upcoming"}
                          </span>
                          <span
                            className={`sports-publication-status ${
                              event.published ? "published" : "draft"
                            }`}
                          >
                            {event.published ? "Published" : "Draft"}
                          </span>
                        </div>
                        <div className="sports-event-meta">
                          <span>{event.sport}</span>
                          <span>
                            <Users size={14} />
                            {event.playersPerTeam} per team · {event.ageCategory}
                          </span>
                          <span>
                            <Clock3 size={14} />
                            {formatDate(event.startsAt)}
                          </span>
                          <span>
                            <MapPin size={14} />
                            {event.gameArea}, {event.state}
                          </span>
                          <span>
                            <Users size={14} />
                            {event._count.registrations} registered
                          </span>
                        </div>
                        <p>{event.description}</p>
                      </div>
                      <div className="sports-event-actions">
                        {!event.published && (
                          <button
                            type="button"
                            className="sports-publish-button"
                            disabled={busyEventId !== null}
                            onClick={() => void publishEvent(event)}
                          >
                            <Globe size={14} />
                            {busyEventId === event.id
                              ? "Publishing..."
                              : "Publish"}
                          </button>
                        )}
                        <button
                          type="button"
                          className="sports-icon-button"
                          aria-label={`Edit ${event.title}`}
                          onClick={() => openEditForm(event)}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          type="button"
                          className="sports-icon-button danger"
                          aria-label={`Delete ${event.title}`}
                          disabled={busyEventId === event.id}
                          onClick={() => void deleteEvent(event)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="sports-admin-empty">
                <Trophy size={28} />
                <strong>No sports events added yet</strong>
                <p>
                  Create an event and choose whether to publish it or save it
                  as a draft.
                </p>
                <button
                  type="button"
                  className="sports-create-button"
                  onClick={openCreateForm}
                >
                  <Plus size={17} />
                  Add first event
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="sports-admin-panel sports-registrations-panel">
            <div className="sports-panel-heading">
              <div>
                <h3>Player and team registrations</h3>
                <p>
                  {registrations.length} registration
                  {registrations.length === 1 ? "" : "s"} received
                </p>
              </div>
            </div>
            {isLoading && !hasLoaded ? (
              <p className="sports-admin-state" role="status">
                Loading registrations...
              </p>
            ) : !hasLoaded ? (
              <p className="sports-admin-state" role="status">
                Registration information is unavailable. Use refresh to try
                again.
              </p>
            ) : registrations.length ? (
              <div className="sports-registration-list">
                {registrations.map((registration) => (
                  <article
                    className="sports-registration-row"
                    key={registration.id}
                  >
                    <div className="sports-registration-person">
                      <strong>{registration.teamName || registration.fullName}</strong>
                      {registration.teamName && (
                        <span>Contact: {registration.fullName}</span>
                      )}
                      <a href={`mailto:${registration.email}`}>
                        {registration.email}
                      </a>
                      <a href={`tel:${registration.phone}`}>
                        {registration.phone}
                      </a>
                    </div>
                    <div className="sports-registration-event">
                      <strong>{registration.event.title}</strong>
                      <span>
                        {registration.event.sport} ·{" "}
                        {registration.event.playersPerTeam} players per team
                      </span>
                      <span>{formatDate(registration.event.startsAt)}</span>
                    </div>
                    <div className="sports-registration-submitted">
                      <span>Registered</span>
                      <strong>{formatDate(registration.createdAt)}</strong>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="sports-admin-empty">
                <Users size={28} />
                <strong>No registrations yet</strong>
                <p>
                  Website registrations will appear here after players or teams
                  sign up.
                </p>
              </div>
            )}
          </section>
        )}
      </div>

      {isFormOpen && (
        <div
          className="sports-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSaving) {
              setIsFormOpen(false);
              setError("");
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !isSaving) {
              setIsFormOpen(false);
              setError("");
            }
          }}
        >
          <section
            className="sports-event-form-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sports-form-title"
          >
            <header className="sports-form-header">
              <div>
                <span className="sports-admin-eyebrow">
                  {editingId ? "UPDATE SPORTS EVENT" : "NEW SPORTS EVENT"}
                </span>
                <h3 id="sports-form-title">
                  {editingId ? "Edit event details" : "Create a sports event"}
                </h3>
                <p>
                  {form.published
                    ? "This event will be visible on the Sports website."
                    : "This event will be saved as a draft until published."}
                </p>
              </div>
              <button
                type="button"
                className="sports-icon-button"
                aria-label="Close event form"
                disabled={isSaving}
                onClick={() => {
                  setIsFormOpen(false);
                  setError("");
                }}
              >
                <X size={19} />
              </button>
            </header>
            <form className="sports-event-form" onSubmit={saveEvent}>
              <div className="sports-form-grid">
                <label className="sports-form-field full-width">
                  <span>Event name</span>
                  <input
                    required
                    maxLength={150}
                    value={form.title}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    placeholder="e.g. City Football Cup"
                  />
                </label>
                <label className="sports-form-field">
                  <span>Sport</span>
                  <input
                    required
                    maxLength={80}
                    value={form.sport}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        sport: event.target.value,
                      }))
                    }
                    placeholder="Football, badminton..."
                  />
                </label>
                <label className="sports-form-field">
                  <span>Players per team</span>
                  <input
                    required
                    type="number"
                    min={1}
                    max={1000}
                    step={1}
                    value={form.playersPerTeam}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        playersPerTeam: Number(event.target.value),
                      }))
                    }
                  />
                </label>
                <label className="sports-form-field">
                  <span>Age category</span>
                  <input
                    required
                    maxLength={80}
                    value={form.ageCategory}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        ageCategory: event.target.value,
                      }))
                    }
                    placeholder="Under 16, Open..."
                  />
                </label>
                <label className="sports-form-field">
                  <span>State</span>
                  <input
                    required
                    maxLength={100}
                    value={form.state}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        state: event.target.value,
                      }))
                    }
                    placeholder="State or territory"
                  />
                </label>
                <label className="sports-form-field full-width">
                  <span>Game area / venue</span>
                  <input
                    required
                    maxLength={200}
                    value={form.gameArea}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        gameArea: event.target.value,
                      }))
                    }
                    placeholder="Ground, sports complex, or playing area"
                  />
                </label>
                <label className="sports-form-field">
                  <span>Starts</span>
                  <input
                    required
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        startsAt: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="sports-form-field">
                  <span>Ends <small>(optional)</small></span>
                  <input
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        endsAt: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="sports-form-field full-width">
                  <span>Description</span>
                  <textarea
                    required
                    maxLength={5000}
                    rows={4}
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    placeholder="Share event details and how teams can take part..."
                  />
                </label>
                <label className="sports-publish-toggle">
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        published: event.target.checked,
                      }))
                    }
                  />
                  <span>
                    <strong>Publish this event on the website</strong>
                    <small>
                      Uncheck to save it as a draft. Draft events cannot accept
                      registrations.
                    </small>
                  </span>
                </label>
              </div>
              {error && (
                <p className="sports-form-error" role="alert">
                  {error}
                </p>
              )}
              <footer className="sports-form-footer">
                <button
                  type="button"
                  className="sports-cancel-button"
                  disabled={isSaving}
                  onClick={() => {
                    setIsFormOpen(false);
                    setError("");
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sports-create-button"
                  disabled={isSaving}
                >
                  {isSaving
                    ? "Saving..."
                    : editingId
                      ? "Save changes"
                      : form.published
                        ? "Publish event"
                        : "Save as draft"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
