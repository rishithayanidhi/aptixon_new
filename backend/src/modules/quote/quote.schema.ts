
import { z } from "zod";
import { infotechQuoteOptions } from "../../../../lib/infotech-quote-options";
import {
  getLocalTodayIsoDate,
  INFOTECH_MAX_AGE,
  INFOTECH_MIN_AGE,
  isValidCalendarDate,
  validateInfotechEmail,
  validateInfotechMobile,
} from "../../../../lib/infotech-quote-validation";

const ageSchema = z
  .union([z.string(), z.number()])
  .transform((value, ctx) => {
    if (typeof value === "string" && !/^\d+$/.test(value.trim())) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a whole-number age without letters or special characters.",
      });
      return z.NEVER;
    }

    const age = typeof value === "number" ? value : Number(value.trim());
    if (!Number.isInteger(age) || age <= 0) {
      ctx.addIssue({
        code: "custom",
        message: "Age must be a positive whole number.",
      });
      return z.NEVER;
    }

    if (age < INFOTECH_MIN_AGE || age > INFOTECH_MAX_AGE) {
      ctx.addIssue({
        code: "custom",
        message: `Age must be between ${INFOTECH_MIN_AGE} and ${INFOTECH_MAX_AGE}.`,
      });
      return z.NEVER;
    }

    return age;
  });

export const quoteSchema = z.object({
  fullName: z.string().trim().min(2).max(150),

  company: z.string().trim().max(150).default(""),

  email: z
    .string()
    .trim()
    .max(255)
    .superRefine((value, ctx) => {
      const error = validateInfotechEmail(value);
      if (error) {
        ctx.addIssue({
          code: "custom",
          message: error,
        });
      }
    }),

  age: ageSchema,

  phone: z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (validateInfotechMobile(value)) {
        ctx.addIssue({
          code: "custom",
          message: validateInfotechMobile(value) ?? "Invalid mobile number.",
        });
      }
    }),

  eventDate: z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (!value) {
        ctx.addIssue({ code: "custom", message: "Event date is required." });
        return;
      }
      if (!isValidCalendarDate(value)) {
        ctx.addIssue({ code: "custom", message: "Enter a valid event date." });
        return;
      }
      if (value < getLocalTodayIsoDate()) {
        ctx.addIssue({
          code: "custom",
          message: "Please select today or a future event date.",
        });
      }
    }),

  websiteType: z.enum(infotechQuoteOptions.websiteTypes),

  pageCount: z.enum(infotechQuoteOptions.pageCounts),

  features: z
    .array(z.enum(infotechQuoteOptions.features))
    .min(1)
    .max(infotechQuoteOptions.features.length),

  budget: z.enum(infotechQuoteOptions.budgets),

  timeline: z.enum(infotechQuoteOptions.timelines),

  domain: z.enum(infotechQuoteOptions.domainOptions),

  hosting: z.enum(infotechQuoteOptions.hostingOptions),

  content: z.enum(infotechQuoteOptions.contentOptions),

  design: z.enum(infotechQuoteOptions.designOptions),

  additional: z.string().trim().max(5000).default(""),
});

export type QuoteInput = z.infer<typeof quoteSchema>;
