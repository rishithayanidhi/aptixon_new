
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import quoteRoutes from "./modules/quote/quote.route";
import contactRoutes from "./modules/contact/contact.route";
import authRoutes from "./modules/auth/auth.route";
import adminRoutes from "./modules/admin/admin.route";
import eventraRoutes from "./modules/eventra/eventra.route";
import adminEventraRoutes from "./modules/eventra/eventra.admin.route";
import sportsRoutes from "./modules/sports/sports.route";
import adminSportsRoutes from "./modules/sports/sports.admin.route";

import { env } from "./config/env";
import { apiRateLimiter } from "./middleware/rate-limit.middleware";
import { errorMiddleware } from "./middleware/error.middleware";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Aptixon API",
    health: "/api/v1/health",
  });
});

app.use(helmet());

const allowedOrigins = [env.FRONTEND_URL];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use("/api", apiRateLimiter);

// API routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/contact", contactRoutes);
app.use("/api/v1/quotes", quoteRoutes);
app.use("/api/v1/events", eventraRoutes);
app.use("/api/v1/sports-events", sportsRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/admin/eventra-events", adminEventraRoutes);
app.use("/api/v1/admin/sports-events", adminSportsRoutes);

// Health check
app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Aptixon API is running",
    environment: env.NODE_ENV,
  });
});

app.use(errorMiddleware);

export default app;
