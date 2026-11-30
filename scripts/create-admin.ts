
import { provisionConfiguredAdmin } from "../backend/src/modules/auth/admin-bootstrap";
import prisma from "../backend/src/config/database";

async function createAdmin() {
  const admin = await provisionConfiguredAdmin();

  if (!admin) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be configured.");
  }

  if (admin.created) {
    console.log("Administrator account created successfully.");
  } else if (admin.passwordChanged) {
    console.log("Administrator password synchronized successfully.");
  } else {
    console.log("Administrator account is already configured.");
  }

  console.log({ email: admin.email, created: admin.created });
}

createAdmin()
  .catch((error) => {
    console.error(
      "Admin creation failed:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
