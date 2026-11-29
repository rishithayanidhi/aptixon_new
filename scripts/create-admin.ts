
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";

import "dotenv/config";
import prisma from "../backend/src/config/database";

async function createAdmin() {
  const email = "administrator@aptixon.com";
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 12 || password.length > 72) {
    throw new Error(
      "ADMIN_PASSWORD must contain between 12 and 72 characters."
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error(
      "This email already exists. No account was changed."
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.create({
    data: {
      fullName: "Aptixon Administrator",
      email,
      passwordHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      role: true,
    },
  });

  console.log("Administrator account created successfully.");
  console.log(admin);
}

createAdmin()
  .catch((error) => {
    console.error("Admin creation failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
