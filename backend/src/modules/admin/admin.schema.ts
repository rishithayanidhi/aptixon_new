
import { z } from "zod";

export const quoteStatusSchema = z.enum([
  "NEW",
  "UNDER_REVIEW",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

export const updateQuoteStatusSchema = z.object({
  status: quoteStatusSchema,
  statusChangeReason: z
    .string()
    .trim()
    .min(1, "A status change reason is required.")
    .max(1000, "Status change reason cannot exceed 1000 characters.")
    .optional(),
});

export const updateQuoteEstimatedDateSchema = z.object({
  estimatedCompletionDate: z.iso.date().nullable(),
});

export const quoteIdSchema = z.object({
  id: z.string().uuid("Invalid quote ID"),
});

export type QuoteStatus = z.infer<typeof quoteStatusSchema>;

export type UpdateQuoteStatusInput = z.infer<
  typeof updateQuoteStatusSchema
>;

export type UpdateQuoteEstimatedDateInput = z.infer<
  typeof updateQuoteEstimatedDateSchema
>;
