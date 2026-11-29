
import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../backend/src/config/database";

async function main() {
  const oldEmail = "your-test-email@example.com";
  const newEmail = process.env.NEW_USER_EMAIL;
  const newPassword = process.env.NEW_USER_PASSWORD;

  if (!newEmail || !newPassword) {
    throw new Error("New email or password is missing.");
  }

  if (newPassword.length < 8 || newPassword.length > 72) {
    throw new Error("Password must contain 8 to 72 characters.");
  }

  const user = await prisma.user.findUnique({
    where: { email: oldEmail },
  });

  if (!user) {
    throw new Error(`Existing test account not found: ${oldEmail}`);
  }

  const existing = await prisma.user.findUnique({
    where: { email: newEmail },
  });

  if (existing && existing.id !== user.id) {
    throw new Error("The new email already belongs to another account.");
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        email: newEmail.toLowerCase(),
        passwordHash,
        role: "USER",
        isActive: true,
      },
    }),
    prisma.session.deleteMany({
      where: { userId: user.id },
    }),
  ]);

  console.log("Normal user account updated successfully.");
  console.log({
    email: newEmail.toLowerCase(),
    role: "USER",
  });
}

main()
  .catch((error) => {
    console.error("Account update failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
