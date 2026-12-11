
import type { Request, Response, NextFunction } from "express";

import { env } from "../../config/env";
import {
  AuthServiceError,
  registerUser,
  loginUser,
  revokeSession,
  SESSION_MAX_DURATION_MS,
} from "./auth.service";

import type { RegisterInput, LoginInput, LogoutInput } from "./auth.schema";

const SESSION_COOKIE_NAME = "aptixon_session";

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "none" as const : "lax" as const,
  path: "/",
};

function isTrustedOrigin(req: Request): boolean {
  const origin = req.get("origin");

  if (!origin) {
    return false;
  }

  const allowedOrigins = [env.FRONTEND_URL];

  return allowedOrigins.includes(origin);
}

function rejectUntrustedOrigin(res: Response) {
  return res.status(403).json({
    success: false,
    message: "Request origin is not allowed.",
  });
}

function handleControllerError(
  error: unknown,
  next: NextFunction,
  res: Response
) {
  if (error instanceof AuthServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  return next(error);
}

// Register a normal user.
export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!isTrustedOrigin(req)) {
    return rejectUntrustedOrigin(res);
  }

  try {
    const user = await registerUser(req.body as RegisterInput);

    return res.status(201).json({
      success: true,
      message: "Account registered successfully.",
      user,
    });
  } catch (error) {
    return handleControllerError(error, next, res);
  }
}

// Log in and issue an HttpOnly session cookie.
export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!isTrustedOrigin(req)) {
    return rejectUntrustedOrigin(res);
  }

  try {
    const result = await loginUser(req.body as LoginInput);

    res.cookie(SESSION_COOKIE_NAME, result.sessionToken, {
      ...cookieOptions,
      maxAge: SESSION_MAX_DURATION_MS,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user: result.user,
      sessionGeneration: result.sessionGeneration,
      expiresAt: result.expiresAt,
    });
  } catch (error) {
    return handleControllerError(error, next, res);
  }
}

// Log out and revoke the database session.
export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!isTrustedOrigin(req)) {
    return rejectUntrustedOrigin(res);
  }

  try {
    const sessionToken = req.cookies?.[SESSION_COOKIE_NAME];
    const { sessionGeneration } = req.body as LogoutInput;

    if (
      !sessionToken ||
      !req.authSessionGeneration ||
      sessionGeneration !== req.authSessionGeneration
    ) {
      return res.status(409).json({
        success: false,
        message: "The active session changed. No session was logged out.",
      });
    }

    // The browser shares this cookie across tabs, so the response must not clear it.
    await revokeSession(sessionToken, sessionGeneration);

    return res.status(200).json({
      success: true,
      message: "Logout successful.",
    });
  } catch (error) {
    return handleControllerError(error, next, res);
  }
}

// Return the authenticated user's profile.
export function getCurrentUserController(
  req: Request,
  res: Response
) {
  if (
    !req.authUser ||
    !req.authSessionExpiresAt ||
    !req.authSessionGeneration
  ) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
      code: "AUTH_REQUIRED",
    });
  }

  return res.status(200).json({
    success: true,
    user: req.authUser,
    sessionExpiresAt: req.authSessionExpiresAt.toISOString(),
    sessionGeneration: req.authSessionGeneration,
  });
}
