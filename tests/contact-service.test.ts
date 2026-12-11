/// <reference types="node" />

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ContactIdempotencyConflictError,
  createContactSubmission,
  getContactDestination,
  type ContactServiceDependencies,
} from "../backend/src/modules/contact/contact.services";
import { contactSchema, type ContactInput } from "../backend/src/modules/contact/contact.schema";
import { postContactSubmission } from "../lib/contact-submission";

type TestRecord = {
  id: string;
  requestKey: string | null;
  fullName: string;
  email: string;
  enquiryType: string | null;
  subject: string | null;
  message: string;
  status: string;
  updatedAt: Date;
};

function makeInput(
  enquiryType: ContactInput["enquiryType"] = "general_enquiry",
  requestKey = "2bf24763-8666-47c0-bada-b6f986b46531",
): ContactInput {
  return {
    requestKey,
    fullName: "Alex Visitor",
    email: "Alex@example.test",
    enquiryType,
    subject: "A question",
    message: "Please contact me about this.",
  };
}

function makeDependencies(options: {
  verifyError?: Error;
  sendError?: Error;
  onCreateMailer?: (records: Map<string, TestRecord>) => void;
} = {}) {
  const records = new Map<string, TestRecord>();
  const sentEmails: Array<{
    from: string;
    to: string;
    replyTo: string;
    subject: string;
    text: string;
  }> = [];
  let createCount = 0;
  let verifyCount = 0;
  let sendCount = 0;

  const dependencies: ContactServiceDependencies = {
    store: {
      async findByRequestKey(requestKey) {
        return records.get(requestKey) ?? null;
      },
      async create(input) {
        if (records.has(input.requestKey)) {
          throw Object.assign(new Error("Unique constraint"), {
            code: "P2002",
          });
        }

        createCount += 1;
        const record: TestRecord = {
          id: `submission-${createCount}`,
          requestKey: input.requestKey,
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          enquiryType: input.enquiryType,
          subject: input.subject,
          message: input.message,
          status: "PENDING",
          updatedAt: new Date(),
        };
        records.set(input.requestKey, record);
        return record;
      },
      async claimForDelivery(id, staleBefore) {
        const record = Array.from(records.values()).find(
          (item) => item.id === id,
        );
        if (!record) {
          return false;
        }

        const eligible =
          record.status === "NEW" ||
          record.status === "PENDING" ||
          record.status === "EMAIL_FAILED" ||
          (record.status === "SENDING" &&
            record.updatedAt.getTime() < staleBefore.getTime());
        if (!eligible) {
          return false;
        }

        record.status = "SENDING";
        record.updatedAt = new Date();
        return true;
      },
      async updateStatus(id, status) {
        const record = Array.from(records.values()).find(
          (item) => item.id === id,
        );
        assert.ok(record);
        record.status = status;
        record.updatedAt = new Date();
      },
    },
    createMailer() {
      options.onCreateMailer?.(records);
      return {
        from: "verified-sender@example.test",
        async verify() {
          verifyCount += 1;
          if (options.verifyError) {
            throw options.verifyError;
          }
        },
        async sendMail(email) {
          sendCount += 1;
          sentEmails.push(email);
          if (options.sendError) {
            throw options.sendError;
          }
          return { accepted: [email.to] };
        },
      };
    },
  };

  return {
    dependencies,
    records,
    sentEmails,
    get createCount() {
      return createCount;
    },
    get verifyCount() {
      return verifyCount;
    },
    get sendCount() {
      return sendCount;
    },
  };
}

test("each contact category routes to its configured company recipient", () => {
  const cases: Array<{
    enquiryType: ContactInput["enquiryType"];
    recipient: string;
    category: string;
  }> = [
    {
      enquiryType: "general_enquiry",
      recipient: "administrator@aptixon.com",
      category: "General Enquiry",
    },
    {
      enquiryType: "technology_services",
      recipient: "infotech@aptixon.com",
      category: "Technology & Services",
    },
    {
      enquiryType: "sports_games",
      recipient: "administrator@aptixon.com",
      category: "Sports & Games",
    },
    {
      enquiryType: "eventra",
      recipient: "administrator@aptixon.com",
      category: "Eventra",
    },
  ];

  for (const item of cases) {
    const destination = getContactDestination({
      enquiryType: item.enquiryType,
      subject: "A question",
    });
    assert.equal(destination.recipient, item.recipient);
    assert.equal(destination.category, item.category);
    assert.equal(destination.subject, `${item.category} - A question`);
  }
});

test("contact validation rejects enquiry categories not offered by the form", () => {
  const result = contactSchema.safeParse({
    ...makeInput(),
    enquiryType: "technical_support",
  });
  assert.equal(result.success, false);
});

test("persists an enquiry as EMAIL_FAILED when SMTP configuration is missing", async () => {
  let mailerCreatedAfterPersist = false;
  const harness = makeDependencies({
    onCreateMailer: (records) => {
      mailerCreatedAfterPersist =
        records.size === 1 &&
        Array.from(records.values())[0]?.status === "SENDING";
      throw Object.assign(new Error("SMTP settings are required."), {
        code: "SMTP_CONFIG_MISSING",
      });
    },
  });

  const result = await createContactSubmission(
    makeInput(),
    harness.dependencies,
  );

  assert.deepEqual(result, { status: "email_failed" });
  assert.equal(mailerCreatedAfterPersist, true);
  assert.equal(
    Array.from(harness.records.values())[0]?.status,
    "EMAIL_FAILED",
  );
});

test("records SMTP authentication failures without exposing SMTP details", async () => {
  const harness = makeDependencies({
    verifyError: Object.assign(new Error("private smtp response"), {
      code: "EAUTH",
    }),
  });

  const result = await createContactSubmission(
    makeInput(),
    harness.dependencies,
  );

  assert.deepEqual(result, { status: "email_failed" });
  assert.equal(harness.verifyCount, 1);
  assert.equal(harness.sendCount, 0);
  assert.equal(
    Array.from(harness.records.values())[0]?.status,
    "EMAIL_FAILED",
  );
});

test("records SMTP recipient rejection after persisting the submission", async () => {
  const harness = makeDependencies({
    sendError: Object.assign(new Error("private smtp response"), {
      code: "EENVELOPE",
    }),
  });

  const result = await createContactSubmission(
    makeInput(),
    harness.dependencies,
  );

  assert.deepEqual(result, { status: "email_failed" });
  assert.equal(harness.records.size, 1);
  assert.equal(
    Array.from(harness.records.values())[0]?.status,
    "EMAIL_FAILED",
  );
});

test("sends from the company sender and replies to the visitor", async () => {
  const harness = makeDependencies();

  const result = await createContactSubmission(
    makeInput("technology_services"),
    harness.dependencies,
  );

  assert.deepEqual(result, { status: "sent", duplicate: false });
  assert.equal(harness.sentEmails[0]?.from, "verified-sender@example.test");
  assert.equal(harness.sentEmails[0]?.to, "infotech@aptixon.com");
  assert.equal(harness.sentEmails[0]?.replyTo, "Alex@example.test");
  assert.equal(
    harness.sentEmails[0]?.subject,
    "Technology & Services - A question",
  );
  assert.match(harness.sentEmails[0]?.text ?? "", /Name: Alex Visitor/);
  assert.match(harness.sentEmails[0]?.text ?? "", /Email: Alex@example\.test/);
  assert.match(harness.sentEmails[0]?.text ?? "", /Enquiry type: Technology & Services/);
  assert.match(harness.sentEmails[0]?.text ?? "", /Please contact me about this\./);
  assert.equal(
    Array.from(harness.records.values())[0]?.status,
    "SENT",
  );
});

test("retries the same failed request key without creating another submission", async () => {
  const options: { sendError?: Error } = {
    sendError: new Error("temporary SMTP failure"),
  };
  const first = makeDependencies(options);
  const input = makeInput();
  await createContactSubmission(input, first.dependencies);
  options.sendError = undefined;

  const result = await createContactSubmission(input, first.dependencies);

  assert.deepEqual(result, { status: "sent", duplicate: true });
  assert.equal(first.createCount, 1);
  assert.equal(
    Array.from(first.records.values())[0]?.status,
    "SENT",
  );
  assert.equal(first.sendCount, 2);
});

test("completed duplicate requests do not create or send a second enquiry", async () => {
  const harness = makeDependencies();
  const input = makeInput();

  assert.deepEqual(
    await createContactSubmission(input, harness.dependencies),
    { status: "sent", duplicate: false },
  );
  assert.deepEqual(
    await createContactSubmission(input, harness.dependencies),
    { status: "sent", duplicate: true },
  );
  assert.equal(harness.createCount, 1);
  assert.equal(harness.sendCount, 1);
});

test("concurrent retries for one request key send only one email", async () => {
  const harness = makeDependencies();
  const input = makeInput();

  const results = await Promise.all([
    createContactSubmission(input, harness.dependencies),
    createContactSubmission(input, harness.dependencies),
  ]);

  assert.equal(harness.createCount, 1);
  assert.equal(harness.sendCount, 1);
  assert.equal(results.filter((result) => result.status === "sent").length, 1);
  assert.equal(results.filter((result) => result.status === "pending").length, 1);
});

test("rejects reuse of a request key for changed enquiry data", async () => {
  const harness = makeDependencies();
  const original = makeInput();
  await createContactSubmission(original, harness.dependencies);

  await assert.rejects(
    createContactSubmission(
      { ...original, message: "A different enquiry." },
      harness.dependencies,
    ),
    ContactIdempotencyConflictError,
  );
  assert.equal(harness.createCount, 1);
});

test("frontend submission helper recognizes successful delivery responses", async () => {
  const { requestKey, ...payload } = makeInput();
  let postedBody: Record<string, unknown> | undefined;
  const fetcher: typeof fetch = async (input, init) => {
    assert.equal(input, "https://api.example.test/api/v1/contact");
    assert.equal(init?.method, "POST");
    postedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        success: true,
        message: "Thank you. Your enquiry has been sent to the appropriate team.",
      }),
      { status: 201 },
    );
  };

  const result = await postContactSubmission(
    "https://api.example.test",
    payload,
    requestKey,
    fetcher,
  );

  assert.deepEqual(result, {
    success: true,
    message: "Thank you. Your enquiry has been sent to the appropriate team.",
  });
  assert.equal(postedBody?.requestKey, requestKey);
});

test("frontend submission helper preserves the saved-but-undelivered message", async () => {
  const { requestKey, ...payload } = makeInput();
  const deliveryFailureMessage =
    "We received your enquiry, but could not deliver it to our team right now. Please try again shortly.";
  const fetcher: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        success: false,
        persisted: true,
        message: deliveryFailureMessage,
      }),
      { status: 503 },
    );

  const result = await postContactSubmission(
    "https://api.example.test",
    payload,
    requestKey,
    fetcher,
  );

  assert.deepEqual(result, {
    success: false,
    message: deliveryFailureMessage,
  });
});
