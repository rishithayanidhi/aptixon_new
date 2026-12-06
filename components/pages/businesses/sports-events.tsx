"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarDays, Clock3, MapPin, Trophy, Users, X } from "lucide-react";
import { useToast } from "@/components/feedback/toast-provider";
import { getApiUrl } from "@/lib/api-url";
import { getApiErrorMessage, getUiErrorMessage } from "@/lib/ui-errors";
import "./sports-events.css";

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
};

type SportsRegistrationForm = {
  fullName: string;
  email: string;
  phone: string;
  teamName: string;
};

type ApiResponse = {
  success: boolean;
  message?: string;
  data?: unknown;
};

const emptyRegistration: SportsRegistrationForm = {
  fullName: "",
  email: "",
  phone: "",
  teamName: "",
};

function isSportsEvent(value: unknown): value is SportsEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Record<string, unknown>;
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
    (typeof event.endsAt === "string" || event.endsAt === null)
  );
}

function formatEventDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
    timeStyle: "short",
  }).format(date);
}

function getRegistrationClosed(event: SportsEvent) {
  return new Date(event.startsAt).getTime() <= Date.now();
}

export default function SportsEvents() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<SportsEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<SportsEvent | null>(null);
  const [registration, setRegistration] =
    useState<SportsRegistrationForm>(emptyRegistration);
  const [registrationError, setRegistrationError] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadEvents() {
      try {
        const response = await fetch(
          `${getApiUrl()}/api/v1/sports-events`,
          { cache: "no-store" },
        );
        const result = (await response.json()) as ApiResponse;

        if (
          !response.ok ||
          !result.success ||
          !Array.isArray(result.data) ||
          !result.data.every(isSportsEvent)
        ) {
          throw new Error(
            getApiErrorMessage(
              result,
              "Sports events are temporarily unavailable.",
            ),
          );
        }

        if (active) {
          setEvents(result.data);
          setLoadError("");
        }
      } catch (error) {
        if (active) {
          const message = getUiErrorMessage(
            error,
            "Sports events are temporarily unavailable.",
          );
          setLoadError(message);
          showToast(message, "error");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadEvents();
    return () => {
      active = false;
    };
  }, [retryCount, showToast]);

  function openRegistration(event: SportsEvent) {
    setSelectedEvent(event);
    setRegistration(emptyRegistration);
    setRegistrationError("");
    setRegistrationComplete(false);
  }

  async function submitRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedEvent || isRegistering) {
      return;
    }

    setIsRegistering(true);
    setRegistrationError("");

    try {
      const response = await fetch(
        `${getApiUrl()}/api/v1/sports-events/${encodeURIComponent(
          selectedEvent.id,
        )}/register`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: registration.fullName.trim(),
            email: registration.email.trim(),
            phone: registration.phone.trim(),
            teamName: registration.teamName.trim() || null,
          }),
        },
      );
      const result = (await response.json()) as ApiResponse;

      if (!response.ok || !result.success) {
        throw new Error(
          getApiErrorMessage(result, "Unable to submit your registration."),
        );
      }

      setRegistrationComplete(true);
      showToast("Your sports registration was submitted.");
    } catch (error) {
      const message = getUiErrorMessage(
        error,
        "Unable to submit your registration.",
      );
      setRegistrationError(message);
      showToast(message, "error");
    } finally {
      setIsRegistering(false);
    }
  }

  function closeRegistration() {
    if (!isRegistering) {
      setSelectedEvent(null);
      setRegistrationError("");
    }
  }

  return (
    <section
      className="sports-public-events"
      aria-labelledby="sports-events-title"
    >
      <div className="container">
        <div className="sports-public-heading">
          <div>
            <span className="eyebrow">PLAY, COMPETE, CONNECT</span>
            <h2 id="sports-events-title">Upcoming sports events</h2>
            <p>Find your next game and register your team or yourself.</p>
          </div>
          <span className="sports-public-heading-mark" aria-hidden="true">
            <Trophy size={26} />
          </span>
        </div>

        {isLoading ? (
          <p className="sports-public-state" role="status">
            Loading sports events...
          </p>
        ) : loadError ? (
          <div className="sports-public-state error" role="alert">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setLoadError("");
                setRetryCount((current) => current + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : events.length ? (
          <div className="sports-public-grid">
            {events.map((event) => {
              const registrationClosed = getRegistrationClosed(event);

              return (
                <article className="sports-public-card" key={event.id}>
                  <div className="sports-public-card-top">
                    <span className="sports-public-sport">{event.sport}</span>
                    <span
                      className={
                        registrationClosed ? "closed" : "registration-open"
                      }
                    >
                      {registrationClosed ? "Registration closed" : "Open"}
                    </span>
                  </div>
                  <h3>{event.title}</h3>
                  <p className="sports-public-description">
                    {event.description}
                  </p>
                  <div className="sports-public-meta">
                    <span>
                      <CalendarDays size={16} />
                      {formatEventDate(event.startsAt)}
                    </span>
                    {event.endsAt && (
                      <span>
                        <Clock3 size={16} />
                        Ends {formatEventDate(event.endsAt)}
                      </span>
                    )}
                    <span>
                      <Users size={16} />
                      {event.playersPerTeam}{" "}
                      {event.playersPerTeam === 1 ? "player" : "players"} per
                      team · {event.ageCategory}
                    </span>
                    <span>
                      <MapPin size={16} />
                      {event.gameArea}, {event.state}
                    </span>
                  </div>
                  <button
                    className="sports-register-button"
                    type="button"
                    disabled={registrationClosed}
                    onClick={() => openRegistration(event)}
                  >
                    {registrationClosed ? "Registration closed" : "Register"}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="sports-public-empty">
            <Trophy size={27} />
            <strong>New games are on the way</strong>
            <p>There are no sports events open for registration right now.</p>
          </div>
        )}
      </div>

      {selectedEvent && (
        <div
          className="sports-registration-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeRegistration();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeRegistration();
            }
          }}
        >
          <section
            className="sports-registration-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sports-registration-title"
          >
            <header className="sports-registration-header">
              <div>
                <span className="sports-public-sport">
                  {selectedEvent.sport}
                </span>
                <h3 id="sports-registration-title">
                  {registrationComplete
                    ? "Registration received"
                    : `Register for ${selectedEvent.title}`}
                </h3>
                <p>
                  {registrationComplete
                    ? "Our team will follow up using the contact details you provided."
                    : `${selectedEvent.playersPerTeam} players per team · ${selectedEvent.ageCategory}`}
                </p>
              </div>
              <button
                type="button"
                className="sports-registration-close"
                aria-label="Close registration"
                disabled={isRegistering}
                onClick={closeRegistration}
              >
                <X size={19} />
              </button>
            </header>

            {registrationComplete ? (
              <div className="sports-registration-success" role="status">
                <Trophy size={30} />
                <strong>Thank you, {registration.fullName}.</strong>
                <p>Your registration is now with the Sports team.</p>
                <button
                  type="button"
                  className="sports-register-button"
                  onClick={closeRegistration}
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                className="sports-registration-form"
                onSubmit={submitRegistration}
              >
                <label>
                  <span>Contact name</span>
                  <input
                    required
                    minLength={2}
                    maxLength={150}
                    autoComplete="name"
                    value={registration.fullName}
                    onChange={(event) =>
                      setRegistration((current) => ({
                        ...current,
                        fullName: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  <span>Email address</span>
                  <input
                    required
                    type="email"
                    maxLength={255}
                    autoComplete="email"
                    value={registration.email}
                    onChange={(event) =>
                      setRegistration((current) => ({
                        ...current,
                        email: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  <span>Phone number</span>
                  <input
                    required
                    type="tel"
                    minLength={7}
                    maxLength={30}
                    autoComplete="tel"
                    value={registration.phone}
                    onChange={(event) =>
                      setRegistration((current) => ({
                        ...current,
                        phone: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  <span>Team name <small>(optional)</small></span>
                  <input
                    maxLength={150}
                    autoComplete="organization"
                    value={registration.teamName}
                    onChange={(event) =>
                      setRegistration((current) => ({
                        ...current,
                        teamName: event.target.value,
                      }))
                    }
                  />
                </label>
                {registrationError && (
                  <p className="sports-registration-error" role="alert">
                    {registrationError}
                  </p>
                )}
                <footer className="sports-registration-actions">
                  <button
                    type="button"
                    className="sports-registration-cancel"
                    disabled={isRegistering}
                    onClick={closeRegistration}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="sports-register-button"
                    disabled={isRegistering}
                  >
                    {isRegistering ? "Submitting..." : "Submit registration"}
                  </button>
                </footer>
              </form>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
