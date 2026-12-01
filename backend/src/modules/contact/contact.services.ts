import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/env";
import prisma from "../../config/database";
import type { ContactInput } from "./contact.schema";

type ContactDestination = {
  recipient: string;
  subject: string;
  category: string;
};

let transporter: Transporter | undefined;

export function getContactDestination(input: ContactInput): ContactDestination {
  switch (input.enquiryType) {
    case "technology_services":
      return {
        recipient: "infotech@aptixon.com",
        subject: input.subject,
        category: "Technology & Services",
      };
    case "sports_games":
      return {
        recipient: "administrator@aptixon.com",
        subject: `Sports Enquiry - ${input.subject}`,
        category: "Sports & Games",
      };
    case "eventra":
      return {
        recipient: "administrator@aptixon.com",
        subject: `Event Enquiry - ${input.subject}`,
        category: "Eventra",
      };
    case "general_enquiry":
      return {
        recipient: "administrator@aptixon.com",
        subject: input.subject,
        category: "General Enquiry",
      };
  }
}

function getTransporter() {
  if (
    !env.SMTP_HOST ||
    !env.SMTP_PORT ||
    !env.SMTP_USER ||
    !env.SMTP_PASSWORD ||
    !env.SMTP_FROM
  ) {
    throw new Error("SMTP settings are required to send contact enquiries.");
  }

  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASSWORD,
    },
  });

  return transporter;
}

export async function createContactSubmission(input: ContactInput) {
  const destination = getContactDestination(input);
  const mailer = getTransporter();

  const submission = await prisma.contactSubmission.create({
    data: {
      fullName: input.fullName,
      email: input.email.toLowerCase(),
      subject: destination.subject,
      message: input.message,
    },
    select: {
      id: true,
    },
  });

  await mailer.sendMail({
    from: env.SMTP_FROM,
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

  await prisma.contactSubmission.update({
    where: { id: submission.id },
    data: { status: "SENT" },
  });
}