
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

  await prisma.session.create({
    data: {
      tokenHash,
      userId: user.id,
      expiresAt,
      createdAt: now,
      lastActivityAt: now,
    },
  });

  return {
    sessionToken,
    expiresAt,
    user: toAuthenticatedUser(user),
  };
}

// Look up the user associated with a session cookie.
export async function getUserFromSession(sessionToken: string) {
  const tokenHash = hashSessionToken(sessionToken);

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: true,
    },
  });

  if (!session) {
    return null;
  }

  const now = new Date();
  const expiredByInactivity =
    session.lastActivityAt.getTime() <= now.getTime() - SESSION_IDLE_TIMEOUT_MS;
  const expiredByDuration =
    session.expiresAt <= now ||
    session.createdAt.getTime() <= now.getTime() - SESSION_MAX_DURATION_MS;

  if (expiredByInactivity || expiredByDuration || !session.user.isActive) {
    await prisma.session.delete({
      where: { id: session.id },
    });

    return null;
  }

  const activityUpdate = await prisma.session.updateMany({
    where: { id: session.id },
    data: { lastActivityAt: now },
  });

  if (activityUpdate.count === 0) {
    return null;
  }

  return {
    user: toAuthenticatedUser(session.user),
    expiresAt: session.expiresAt,
  };
}

// Revoke a session during logout.
export async function revokeSession(sessionToken: string) {
  const tokenHash = hashSessionToken(sessionToken);

  await prisma.session.deleteMany({
    where: { tokenHash },
  });
}
