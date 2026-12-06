
import { Router, type RequestHandler } from "express";

import {
  getAllQuotesController,
  getQuoteByIdController,
  updateQuoteEstimatedDateController,
  updateQuoteStatusController,
} from "./admin.controller";

import {
  quoteIdSchema,
  updateQuoteEstimatedDateSchema,
  updateQuoteStatusSchema,
} from "./admin.schema";

import {
  requireAuth,
  requireAdmin,
} from "../../middleware/auth.middleware";

import { env } from "../../config/env";

const router = Router();

// Validate quote ID in URL parameters.
const validateQuoteId: RequestHandler = (req, res, next) => {
  const result = quoteIdSchema.safeParse({
    id: req.params.id,
  });

  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid quote ID.",
    });
  }

  return next();
};

// Require a trusted frontend origin for state-changing requests.
const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");

  const allowedOrigins = [env.FRONTEND_URL];

  if (!origin || !allowedOrigins.includes(origin)) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
    });
  }

  return next();
};

// GET /api/v1/admin/quotes
router.get(
  "/quotes",
  requireAuth,
  requireAdmin,
  getAllQuotesController
);

// GET /api/v1/admin/quotes/:id
router.get(
  "/quotes/:id",
  requireAuth,
  requireAdmin,
  validateQuoteId,
  getQuoteByIdController
);

router.patch(
  "/quotes/:id/estimated-completion-date",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateQuoteId,
  (req, res, next) => {
    const result = updateQuoteEstimatedDateSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid estimated completion date.",
        errors: result.error.flatten().fieldErrors,
      });
    }

    req.body = result.data;
    return next();
  },
  updateQuoteEstimatedDateController,
);

// PATCH /api/v1/admin/quotes/:id/status
router.patch(
  "/quotes/:id/status",
  requireTrustedOrigin,
  requireAuth,
  requireAdmin,
  validateQuoteId,
  (req, res, next) => {
    const result = updateQuoteStatusSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid quote status update.",
        errors: result.error.flatten().fieldErrors,
      });
    }

    req.body = result.data;
    return next();
  },
  updateQuoteStatusController
);

export default router;
