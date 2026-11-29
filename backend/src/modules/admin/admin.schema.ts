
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
});

export const quoteIdSchema = z.object({
  id: z.string().uuid("Invalid quote ID"),
});

export type QuoteStatus = z.infer<typeof quoteStatusSchema>;

export type UpdateQuoteStatusInput = z.infer<
  typeof updateQuoteStatusSchema
>;
