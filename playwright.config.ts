import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const frontendUrl = process.env.FRONTEND_URL;

if (!frontendUrl) {
  throw new Error("FRONTEND_URL must be set in .env.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  use: { baseURL: frontendUrl, trace: "retain-on-failure" },
  webServer: {
    command: "npm run dev",
    url: frontendUrl,
    reuseExistingServer: true,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
