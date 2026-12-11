/// <reference types="node" />

import assert from "node:assert/strict";
import { test } from "node:test";
import { infotechQuoteOptions } from "../lib/infotech-quote-options";
import {
  getLocalTodayIsoDate,
  validateInfotechAge,
  validateInfotechEmail,
  validateInfotechEventDate,
  validateInfotechMobile,
} from "../lib/infotech-quote-validation";
import { quoteSchema } from "../backend/src/modules/quote/quote.schema";

function makeQuoteInput(overrides: Record<string, unknown> = {}) {
  return {
    fullName: "Alex Visitor",
    company: "",
    email: "alex@example.com",
    age: "18",
    phone: "+919876543210",
    eventDate: getLocalTodayIsoDate(),
    websiteType: infotechQuoteOptions.websiteTypes[0],
    pageCount: infotechQuoteOptions.pageCounts[0],
    features: [infotechQuoteOptions.features[0]],
    budget: infotechQuoteOptions.budgets[0],
    timeline: infotechQuoteOptions.timelines[0],
    domain: infotechQuoteOptions.domainOptions[0],
    hosting: infotechQuoteOptions.hostingOptions[0],
    content: infotechQuoteOptions.contentOptions[0],
    design: infotechQuoteOptions.designOptions[0],
    additional: "",
    ...overrides,
  };
}

test("Infotech email validation accepts valid addresses and rejects invalid values", () => {
  assert.equal(validateInfotechEmail("alex@example.com"), null);
  assert.equal(validateInfotechEmail(" alex@example.co.in "), null);
  assert.notEqual(validateInfotechEmail(""), null);
  assert.notEqual(validateInfotechEmail("alex"), null);
  assert.notEqual(validateInfotechEmail("alex@"), null);
  assert.notEqual(validateInfotechEmail("@example.com"), null);
  assert.notEqual(validateInfotechEmail("alex example.com"), null);
  assert.notEqual(validateInfotechEmail("a".repeat(256) + "@example.com"), null);

  assert.equal(
    quoteSchema.safeParse(makeQuoteInput({ email: "alex@example.com" })).success,
    true,
  );
  assert.equal(
    quoteSchema.safeParse(makeQuoteInput({ email: "invalid-email" })).success,
    false,
  );
});

test("Infotech age validation accepts valid ages and rejects invalid values", () => {
  assert.equal(validateInfotechAge("18"), null);
  assert.equal(validateInfotechAge("100"), null);
  assert.notEqual(validateInfotechAge(""), null);
  assert.notEqual(validateInfotechAge("0"), null);
  assert.notEqual(validateInfotechAge("-1"), null);
  assert.notEqual(validateInfotechAge("18.5"), null);
  assert.notEqual(validateInfotechAge("twenty"), null);
  assert.notEqual(validateInfotechAge("18!"), null);
  assert.notEqual(validateInfotechAge("17"), null);
  assert.notEqual(validateInfotechAge("101"), null);
});

test("Infotech mobile validation supports local and country-code formats", () => {
  assert.equal(validateInfotechMobile("9876543210"), null);
  assert.equal(validateInfotechMobile("+919876543210"), null);
  assert.notEqual(validateInfotechMobile(""), null);
  assert.notEqual(validateInfotechMobile("123"), null);
  assert.notEqual(validateInfotechMobile("+1234567890123456"), null);
  assert.notEqual(validateInfotechMobile("phone123"), null);
  assert.notEqual(validateInfotechMobile("+91 9876543210"), null);
  assert.notEqual(validateInfotechMobile("0000000000"), null);
  assert.notEqual(validateInfotechMobile("+000000000"), null);
});

test("Infotech event-date validation accepts today and future dates", () => {
  const today = getLocalTodayIsoDate();
  const future = new Date();
  future.setDate(future.getDate() + 1);
  const futureDate = getLocalTodayIsoDate(future);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  assert.equal(validateInfotechEventDate(today, today), null);
  assert.equal(validateInfotechEventDate(futureDate, today), null);
  assert.notEqual(
    validateInfotechEventDate(getLocalTodayIsoDate(yesterday), today),
    null,
  );
  assert.notEqual(validateInfotechEventDate("2026-02-30", today), null);
  assert.notEqual(validateInfotechEventDate("", today), null);
});

test("quote schema rejects malformed age, mobile, and event-date API requests", () => {
  assert.equal(quoteSchema.safeParse(makeQuoteInput()).success, true);

  for (const age of ["", "0", "-1", "18.5", "twenty", "17", "101"]) {
    assert.equal(quoteSchema.safeParse(makeQuoteInput({ age })).success, false);
  }

  for (const phone of [
    "",
    "123",
    "+1234567890123456",
    "phone123",
    "+91 9876543210",
    "0000000000",
  ]) {
    assert.equal(
      quoteSchema.safeParse(makeQuoteInput({ phone })).success,
      false,
    );
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  for (const eventDate of ["", "2026-02-30", getLocalTodayIsoDate(yesterday)]) {
    assert.equal(
      quoteSchema.safeParse(makeQuoteInput({ eventDate })).success,
      false,
    );
  }
});
