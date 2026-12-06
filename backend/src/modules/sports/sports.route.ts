import { Router, type RequestHandler } from "express";
import { env } from "../../config/env";
import { formRateLimiter } from "../../middleware/rate-limit.middleware";
import { validateBody } from "../../middleware/validation.middleware";
import {
  getPublicSportsEventsController,
  registerForSportsEventController,
} from "./sports.controller";
import { sportsEventIdSchema, sportsRegistrationSchema } from "./sports.schema";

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

router.get("/", getPublicSportsEventsController);
router.post(
  "/:id/register",
  requireTrustedOrigin,
  formRateLimiter,
  validateEventId,
  validateBody(sportsRegistrationSchema),
  registerForSportsEventController,
);

export default router;
