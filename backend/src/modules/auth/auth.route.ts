
import { Router } from "express";

import {
  registerController,
  loginController,
  logoutController,
  getCurrentUserController,
} from "./auth.controller";

import { registerSchema, loginSchema, logoutSchema } from "./auth.schema";

import { validateBody } from "../../middleware/validation.middleware";

import { authLoginRateLimiter } from "../../middleware/rate-limit.middleware";

import { requireAuth } from "../../middleware/auth.middleware";

const router = Router();

// Public user registration
router.post(
  "/register",
  validateBody(registerSchema),
  registerController
);

// Login with dedicated rate limiting
router.post(
  "/login",
  authLoginRateLimiter,
  validateBody(loginSchema),
  loginController
);

// Logout authenticated user
router.post(
  "/logout",
  requireAuth,
  validateBody(logoutSchema),
  logoutController
);

// Get current authenticated user's profile
router.get(
  "/me",
  requireAuth,
  getCurrentUserController
);

export default router;
