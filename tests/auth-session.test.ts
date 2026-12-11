/// <reference types="node" />

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  broadcastAuthSessionEvent,
  getSessionGeneration,
  setSessionGeneration,
  subscribeToAuthSessionEvents,
  terminateAuthSession,
  type AuthSessionEvent,
} from "../lib/auth-session";

type MessageListener = (event: MessageEvent<unknown>) => void;

class TestBroadcastChannel {
  static channels = new Set<TestBroadcastChannel>();
  private readonly listeners = new Set<MessageListener>();

  constructor(readonly name: string) {
    TestBroadcastChannel.channels.add(this);
  }

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    if (type === "message" && typeof listener === "function") {
      this.listeners.add(listener as MessageListener);
    }
  }

  postMessage(data: unknown) {
    for (const channel of TestBroadcastChannel.channels) {
      if (channel.name === this.name && channel !== this) {
        channel.listeners.forEach((listener) => {
          listener({ data } as MessageEvent<unknown>);
        });
      }
    }
  }

  close() {
    TestBroadcastChannel.channels.delete(this);
  }
}

test("session events are generation-scoped and contain no credentials", () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const previousBroadcastChannel = Object.getOwnPropertyDescriptor(
    globalThis,
    "BroadcastChannel",
  );
  const values = new Map<string, string>();
  const storageListeners = new Set<(event: StorageEvent) => void>();

  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  const browserWindow = {
    localStorage,
    addEventListener: (
      type: string,
      listener: EventListenerOrEventListenerObject,
    ) => {
      if (type === "storage" && typeof listener === "function") {
        storageListeners.add(listener as (event: StorageEvent) => void);
      }
    },
  };

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: browserWindow,
  });
  Object.defineProperty(globalThis, "BroadcastChannel", {
    configurable: true,
    value: TestBroadcastChannel,
  });

  const oldGeneration = "00000000-0000-4000-8000-000000000001";
  const newGeneration = "00000000-0000-4000-8000-000000000002";
  const received: AuthSessionEvent[] = [];
  const origins: string[] = [];
  const unsubscribe = subscribeToAuthSessionEvents((event, origin) => {
    received.push(event);
    origins.push(origin);
  });
  const peer = new TestBroadcastChannel("aptixon.auth-session");
  const outbound: AuthSessionEvent[] = [];
  peer.addEventListener("message", ((event: MessageEvent<unknown>) => {
    outbound.push(event.data as AuthSessionEvent);
  }) as EventListener);

  try {
    setSessionGeneration(oldGeneration);
    broadcastAuthSessionEvent("activity", oldGeneration);
    assert.equal(outbound.at(-1)?.type, "activity");
    assert.equal(outbound.at(-1)?.sessionGeneration, oldGeneration);
    assert.deepEqual(
      Object.keys(outbound.at(-1) ?? {}).sort(),
      ["eventId", "sessionGeneration", "timestamp", "type"],
    );
    assert.doesNotMatch(
      JSON.stringify(outbound.at(-1)),
      /token|cookie|password|credential/i,
    );

    setSessionGeneration(newGeneration);
    peer.postMessage({
      type: "logout",
      sessionGeneration: oldGeneration,
      timestamp: Date.now(),
      eventId: "old-generation-logout",
    });
    peer.postMessage({
      type: "activity",
      sessionGeneration: oldGeneration,
      timestamp: Date.now(),
      eventId: "old-generation-activity",
    });
    assert.equal(getSessionGeneration(), newGeneration);
    assert.equal(received.length, 0);

    peer.postMessage({
      type: "login",
      sessionGeneration: newGeneration,
      timestamp: Date.now(),
      eventId: "new-generation-login",
    });
    assert.equal(received.at(-1)?.type, "login");
    assert.equal(received.at(-1)?.sessionGeneration, newGeneration);
    assert.equal(origins.at(-1), "remote");

    const storageEvent = {
      key: "aptixon.auth-session.event",
      newValue: JSON.stringify({
        type: "login",
        sessionGeneration: newGeneration,
        timestamp: Date.now(),
        eventId: "storage-fallback-login",
      }),
    } as StorageEvent;
    storageListeners.forEach((listener) => listener(storageEvent));
    assert.equal(received.at(-1)?.eventId, "storage-fallback-login");

    peer.postMessage({
      type: "logout",
      sessionGeneration: newGeneration,
      timestamp: Date.now(),
      eventId: "current-generation-logout",
    });
    assert.equal(getSessionGeneration(), null);
    assert.equal(received.at(-1)?.type, "logout");

    setSessionGeneration(oldGeneration);
    setSessionGeneration(newGeneration);
    assert.equal(terminateAuthSession(oldGeneration), false);
    assert.equal(getSessionGeneration(), newGeneration);
    assert.equal(terminateAuthSession(newGeneration), true);
    assert.equal(outbound.at(-1)?.type, "logout");
    assert.equal(origins.at(-1), "local");
  } finally {
    unsubscribe();
    peer.close();

    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }

    if (previousBroadcastChannel) {
      Object.defineProperty(
        globalThis,
        "BroadcastChannel",
        previousBroadcastChannel,
      );
    } else {
      Reflect.deleteProperty(globalThis, "BroadcastChannel");
    }
  }
});
