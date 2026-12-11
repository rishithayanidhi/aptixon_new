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
import "./eventra-admin-dashboard.css";

type EventraEvent = {
  id: string;
  title: string;
  category: string;
  venue: string;
  description: string;
  published: boolean;
  startsAt: string;
  endsAt: string | null;
};

type EventForm = {
  title: string;
  category: string;
  venue: string;
  description: string;
  published: boolean;
  startsAt: string;
  endsAt: string;
};

type EventsResponse = {
  success: boolean;
  message?: string;
  code?: string;
  data?: unknown;
};

type EventFormPayload = Omit<EventForm, "startsAt" | "endsAt"> & {
  startsAt: string;
  endsAt: string | null;
};

const emptyForm: EventForm = {
  title: "",
  category: "",
  venue: "",
  description: "",
  published: true,
  startsAt: "",
  endsAt: "",
};

function isEventraEvent(value: unknown): value is EventraEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Record<string, unknown>;

  return (
    typeof event.id === "string" &&
    typeof event.title === "string" &&
    typeof event.category === "string" &&
    typeof event.venue === "string" &&
    typeof event.description === "string" &&
    typeof event.published === "boolean" &&
    typeof event.startsAt === "string" &&
    (typeof event.endsAt === "string" || event.endsAt === null)
  );
}

function formatEventDate(value: string) {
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

function sortEvents(events: EventraEvent[]) {
  return [...events].sort(
    (first, second) =>
      new Date(first.startsAt).getTime() -
      new Date(second.startsAt).getTime(),
  );
}

function getResponseMessage(result: EventsResponse, fallback: string) {
  return getApiErrorMessage(result, fallback);
}

export default function EventraAdminDashboard({
  ventureNavigation,
}: {
  ventureNavigation: ReactNode;
}) {
  const { showToast } = useToast();
  const [activeSection, setActiveSection] = useState<"overview" | "events">(
    "overview",
  );
  const [events, setEvents] = useState<EventraEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedEvents, setHasLoadedEvents] = useState(false);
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
    setIsLoading(false);
    setHasLoadedEvents(false);
    setIsSaving(false);
    setBusyEventId(null);
    setError("");
    setNotice("");
    setIsFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }, []);

  const loadEvents = useCallback(async () => {
    const requestEpochAtStart = requestEpoch.current;
    const requestSignal = protectedRequestController.current.signal;
    const sessionGeneration = getSessionGeneration();
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${getApiUrl()}/api/v1/admin/eventra-events`,
        {
          credentials: "include",
          cache: "no-store",
          signal: requestSignal,
        },
      );
      const result = (await response.json()) as EventsResponse;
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
        !Array.isArray(result.data) ||
        !result.data.every(isEventraEvent)
      ) {
        throw new Error(
          getResponseMessage(result, "Unable to load Eventra events."),
        );
      }

      setEvents(sortEvents(result.data));
      setHasLoadedEvents(true);
    } catch (loadError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(
        loadError,
        "Unable to load Eventra events.",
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
    void loadEvents();
  }, [loadEvents]);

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
      total: events.length,
      upcoming,
      past: events.length - upcoming.length,
    };
  }, [events]);

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setIsFormOpen(true);
  }

  function openEditForm(event: EventraEvent) {
    setEditingId(event.id);
    setForm({
      title: event.title,
      category: event.category,
      venue: event.venue,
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

    const previousPublished = editingId
      ? events.find((item) => item.id === editingId)?.published
      : undefined;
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

    const payload: EventFormPayload = {
      title: form.title.trim(),
      category: form.category.trim(),
      venue: form.venue.trim(),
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
        `${getApiUrl()}/api/v1/admin/eventra-events${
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
      const result = (await response.json()) as EventsResponse;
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

      if (!response.ok || !result.success || !isEventraEvent(savedEvent)) {
        throw new Error(
          getResponseMessage(
            result,
            editingId ? "Unable to update this event." : "Unable to create this event.",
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
        ? previousPublished === savedEvent.published
          ? "Event updated."
          : savedEvent.published
            ? "Event published on the public website."
            : "Event unpublished from the public website."
        : savedEvent.published
          ? "Event created and published."
          : "Event saved as a draft.";
      setNotice(successMessage);
      showToast(successMessage);
      setIsFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch (saveError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(saveError, "Unable to save this event.");
      setError(message);
      showToast(message, "error");
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setIsSaving(false);
      }
    }
  }

  async function removeEvent(event: EventraEvent) {
    if (
      busyEventId ||
      !window.confirm(`Delete "${event.title}"? This cannot be undone.`)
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
        `${getApiUrl()}/api/v1/admin/eventra-events/${encodeURIComponent(
          event.id,
        )}`,
        {
          method: "DELETE",
          credentials: "include",
          signal: requestSignal,
        },
      );
      const result = (await response.json()) as EventsResponse;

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
        throw new Error(getResponseMessage(result, "Unable to delete this event."));
      }

      setEvents((current) => current.filter((item) => item.id !== event.id));
      setNotice("Event deleted.");
      showToast("Event deleted.", "destructive");
    } catch (removeError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(
        removeError,
        "Unable to delete this event.",
      );
      setError(message);
      showToast(message, "error");
    } finally {
      if (requestEpoch.current === requestEpochAtStart) {
        setBusyEventId(null);
      }
    }
  }

  async function publishEvent(event: EventraEvent) {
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
        `${getApiUrl()}/api/v1/admin/eventra-events/${encodeURIComponent(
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
      const result = (await response.json()) as EventsResponse;
      const publishedEvent = result.data;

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
        !isEventraEvent(publishedEvent) ||
        !publishedEvent.published
      ) {
        throw new Error(
          getResponseMessage(result, "Unable to publish this event."),
        );
      }

      setEvents((current) =>
        sortEvents(
          current.map((item) =>
            item.id === publishedEvent.id ? publishedEvent : item,
          ),
        ),
      );
      setNotice("Event published on the public website.");
      showToast("Event published on the public website.");
    } catch (publishError) {
      if (requestEpoch.current !== requestEpochAtStart) {
        return;
      }
      const message = getUiErrorMessage(
        publishError,
        "Unable to publish this event.",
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
    <section className="eventra-admin-layout" aria-label="Eventra event management">
      <aside className="eventra-admin-sidebar">
        <div className="eventra-admin-brand">
          <span className="eventra-admin-brand-mark">E</span>
          <span>
            <strong>EVENTRA</strong>
            <small>Event management</small>
          </span>
        </div>
        <span className="eventra-sidebar-label">WORKSPACE</span>
        <nav className="eventra-admin-nav" aria-label="Eventra workspace">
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
            <span className="eventra-nav-count">
              {hasLoadedEvents ? events.length : "—"}
            </span>
          </button>
        </nav>
      </aside>

      <div className="eventra-admin-content">
        <header className="eventra-admin-heading">
          <div className="eventra-admin-heading-copy">
            <span className="eventra-admin-eyebrow">EVENTRA WORKSPACE</span>
            <h2>{activeSection === "overview" ? "Overview" : "Manage events"}</h2>
            <p>
              {activeSection === "overview"
                ? "See what is happening across your Eventra calendar."
                : "Create events and choose when visitors can see them."}
            </p>
          </div>
          <div className="eventra-admin-heading-right">
            {ventureNavigation}
            <div className="eventra-admin-heading-actions">
              <button
                type="button"
                className="eventra-refresh-button"
                onClick={() => void loadEvents()}
                disabled={isLoading}
                aria-label="Refresh events"
              >
                <RefreshCw size={17} />
              </button>
              <button
                type="button"
                className="eventra-create-button"
                onClick={openCreateForm}
              >
                <Plus size={18} />
                Add event
              </button>
            </div>
          </div>
        </header>

        {error && (
          <div className="eventra-admin-alert" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="eventra-admin-notice" role="status">
            {notice}
          </div>
        )}

        {activeSection === "overview" ? (
          <div className="eventra-overview">
            <div className="eventra-stat-grid">
              <article className="eventra-stat-card">
                <span className="eventra-stat-icon violet">
                  <CalendarDays size={20} />
                </span>
                <div>
                  <span>Total events</span>
                  <strong>
                    {isLoading || !hasLoadedEvents ? "—" : eventCounts.total}
                  </strong>
                </div>
              </article>
              <article className="eventra-stat-card">
                <span className="eventra-stat-icon green">
                  <Clock3 size={20} />
                </span>
                <div>
                  <span>Upcoming</span>
                  <strong>
                    {isLoading || !hasLoadedEvents
                      ? "—"
                      : eventCounts.upcoming.length}
                  </strong>
                </div>
              </article>
              <article className="eventra-stat-card">
                <span className="eventra-stat-icon slate">
                  <MapPin size={20} />
                </span>
                <div>
                  <span>Past events</span>
                  <strong>
                    {isLoading || !hasLoadedEvents ? "—" : eventCounts.past}
                  </strong>
                </div>
              </article>
            </div>

            <section className="eventra-admin-panel">
              <div className="eventra-panel-heading">
                <div>
                  <h3>Upcoming events</h3>
                  <p>Your next scheduled experiences.</p>
                </div>
                <button
                  type="button"
                  className="eventra-text-button"
                  onClick={() => setActiveSection("events")}
                >
                  View all events
                </button>
              </div>
              {isLoading && !hasLoadedEvents ? (
                <p className="eventra-admin-state" role="status">
                  Loading events...
                </p>
              ) : !hasLoadedEvents ? (
                <p className="eventra-admin-state" role="status">
                  Event information is unavailable. Use refresh to try again.
                </p>
              ) : upcomingEvents.length ? (
                <div className="eventra-upcoming-list">
                  {upcomingEvents.map((event) => (
                    <article className="eventra-upcoming-row" key={event.id}>
                      <span className="eventra-upcoming-date">
                        <CalendarDays size={18} />
                      </span>
                      <div className="eventra-upcoming-info">
                        <strong>{event.title}</strong>
                        <span>
                          {formatEventDate(event.startsAt)} · {event.venue}
                        </span>
                      </div>
                      <span className="eventra-category-pill">
                        {event.category}
                      </span>
                      {!event.published && (
                        <span className="eventra-draft-pill">Draft</span>
                      )}
                      <button
                        type="button"
                        className="eventra-icon-button"
                        aria-label={`Edit ${event.title}`}
                        onClick={() => openEditForm(event)}
                      >
                        <Pencil size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="eventra-admin-empty">
                  <CalendarDays size={28} />
                  <strong>No upcoming events yet</strong>
                  <p>Add an event to publish it on the public Eventra page.</p>
                  <button
                    type="button"
                    className="eventra-text-button"
                    onClick={openCreateForm}
                  >
                    Create your first event
                  </button>
                </div>
              )}
            </section>
          </div>
        ) : (
          <section className="eventra-admin-panel eventra-events-panel">
            <div className="eventra-panel-heading">
              <div>
                <h3>All events</h3>
                <p>
                  {events.length} event{events.length === 1 ? "" : "s"}
                </p>
              </div>
              <span className="eventra-public-label">
                <span className="eventra-live-indicator" />
                Public
              </span>
            </div>
            {isLoading && !hasLoadedEvents ? (
              <p className="eventra-admin-state" role="status">
                Loading events...
              </p>
            ) : !hasLoadedEvents ? (
              <p className="eventra-admin-state" role="status">
                Event information is unavailable. Use refresh to try again.
              </p>
            ) : events.length ? (
              <div className="eventra-event-list">
                {events.map((event) => {
                  const isPast = new Date(event.startsAt).getTime() < Date.now();

                  return (
                    <article className="eventra-event-row" key={event.id}>
                      <div className="eventra-event-date-tile">
                        <CalendarDays size={20} />
                      </div>
                      <div className="eventra-event-main">
                        <div className="eventra-event-title-line">
                          <h4>{event.title}</h4>
                          <span className={isPast ? "past" : "upcoming"}>
                            {isPast ? "Past" : "Upcoming"}
                          </span>
                          <span
                            className={`eventra-publication-status ${
                              event.published ? "published" : "draft"
                            }`}
                          >
                            {event.published ? "Published" : "Draft"}
                          </span>
                        </div>
                        <div className="eventra-event-meta">
                          <span>{event.category}</span>
                          <span>
                            <Clock3 size={14} />
                            {formatEventDate(event.startsAt)}
                          </span>
                          <span>
                            <MapPin size={14} />
                            {event.venue}
                          </span>
                        </div>
                        <p>{event.description}</p>
                      </div>
                      <div className="eventra-event-actions">
                        {!event.published && (
                          <button
                            type="button"
                            className="eventra-publish-button"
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
                          className="eventra-icon-button"
                          aria-label={`Edit ${event.title}`}
                          onClick={() => openEditForm(event)}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          type="button"
                          className="eventra-icon-button danger"
                          aria-label={`Delete ${event.title}`}
                          disabled={busyEventId === event.id}
                          onClick={() => void removeEvent(event)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="eventra-admin-empty">
                <CalendarDays size={28} />
                <strong>No events added yet</strong>
                <p>
                  Create an event and choose whether to publish it or save it
                  as a draft.
                </p>
                <button
                  type="button"
                  className="eventra-create-button"
                  onClick={openCreateForm}
                >
                  <Plus size={17} />
                  Add first event
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {isFormOpen && (
        <div
          className="eventra-modal-backdrop"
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
            className="eventra-event-form-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="eventra-form-title"
          >
            <header className="eventra-form-header">
              <div>
                <span className="eventra-admin-eyebrow">
                  {editingId ? "UPDATE EVENT" : "NEW EVENT"}
                </span>
                <h3 id="eventra-form-title">
                  {editingId ? "Edit event details" : "Create an event"}
                </h3>
                <p>
                  {form.published
                    ? "This event will be visible to everyone on the Eventra website."
                    : "This event will be saved as a draft and stay off the public website."}
                </p>
              </div>
              <button
                type="button"
                className="eventra-icon-button"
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
            <form className="eventra-event-form" onSubmit={saveEvent}>
              <div className="eventra-form-grid">
                <label className="eventra-form-field full-width">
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
                    placeholder="e.g. Summer Music Festival"
                  />
                </label>
                <label className="eventra-publish-toggle">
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
                      Uncheck this box to save the event without publishing it.
                    </small>
                  </span>
                </label>
                <label className="eventra-form-field">
                  <span>Category</span>
                  <input
                    required
                    maxLength={80}
                    value={form.category}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        category: event.target.value,
                      }))
                    }
                    placeholder="Concert, conference..."
                  />
                </label>
                <label className="eventra-form-field">
                  <span>Venue</span>
                  <input
                    required
                    maxLength={200}
                    value={form.venue}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        venue: event.target.value,
                      }))
                    }
                    placeholder="Venue or location"
                  />
                </label>
                <label className="eventra-form-field">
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
                <label className="eventra-form-field">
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
                <label className="eventra-form-field full-width">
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
                    placeholder="Share what attendees can expect..."
                  />
                </label>
              </div>
              {error && (
                <p className="eventra-form-error" role="alert">
                  {error}
                </p>
              )}
              <footer className="eventra-form-footer">
                <button
                  type="button"
                  className="eventra-cancel-button"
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
                  className="eventra-create-button"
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
