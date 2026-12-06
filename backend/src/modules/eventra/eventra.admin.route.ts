import { Router, type RequestHandler } from "express";
import {
  createEventraEventController,
  deleteEventraEventController,
  getAdminEventraEventsController,
  publishEventraEventController,
  updateEventraEventController,
} from "./eventra.controller";
import {
  eventraEventIdSchema,
  eventraPublicationSchema,
  eventraEventSchema,
} from "./eventra.schema";
import { env } from "../../config/env";
import { requireAdmin, requireAuth } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validation.middleware";

const router = Router();

const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");

  if (!origin || origin !== env.FRONTEND_URL) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
    });
  }

  return next();
};

const validateEventId: RequestHandler = (req, res, next) => {
  const result = eventraEventIdSchema.safeParse({ id: req.params.id });

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid event ID.",
    });
  }

  return next();
};

router.get("/", requireAuth, requireAdmin, getAdminEventraEventsController);
router.post(
  "/",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateBody(eventraEventSchema),
  createEventraEventController,
);
router.patch(
  "/:id/publish",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateEventId,
  validateBody(eventraPublicationSchema),
  publishEventraEventController,
);
router.patch(
  "/:id",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateEventId,
  validateBody(eventraEventSchema),
  updateEventraEventController,
);
router.delete(
  "/:id",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateEventId,
  deleteEventraEventController,
);

export default router;
