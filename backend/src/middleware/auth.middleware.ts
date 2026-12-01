
import type { Request, Response, NextFunction } from "express";
import { UserRole } from "../generated/prisma/client";

import { getUserFromSession } from "../modules/auth/auth.service";

// Verify that the request has a valid authenticated session.
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const sessionToken = req.cookies?.aptixon_session;

    if (!sessionToken || typeof sessionToken !== "string") {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await getUserFromSession(sessionToken);

    if (!user) {
      res.clearCookie("aptixon_session", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite:
          process.env.NODE_ENV === "production" ? "none" : "lax",
        path: "/",
      });

      return res.status(401).json({
        success: false,
        message: "Your session is invalid or has expired. Please log in again.",
      });
    }

    req.authUser = user;

    return next();
  } catch (error) {
    return next(error);
  }
}

// Restrict access to users with a specific database role.
export function requireRole(...allowedRoles: UserRole[]) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
    }

    return next();
  };
}

// Convenient Admin-only middleware.
export const requireAdmin = requireRole(UserRole.ADMIN);
