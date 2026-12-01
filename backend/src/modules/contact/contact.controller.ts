import type { RequestHandler } from "express";
import { createContactSubmission } from "./contact.services";

export const submitContact: RequestHandler = async (req, res) => {
  await createContactSubmission(req.body);

  res.status(201).json({
    success: true,
    message: "Your enquiry was sent successfully.",
  });
};