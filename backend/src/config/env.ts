
import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),

    PORT: z.coerce.number().int().positive().default(5002),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    DIRECT_URL: z.string().min(1, "DIRECT_URL is required"),

    ADMIN_EMAIL: z
      .string()
      .trim()
      .email("ADMIN_EMAIL must be a valid email address")
      .max(255)
      .transform((email) => email.toLowerCase())
      .optional(),
    ADMIN_PASSWORD: z
      .string()
      .min(12, "ADMIN_PASSWORD must contain at least 12 characters")
      .max(72, "ADMIN_PASSWORD cannot exceed 72 characters")
      .optional(),

    FRONTEND_URL: z.string().url(),

    SMTP_HOST: z.string().trim().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().positive().optional(),
    SMTP_SECURE: z.enum(["true", "false"]).default("false").transform(
      (value) => value === "true",
    ),
    SMTP_USER: z.string().trim().min(1).optional(),
    SMTP_PASSWORD: z.string().min(1).optional(),
    SMTP_FROM: z.string().trim().email().optional(),
  })
  .superRefine((data, ctx) => {
    const smtpSettings = [
      data.SMTP_HOST,
      data.SMTP_PORT,
      data.SMTP_USER,
      data.SMTP_PASSWORD,
      data.SMTP_FROM,
    ];

    if (
      smtpSettings.some((setting) => setting !== undefined) &&
      smtpSettings.some((setting) => setting === undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_HOST"],
        message:
          "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM must be configured together",
      });
    }

    if (Boolean(data.ADMIN_EMAIL) !== Boolean(data.ADMIN_PASSWORD)) {
      ctx.addIssue({
        code: "custom",
        path: ["ADMIN_EMAIL"],
        message: "ADMIN_EMAIL and ADMIN_PASSWORD must be configured together",
      });
    }

    if (data.NODE_ENV === "production") {
      if (!data.ADMIN_EMAIL || !data.ADMIN_PASSWORD) {
        ctx.addIssue({
          code: "custom",
          path: ["ADMIN_EMAIL"],
          message: "ADMIN_EMAIL and ADMIN_PASSWORD are required in production",
        });
      }

      const frontend = new URL(data.FRONTEND_URL);

      if (frontend.protocol !== "https:") {
        ctx.addIssue({
          code: "custom",
          path: ["FRONTEND_URL"],
          message: "Production FRONTEND_URL must use HTTPS",
        });
      }

      if (
        frontend.hostname === "localhost" ||
        frontend.hostname === "127.0.0.1"
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["FRONTEND_URL"],
          message: "Localhost is not allowed in production",
        });
      }
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsedEnv.data;
