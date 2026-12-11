
import type { UserRole } from "../../generated/prisma/client";

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      authSessionExpiresAt?: Date;
      authSessionGeneration?: string;
    }
  }
}

export {};
