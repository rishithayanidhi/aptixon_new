import { z } from "zod";

export const sportsEventSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    sport: z.string().trim().min(1).max(80),
    playersPerTeam: z.number().int().min(1).max(1000),
    ageCategory: z.string().trim().min(1).max(80),
    state: z.string().trim().min(1).max(100),
    gameArea: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(5000),
    published: z.boolean().default(true),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime().nullable(),
  })
  .superRefine((event, context) => {
    if (
      event.endsAt &&
      new Date(event.endsAt).getTime() <= new Date(event.startsAt).getTime()
    ) {
      context.addIssue({
        code: "custom",
        message: "End date and time must be after the start date and time.",
        path: ["endsAt"],
      });
    }
  });

export const sportsRegistrationSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(255)
    .transform((email) => email.toLowerCase()),
  phone: z.string().trim().min(7).max(30),
  teamName: z.string().trim().max(150).nullable(),
});

export const sportsPublicationSchema = z.object({
  published: z.boolean(),
});

export const sportsEventIdSchema = z.object({
  id: z.string().uuid(),
});

export type SportsEventInput = z.infer<typeof sportsEventSchema>;
export type SportsRegistrationInput = z.infer<
  typeof sportsRegistrationSchema
>;
export type SportsPublicationInput = z.infer<typeof sportsPublicationSchema>;
