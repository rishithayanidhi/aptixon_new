import { Router, type RequestHandler } from "express";
import { env } from "../../config/env";
import { requireAdmin, requireAuth } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validation.middleware";
import {
  createSportsEventController,
  deleteSportsEventController,
  getAdminSportsEventsController,
  getAdminSportsRegistrationsController,
  publishSportsEventController,
  updateSportsEventController,
} from "./sports.controller";
import {
  sportsEventIdSchema,
  sportsEventSchema,
  sportsPublicationSchema,
} from "./sports.schema";

const router = Router();

const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  if (req.get("origin") !== env.FRONTEND_URL) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
    });
  }

  return next();
};

const validateEventId: RequestHandler = (req, res, next) => {
  const result = sportsEventIdSchema.safeParse({ id: req.params.id });

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid sports event ID.",
    });
  }

  return next();
};

router.get(
  "/",
  requireAuth,
  requireAdmin,
  getAdminSportsEventsController,
);
router.get(
  "/registrations",
  requireAuth,
  requireAdmin,
  getAdminSportsRegistrationsController,
);
router.post(
  "/",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateBody(sportsEventSchema),
  createSportsEventController,
);
router.patch(
  "/:id/publish",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateEventId,
  validateBody(sportsPublicationSchema),
  publishSportsEventController,
);
router.patch(
  "/:id",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateEventId,
  validateBody(sportsEventSchema),
  updateSportsEventController,
);
router.delete(
  "/:id",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateEventId,
  deleteSportsEventController,
);

export default router;
