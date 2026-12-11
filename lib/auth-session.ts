export type AuthSessionEventType = "activity" | "logout" | "login";

export interface AuthSessionEvent {
  type: AuthSessionEventType;
  sessionGeneration: string;
  timestamp: number;
  eventId: string;
}

const SESSION_EVENT_CHANNEL = "aptixon.auth-session";
const SESSION_EVENT_STORAGE_KEY = "aptixon.auth-session.event";
const SESSION_GENERATION_STORAGE_KEY = "aptixon.auth-session.generation";

const subscribers = new Set<
  (event: AuthSessionEvent, origin: "local" | "remote") => void
>();
const seenEventIds = new Set<string>();

let activeGeneration: string | null = null;
let generationInitialized = false;
let channel: BroadcastChannel | null = null;
let listening = false;

function readStoredGeneration() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(SESSION_GENERATION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredGeneration(generation: string | null) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    if (generation) {
      window.localStorage.setItem(
        SESSION_GENERATION_STORAGE_KEY,
        generation,
      );
    } else {
      window.localStorage.removeItem(SESSION_GENERATION_STORAGE_KEY);
    }
  } catch {
    // BroadcastChannel remains available when storage access is denied.
  }
}

export function getSessionGeneration() {
  if (!generationInitialized) {
    activeGeneration = readStoredGeneration();
    generationInitialized = true;
  }

  return activeGeneration;
}

export function setSessionGeneration(
  generation: string,
  expectedGeneration?: string | null,
) {
  const currentGeneration = getSessionGeneration();

  if (
    expectedGeneration !== undefined &&
    currentGeneration !== expectedGeneration
  ) {
    return false;
  }

  const storedGeneration = readStoredGeneration();
  if (
    expectedGeneration !== undefined &&
    storedGeneration &&
    storedGeneration !== expectedGeneration
  ) {
    activeGeneration = storedGeneration;
    return false;
  }

  activeGeneration = generation;
  generationInitialized = true;
  writeStoredGeneration(generation);
  return true;
}

function isAuthSessionEvent(value: unknown): value is AuthSessionEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const event = value as Record<string, unknown>;
  return (
    (event.type === "activity" ||
      event.type === "logout" ||
      event.type === "login") &&
    typeof event.sessionGeneration === "string" &&
    event.sessionGeneration.length > 0 &&
    typeof event.timestamp === "number" &&
    typeof event.eventId === "string" &&
    event.eventId.length > 0
  );
}

function notifySubscribers(
  event: AuthSessionEvent,
  origin: "local" | "remote",
) {
  subscribers.forEach((subscriber) => subscriber(event, origin));
}

function receiveSessionEvent(value: unknown) {
  if (!isAuthSessionEvent(value) || seenEventIds.has(value.eventId)) {
    return;
  }

  seenEventIds.add(value.eventId);
  if (seenEventIds.size > 200) {
    seenEventIds.clear();
    seenEventIds.add(value.eventId);
  }

  const storedGeneration = readStoredGeneration();
  if (
    storedGeneration &&
    storedGeneration !== activeGeneration &&
    generationInitialized
  ) {
    activeGeneration = storedGeneration;
  }

  if (value.type === "login") {
    if (storedGeneration) {
      activeGeneration = storedGeneration;
      generationInitialized = true;
      if (storedGeneration !== value.sessionGeneration) {
        return;
      }
    }
    notifySubscribers(value, "remote");
    return;
  }

  if (value.sessionGeneration !== getSessionGeneration()) {
    return;
  }

  if (value.type === "logout") {
    activeGeneration = null;
    generationInitialized = true;
    writeStoredGeneration(null);
  }

  notifySubscribers(value, "remote");
}

function setupEventListeners() {
  if (listening || typeof window === "undefined") {
    return;
  }

  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(SESSION_EVENT_CHANNEL);
    channel.addEventListener("message", (event: MessageEvent<unknown>) => {
      receiveSessionEvent(event.data);
    });
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== SESSION_EVENT_STORAGE_KEY || !event.newValue) {
      return;
    }

    try {
      receiveSessionEvent(JSON.parse(event.newValue) as unknown);
    } catch {
      return;
    }
  });

  listening = true;
}

function createEvent(
  type: AuthSessionEventType,
  sessionGeneration: string,
): AuthSessionEvent {
  return {
    type,
    sessionGeneration,
    timestamp: Date.now(),
    eventId:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
  };
}

function publishEvent(event: AuthSessionEvent) {
  setupEventListeners();
  channel?.postMessage(event);

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        SESSION_EVENT_STORAGE_KEY,
        JSON.stringify(event),
      );
    } catch {
      // BroadcastChannel is the primary transport where available.
    }
  }
}

export function broadcastAuthSessionEvent(
  type: AuthSessionEventType,
  sessionGeneration = getSessionGeneration(),
) {
  if (!sessionGeneration) {
    return;
  }

  if (
    type !== "login" &&
    sessionGeneration !== getSessionGeneration()
  ) {
    return;
  }

  const event = createEvent(type, sessionGeneration);
  if (type === "login") {
    activeGeneration = sessionGeneration;
    generationInitialized = true;
    writeStoredGeneration(sessionGeneration);
  }
  publishEvent(event);
}

export function terminateAuthSession(sessionGeneration: string | null) {
  const currentGeneration = getSessionGeneration();
  const storedGeneration = readStoredGeneration();

  if (
    !currentGeneration ||
    sessionGeneration !== currentGeneration ||
    (storedGeneration && storedGeneration !== currentGeneration)
  ) {
    return false;
  }

  const event = createEvent("logout", currentGeneration);
  activeGeneration = null;
  generationInitialized = true;
  writeStoredGeneration(null);
  publishEvent(event);
  notifySubscribers(event, "local");
  return true;
}

export function subscribeToAuthSessionEvents(
  subscriber: (
    event: AuthSessionEvent,
    origin: "local" | "remote",
  ) => void,
) {
  setupEventListeners();
  subscribers.add(subscriber);

  return () => {
    subscribers.delete(subscriber);
  };
}
