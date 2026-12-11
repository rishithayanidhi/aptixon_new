import type { RequestHandler } from "express";
import {
  ContactIdempotencyConflictError,
  createContactSubmission,
} from "./contact.services";

export const submitContact: RequestHandler = async (req, res) => {
  try {
    const result = await createContactSubmission(req.body);

    if (result.status === "email_failed") {
      res.status(503).json({
        success: false,
        persisted: true,
        message:
          "We received your enquiry, but could not deliver it to our team right now. Please try again shortly.",
      });
      return;
    }

    if (result.status === "pending") {
      res.status(202).json({
        success: false,
        persisted: true,
        message:
          "Your enquiry is still being processed. Please wait a moment and try again.",
      });
      return;
    }

    res.status(result.duplicate ? 200 : 201).json({
      success: true,
      message: "Thank you. Your enquiry has been sent to the appropriate team.",
    });
  } catch (error) {
    if (error instanceof ContactIdempotencyConflictError) {
      res.status(409).json({
        success: false,
        message:
          "This submission could not be matched to your current enquiry. Please refresh the page and try again.",
      });
      return;
    }

    throw error;
  }
};