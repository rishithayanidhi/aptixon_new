import prisma from "../../config/database";
import type { EventraEventInput } from "./eventra.schema";

export class EventraServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "EventraServiceError";
  }
}

const eventFields = {
  id: true,
  title: true,
  category: true,
  venue: true,
  description: true,
  published: true,
  startsAt: true,
  endsAt: true,
} as const;

export function getEventraEvents() {
  return prisma.eventraEvent.findMany({
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: eventFields,
  });
}

export function getPublishedEventraEvents() {
  return prisma.eventraEvent.findMany({
    where: { published: true },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: eventFields,
  });
}

export function createEventraEvent(input: EventraEventInput) {
  return prisma.eventraEvent.create({
    data: {
      ...input,
      startsAt: new Date(input.startsAt),
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
    },
    select: eventFields,
  });
}

export async function setEventraEventPublished(
  id: string,
  published: boolean,
) {
  try {
    return await prisma.eventraEvent.update({
      where: { id },
      data: { published },
      select: eventFields,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      throw new EventraServiceError("Event not found.", 404);
    }

    throw error;
  }
}

export async function updateEventraEvent(
  id: string,
  input: EventraEventInput,
) {
  try {
    return await prisma.eventraEvent.update({
      where: { id },
      data: {
        ...input,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
      },
      select: eventFields,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      throw new EventraServiceError("Event not found.", 404);
    }

    throw error;
  }
}

export async function deleteEventraEvent(id: string) {
  try {
    return await prisma.eventraEvent.delete({
      where: { id },
      select: { id: true },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      throw new EventraServiceError("Event not found.", 404);
    }

    throw error;
  }
}
