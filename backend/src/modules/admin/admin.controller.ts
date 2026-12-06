
import type { RequestHandler } from "express";

import {
  AdminServiceError,
  getAllQuotes,
  getQuoteById,
  updateQuoteEstimatedDate,
  updateQuoteStatus,
} from "./admin.services";

import type {
  UpdateQuoteEstimatedDateInput,
  UpdateQuoteStatusInput,
} from "./admin.schema";

function handleAdminError(error: unknown, next: (error?: unknown) => void) {
  if (error instanceof AdminServiceError) {
    return {
      statusCode: error.statusCode,
      message: error.message,
    };
  }

  next(error);
  return null;
}

// GET all quote requests.
export const getAllQuotesController: RequestHandler = async (
  _req,
  res,
  next
) => {
  try {
    const quotes = await getAllQuotes();

    return res.status(200).json({
      success: true,
      count: quotes.length,
      data: quotes,
    });
  } catch (error) {
    const handled = handleAdminError(error, next);

    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

// GET an individual quote.
export const getQuoteByIdController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const quote = await getQuoteById(req.params.id as string);

    return res.status(200).json({
      success: true,
      data: quote,
    });
  } catch (error) {
    const handled = handleAdminError(error, next);

    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

// PATCH quote status.
export const updateQuoteStatusController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const { status, statusChangeReason } =
      req.body as UpdateQuoteStatusInput;
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const quote = await updateQuoteStatus(
      req.params.id as string,
      status,
      req.authUser.id,
      statusChangeReason,
    );

    return res.status(200).json({
      success: true,
      message: "Quote status updated successfully.",
      data: quote,
    });
  } catch (error) {
    const handled = handleAdminError(error, next);

    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const updateQuoteEstimatedDateController: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const { estimatedCompletionDate } =
      req.body as UpdateQuoteEstimatedDateInput;
    const quote = await updateQuoteEstimatedDate(
      req.params.id as string,
      estimatedCompletionDate
        ? new Date(`${estimatedCompletionDate}T00:00:00.000Z`)
        : null,
    );

    return res.status(200).json({
      success: true,
      message: "Estimated completion date updated successfully.",
      data: quote,
    });
  } catch (error) {
    const handled = handleAdminError(error, next);

    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};
