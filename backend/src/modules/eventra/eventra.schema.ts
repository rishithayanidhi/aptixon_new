import { z } from "zod";

export const eventraEventSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    category: z.string().trim().min(1).max(80),
    venue: z.string().trim().min(1).max(200),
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

export const eventraPublicationSchema = z.object({
  published: z.boolean(),
});

export type EventraPublicationInput = z.infer<
  typeof eventraPublicationSchema
>;

export const eventraEventIdSchema = z.object({
  id: z.string().uuid(),
});

export type EventraEventInput = z.infer<typeof eventraEventSchema>;
