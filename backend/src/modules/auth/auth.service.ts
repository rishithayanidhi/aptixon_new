
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { UserRole } from "../../generated/prisma/client";

import prisma from "../../config/database";
import type { AuthenticatedUser } from "./auth.types";
import type { LoginInput, RegisterInput } from "./auth.schema";

const PASSWORD_SALT_ROUNDS = 12;
export const SESSION_IDLE_TIMEOUT_MS = 5 * 60 * 1000;
export const SESSION_MAX_DURATION_MS = 60 * 60 * 1000;

export class AuthServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "AuthServiceError";
  }
}

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function toAuthenticatedUser(user: {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
}

// Register a normal user. Public registration cannot create admins.
export async function registerUser(input: RegisterInput) {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AuthServiceError("An account with this email already exists.", 409);
  }

  const passwordHash = await bcrypt.hash(
    input.password,
    PASSWORD_SALT_ROUNDS
  );

  try {
    const user = await prisma.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        role: UserRole.USER,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
      },
    });

    return toAuthenticatedUser(user);
  } catch (error) {
    // Handles duplicate registrations arriving at the same time.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new AuthServiceError(
        "An account with this email already exists.",
        409
      );
    }

    throw error;
  }
}

// Verify credentials and create a database-backed session.
export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (
    !user ||
    !user.isActive ||
    !(await bcrypt.compare(input.password, user.passwordHash)) ||
    user.role !== input.accountType
  ) {
    throw new AuthServiceError("Invalid email or password.", 401);
  }

  const sessionToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(sessionToken);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MAX_DURATION_MS);

  const session = await prisma.session.create({
    data: {
      tokenHash,
      userId: user.id,
      expiresAt,
      createdAt: now,
      lastActivityAt: now,
    },
    select: { id: true },
  });

  return {
    sessionToken,
    sessionGeneration: session.id,
    expiresAt,
    user: toAuthenticatedUser(user),
  };
}

export type InvalidSessionReason = "revoked" | "expired" | "invalid";

export type SessionLookupResult =
  | {
      user: AuthenticatedUser;
      expiresAt: Date;
      sessionGeneration: string;
    }
  | { invalidReason: InvalidSessionReason };

// Look up the user associated with a session cookie.
export async function getUserFromSession(
  sessionToken: string,
): Promise<SessionLookupResult> {
  const tokenHash = hashSessionToken(sessionToken);

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: true,
    },
  });

  if (!session) {
    return { invalidReason: "revoked" } satisfies SessionLookupResult;
  }

  // Use the database clock in the conditional UPDATE so a delayed request
  // cannot refresh a row that passed either timeout while it was waiting.
  const activityUpdateCount = await prisma.$executeRaw`
    UPDATE "Session"
    SET "lastActivityAt" = clock_timestamp() AT TIME ZONE 'UTC'
    WHERE "id" = ${session.id}
      AND "tokenHash" = ${tokenHash}
      AND "expiresAt" > (clock_timestamp() AT TIME ZONE 'UTC')
      AND "createdAt" > (clock_timestamp() AT TIME ZONE 'UTC') -
        (${SESSION_MAX_DURATION_MS} * INTERVAL '1 millisecond')
      AND "lastActivityAt" > (clock_timestamp() AT TIME ZONE 'UTC') -
        (${SESSION_IDLE_TIMEOUT_MS} * INTERVAL '1 millisecond')
      AND EXISTS (
        SELECT 1
        FROM "User"
        WHERE "User"."id" = "Session"."userId"
          AND "User"."isActive" = TRUE
      )
  `;

  if (activityUpdateCount === 0) {
    const [currentSession] = await prisma.$queryRaw<
      Array<{
        invalidReason: InvalidSessionReason;
        createdAt: Date;
        expiresAt: Date;
        lastActivityAt: Date;
      }>
    >`
      SELECT CASE
        WHEN "Session"."expiresAt" <= (clock_timestamp() AT TIME ZONE 'UTC')
          OR "Session"."createdAt" <= (clock_timestamp() AT TIME ZONE 'UTC') -
            (${SESSION_MAX_DURATION_MS} * INTERVAL '1 millisecond')
          OR "Session"."lastActivityAt" <= (clock_timestamp() AT TIME ZONE 'UTC') -
            (${SESSION_IDLE_TIMEOUT_MS} * INTERVAL '1 millisecond')
          THEN 'expired'
        ELSE 'invalid'
      END AS "invalidReason",
      "Session"."createdAt",
      "Session"."expiresAt",
      "Session"."lastActivityAt"
      FROM "Session"
      JOIN "User" ON "User"."id" = "Session"."userId"
      WHERE "Session"."id" = ${session.id}
        AND "Session"."tokenHash" = ${tokenHash}
    `;

    if (currentSession?.invalidReason === "expired") {
      await prisma.session.deleteMany({
        where: {
          id: session.id,
          tokenHash,
          createdAt: currentSession.createdAt,
          expiresAt: currentSession.expiresAt,
          lastActivityAt: currentSession.lastActivityAt,
        },
      });
    }

    return {
      invalidReason: currentSession?.invalidReason ?? "revoked",
    } satisfies SessionLookupResult;
  }

  return {
    user: toAuthenticatedUser(session.user),
    expiresAt: session.expiresAt,
    sessionGeneration: session.id,
  };
}

// Revoke a session during logout.
export async function revokeSession(
  sessionToken: string,
  sessionGeneration: string,
) {
  const tokenHash = hashSessionToken(sessionToken);

  return prisma.session.deleteMany({
    where: { tokenHash, id: sessionGeneration },
  });
}
