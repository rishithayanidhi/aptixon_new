import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/env";
import prisma from "../../config/database";
import type { ContactInput } from "./contact.schema";

type ContactDestination = {
  recipient: string;
  category: string;
  subject: string;
};

type ContactRecord = {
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

type ContactEmail = {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
};

export type ContactSubmissionStore = {
  findByRequestKey(requestKey: string): Promise<ContactRecord | null>;
  create(input: ContactInput): Promise<ContactRecord>;
  claimForDelivery(id: string, staleBefore: Date): Promise<boolean>;
  updateStatus(id: string, status: ContactDeliveryStatus): Promise<void>;
};

export type ContactMailer = {
  from: string;
  verify(): Promise<unknown>;
  sendMail(email: ContactEmail): Promise<{ accepted: unknown[] }>;
};

export type ContactServiceDependencies = {
  store: ContactSubmissionStore;
  createMailer(): ContactMailer;
};

type ContactDeliveryStatus = "PENDING" | "SENDING" | "SENT" | "EMAIL_FAILED";

type ContactSubmissionResult =
  | { status: "sent"; duplicate: boolean }
  | { status: "pending" }
  | { status: "email_failed" };

const DELIVERY_LEASE_MS = 2 * 60 * 1000;

const destinations: Record<
  ContactInput["enquiryType"],
  { recipient: string; category: string }
> = {
  general_enquiry: {
    recipient: "administrator@aptixon.com",
    category: "General Enquiry",
  },
  technology_services: {
    recipient: "infotech@aptixon.com",
    category: "Technology & Services",
  },
  sports_games: {
    recipient: "administrator@aptixon.com",
    category: "Sports & Games",
  },
  eventra: {
    recipient: "administrator@aptixon.com",
    category: "Eventra",
  },
};

let transporter: Transporter | undefined;

export function getContactDestination(
  input: Pick<ContactInput, "enquiryType" | "subject">,
): ContactDestination {
  const destination = destinations[input.enquiryType];

  if (!destination) {
    throw new Error("Unsupported contact enquiry type.");
  }

  return {
    ...destination,
    subject: `${destination.category} - ${input.subject}`,
  };
}

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    throw Object.assign(
      new Error("SMTP settings are required to send contact enquiries."),
      { code: "SMTP_CONFIG_MISSING" },
    );
  }

  transporter ??= nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASSWORD,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  return { transporter, from: SMTP_FROM };
}

const productionDependencies: ContactServiceDependencies = {
  store: {
    async findByRequestKey(requestKey) {
      return prisma.contactSubmission.findUnique({
        where: { requestKey },
        select: {
          id: true,
          requestKey: true,
          fullName: true,
          email: true,
          enquiryType: true,
          subject: true,
          message: true,
          status: true,
          updatedAt: true,
        },
      });
    },
    async create(input) {
      return prisma.contactSubmission.create({
        data: {
          requestKey: input.requestKey,
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          enquiryType: input.enquiryType,
          subject: input.subject,
          message: input.message,
          status: "PENDING",
        },
        select: {
          id: true,
          requestKey: true,
          fullName: true,
          email: true,
          enquiryType: true,
          subject: true,
          message: true,
          status: true,
          updatedAt: true,
        },
      });
    },
    async claimForDelivery(id, staleBefore) {
      const result = await prisma.contactSubmission.updateMany({
        where: {
          id,
          OR: [
            { status: "NEW" },
            { status: "PENDING" },
            { status: "EMAIL_FAILED" },
            { status: "SENDING", updatedAt: { lt: staleBefore } },
          ],
        },
        data: { status: "SENDING" },
      });
      return result.count === 1;
    },
    async updateStatus(id, status) {
      await prisma.contactSubmission.update({
        where: { id },
        data: { status },
        select: { id: true },
      });
    },
  },
  createMailer() {
    const { transporter: mailer, from } = getTransporter();
    return {
      from,
      verify: () => mailer.verify(),
      async sendMail(email) {
        const result = await mailer.sendMail(email);
        return { accepted: result.accepted ?? [] };
      },
    };
  },
};

export class ContactIdempotencyConflictError extends Error {
  constructor() {
    super("The request key was already used for a different enquiry.");
    this.name = "ContactIdempotencyConflictError";
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function matchesSubmission(record: ContactRecord, input: ContactInput) {
  return (
    record.fullName === input.fullName &&
    record.email === input.email.toLowerCase() &&
    record.enquiryType === input.enquiryType &&
    record.subject === input.subject &&
    record.message === input.message
  );
}

async function findOrCreateSubmission(
  input: ContactInput,
  store: ContactSubmissionStore,
) {
  let submission = await store.findByRequestKey(input.requestKey);
  let duplicate = submission !== null;

  if (!submission) {
    try {
      submission = await store.create(input);
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }

      submission = await store.findByRequestKey(input.requestKey);
      if (!submission) {
        throw error;
      }
      duplicate = true;
    }
  }

  if (!matchesSubmission(submission, input)) {
    throw new ContactIdempotencyConflictError();
  }

  return { submission, duplicate };
}

function getErrorCode(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }

  return undefined;
}

export async function createContactSubmission(
  input: ContactInput,
  dependencies: ContactServiceDependencies = productionDependencies,
): Promise<ContactSubmissionResult> {
  const destination = getContactDestination(input);
  const { submission, duplicate } = await findOrCreateSubmission(
    input,
    dependencies.store,
  );

  if (submission.status === "SENT") {
    return { status: "sent", duplicate: true };
  }

  const staleBefore = new Date(Date.now() - DELIVERY_LEASE_MS);
  if (
    submission.status === "SENDING" &&
    submission.updatedAt.getTime() >= staleBefore.getTime()
  ) {
    return { status: "pending" };
  }

  const claimed = await dependencies.store.claimForDelivery(
    submission.id,
    staleBefore,
  );
  if (!claimed) {
    const current = await dependencies.store.findByRequestKey(input.requestKey);
    return current?.status === "SENT"
      ? { status: "sent", duplicate: true }
      : { status: "pending" };
  }

  try {
    const mailer = dependencies.createMailer();
    await mailer.verify();
    const result = await mailer.sendMail({
      from: mailer.from,
      to: destination.recipient,
      replyTo: input.email,
      subject: destination.subject,
      text: [
        `Name: ${input.fullName}`,
        `Email: ${input.email}`,
        `Enquiry type: ${destination.category}`,
        `Subject: ${input.subject}`,
        "",
        "Message:",
        input.message,
      ].join("\n"),
    });

    if (result.accepted.length === 0) {
      throw Object.assign(
        new Error("SMTP rejected the contact enquiry recipient."),
        { code: "SMTP_RECIPIENT_REJECTED" },
      );
    }
  } catch (error) {
    console.error("Contact enquiry email delivery failed.", {
      submissionId: submission.id,
      code: getErrorCode(error),
    });
    await dependencies.store.updateStatus(submission.id, "EMAIL_FAILED");
    return { status: "email_failed" };
  }

  await dependencies.store.updateStatus(submission.id, "SENT");
  return { status: "sent", duplicate };
}
