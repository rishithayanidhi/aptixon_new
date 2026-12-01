import bcrypt from "bcryptjs";
import { UserRole } from "../../generated/prisma/client";

import prisma from "../../config/database";
import { env } from "../../config/env";

const PASSWORD_SALT_ROUNDS = 12;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function provisionConfiguredAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = env;

  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    return null;
  }

  let user = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
    select: {
      id: true,
      role: true,
      isActive: true,
      passwordHash: true,
    },
  });
  let created = false;

  if (!user) {
    const passwordHash = await bcrypt.hash(
      ADMIN_PASSWORD,
      PASSWORD_SALT_ROUNDS,
    );

    try {
      user = await prisma.user.create({
        data: {
          fullName: "Aptixon Administrator",
          email: ADMIN_EMAIL,
          passwordHash,
          role: UserRole.ADMIN,
          isActive: true,
        },
        select: {
          id: true,
          role: true,
          isActive: true,
          passwordHash: true,
        },
      });
      created = true;
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }

      user = await prisma.user.findUnique({
        where: { email: ADMIN_EMAIL },
        select: {
          id: true,
          role: true,
          isActive: true,
          passwordHash: true,
        },
      });

      if (!user) {
        throw error;
      }
    }
  }

  if (user.role !== UserRole.ADMIN) {
    throw new Error(
      `Configured admin email ${ADMIN_EMAIL} belongs to a non-admin account.`,
    );
  }

  if (!user.isActive) {
    throw new Error(`Configured admin account ${ADMIN_EMAIL} is inactive.`);
  }

  let passwordChanged = false;
  if (!(await bcrypt.compare(ADMIN_PASSWORD, user.passwordHash))) {
    const passwordHash = await bcrypt.hash(
      ADMIN_PASSWORD,
      PASSWORD_SALT_ROUNDS,
    );

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.session.deleteMany({
        where: { userId: user.id },
      }),
    ]);
    passwordChanged = true;
  }

  return { email: ADMIN_EMAIL, created, passwordChanged };
}
