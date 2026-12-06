"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Clock3, MapPin } from "lucide-react";
import { getApiUrl } from "@/lib/api-url";
import { getUiErrorMessage } from "@/lib/ui-errors";
import { useToast } from "@/components/feedback/toast-provider";
import "./eventra-events.css";

type PublicEvent = {
  id: string;
  title: string;
  category: string;
  venue: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
};

type EventsResponse = {
  success: boolean;
  message?: string;
  data?: unknown;
};

function isPublicEvent(value: unknown): value is PublicEvent {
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

export default function EventraEvents() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadEvents() {
      try {
        const response = await fetch(`${getApiUrl()}/api/v1/events`, {
          cache: "no-store",
        });
        const result = (await response.json()) as EventsResponse;

        if (
          !response.ok ||
          !result.success ||
          !Array.isArray(result.data) ||
          !result.data.every(isPublicEvent)
        ) {
          throw new Error(
            "Event listings are temporarily unavailable. Please try again later.",
          );
        }

        if (active) {
          setEvents(result.data);
        }
      } catch (loadError) {
        if (active) {
          const message = getUiErrorMessage(
            loadError,
            "Event listings are temporarily unavailable.",
          );
          setError(message);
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

  return (
    <section className="eventra-public-events" aria-labelledby="eventra-events-title">
      <div className="container">
        <div className="eventra-public-heading">
          <div>
            <span className="eyebrow">EXPERIENCES TO LOOK FORWARD TO</span>
            <h2 id="eventra-events-title">Eventra events</h2>
            <p>Discover the experiences our team is bringing to life.</p>
          </div>
          <span className="eventra-public-heading-mark" aria-hidden="true">
            <CalendarDays size={27} />
          </span>
        </div>

        {isLoading ? (
          <p className="eventra-public-state" role="status">
            Loading events...
          </p>
        ) : error ? (
          <div className="eventra-public-state error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                setError("");
                setIsLoading(true);
                setRetryCount((current) => current + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : events.length ? (
          <div className="eventra-public-grid">
            {events.map((event) => {
              const isPast = new Date(event.startsAt).getTime() < Date.now();

              return (
                <article className="eventra-public-card" key={event.id}>
                  <div className="eventra-public-card-top">
                    <span className="eventra-public-category">
                      {event.category}
                    </span>
                    <span className={isPast ? "past" : "upcoming"}>
                      {isPast ? "Past event" : "Upcoming"}
                    </span>
                  </div>
                  <h3>{event.title}</h3>
                  <p className="eventra-public-description">
                    {event.description}
                  </p>
                  <div className="eventra-public-meta">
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
                      <MapPin size={16} />
                      {event.venue}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="eventra-public-empty">
            <CalendarDays size={27} />
            <strong>New events are on the way</strong>
            <p>There are no events listed right now. Check back soon.</p>
          </div>
        )}
      </div>
    </section>
  );
}
