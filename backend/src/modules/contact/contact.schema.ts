import { z } from "zod";

export const contactSchema = z.object({
  requestKey: z.string().uuid(),
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  enquiryType: z.enum([
    "general_enquiry",
    "technology_services",
    "sports_games",
    "eventra",
  ]),
  subject: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .regex(/^[^\r\n]+$/, "Subject must be a single line"),
  message: z.string().trim().min(1).max(5000),
});

export type ContactInput = z.infer<typeof contactSchema>;