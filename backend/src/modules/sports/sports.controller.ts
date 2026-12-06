import type { RequestHandler } from "express";
import {
  createSportsEvent,
  createSportsRegistration,
  deleteSportsEvent,
  getAdminSportsEvents,
  getAdminSportsRegistrations,
  getPublishedSportsEvents,
  setSportsEventPublished,
  SportsServiceError,
  updateSportsEvent,
} from "./sports.services";
import type {
  SportsEventInput,
  SportsPublicationInput,
  SportsRegistrationInput,
} from "./sports.schema";

function handleSportsError(
  error: unknown,
  next: (error?: unknown) => void,
) {
  if (error instanceof SportsServiceError) {
    return { statusCode: error.statusCode, message: error.message };
  }

  next(error);
  return null;
}

export const getPublicSportsEventsController: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const events = await getPublishedSportsEvents();
    return res.status(200).json({ success: true, data: events });
  } catch (error) {
    next(error);
  }
};

export const registerForSportsEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    await createSportsRegistration(
      req.params.id as string,
      req.body as SportsRegistrationInput,
    );
    return res.status(201).json({
      success: true,
      message: "Your registration was received.",
    });
  } catch (error) {
    const handled = handleSportsError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const getAdminSportsEventsController: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const events = await getAdminSportsEvents();
    return res.status(200).json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminSportsRegistrationsController: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const registrations = await getAdminSportsRegistrations();
    return res.status(200).json({
      success: true,
      count: registrations.length,
      data: registrations,
    });
  } catch (error) {
    next(error);
  }
};

export const createSportsEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const event = await createSportsEvent(req.body as SportsEventInput);
    return res.status(201).json({
      success: true,
      message: "Sports event created successfully.",
      data: event,
    });
  } catch (error) {
    const handled = handleSportsError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const updateSportsEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const event = await updateSportsEvent(
      req.params.id as string,
      req.body as SportsEventInput,
    );
    return res.status(200).json({
      success: true,
      message: "Sports event updated successfully.",
      data: event,
    });
  } catch (error) {
    const handled = handleSportsError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const publishSportsEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const event = await setSportsEventPublished(
      req.params.id as string,
      (req.body as SportsPublicationInput).published,
    );
    return res.status(200).json({
      success: true,
      message: event.published
        ? "Sports event published successfully."
        : "Sports event unpublished successfully.",
      data: event,
    });
  } catch (error) {
    const handled = handleSportsError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const deleteSportsEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    await deleteSportsEvent(req.params.id as string);
    return res.status(200).json({
      success: true,
      message: "Sports event deleted successfully.",
    });
  } catch (error) {
    const handled = handleSportsError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};
