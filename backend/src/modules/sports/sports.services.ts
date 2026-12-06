import prisma from "../../config/database";
import type {
  SportsEventInput,
  SportsRegistrationInput,
} from "./sports.schema";

export class SportsServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "SportsServiceError";
  }
}

const sportsEventFields = {
  id: true,
  title: true,
  sport: true,
  playersPerTeam: true,
  ageCategory: true,
  state: true,
  gameArea: true,
  description: true,
  published: true,
  startsAt: true,
  endsAt: true,
} as const;

export function getPublishedSportsEvents() {
  return prisma.sportsEvent.findMany({
    where: { published: true },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: sportsEventFields,
  });
}

export function getAdminSportsEvents() {
  return prisma.sportsEvent.findMany({
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: {
      ...sportsEventFields,
      _count: { select: { registrations: true } },
    },
  });
}

export function getAdminSportsRegistrations() {
  return prisma.sportsRegistration.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      teamName: true,
      createdAt: true,
      event: {
        select: {
          id: true,
          title: true,
          sport: true,
          playersPerTeam: true,
          startsAt: true,
        },
      },
    },
  });
}

export function createSportsEvent(input: SportsEventInput) {
  return prisma.sportsEvent.create({
    data: {
      ...input,
      startsAt: new Date(input.startsAt),
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
    },
    select: {
      ...sportsEventFields,
      _count: { select: { registrations: true } },
    },
  });
}

export async function setSportsEventPublished(
  id: string,
  published: boolean,
) {
  try {
    return await prisma.sportsEvent.update({
      where: { id },
      data: { published },
      select: {
        ...sportsEventFields,
        _count: { select: { registrations: true } },
      },
    });
  } catch (error) {
    if (isPrismaErrorCode(error, "P2025")) {
      throw new SportsServiceError("Sports event not found.", 404);
    }

    throw error;
  }
}

export async function updateSportsEvent(id: string, input: SportsEventInput) {
  try {
    return await prisma.sportsEvent.update({
      where: { id },
      data: {
        ...input,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
      },
      select: {
        ...sportsEventFields,
        _count: { select: { registrations: true } },
      },
    });
  } catch (error) {
    if (isPrismaErrorCode(error, "P2025")) {
      throw new SportsServiceError("Sports event not found.", 404);
    }

    throw error;
  }
}

export async function deleteSportsEvent(id: string) {
  try {
    return await prisma.sportsEvent.delete({
      where: { id },
      select: { id: true },
    });
  } catch (error) {
    if (isPrismaErrorCode(error, "P2025")) {
      throw new SportsServiceError("Sports event not found.", 404);
    }

    throw error;
  }
}

export async function createSportsRegistration(
  eventId: string,
  input: SportsRegistrationInput,
) {
  const event = await prisma.sportsEvent.findUnique({
    where: { id: eventId },
    select: { published: true, startsAt: true },
  });

  if (!event || !event.published) {
    throw new SportsServiceError(
      "Registration is not available for this event.",
      404,
    );
  }

  if (event.startsAt.getTime() <= Date.now()) {
    throw new SportsServiceError(
      "Registration for this event has closed.",
      409,
    );
  }

  try {
    await prisma.sportsRegistration.create({
      data: {
        eventId,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        teamName: input.teamName || null,
      },
      select: { id: true },
    });
  } catch (error) {
    if (isPrismaErrorCode(error, "P2002")) {
      throw new SportsServiceError(
        "This email is already registered for the event.",
        409,
      );
    }

    throw error;
  }
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
