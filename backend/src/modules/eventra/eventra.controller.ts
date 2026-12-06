import type { RequestHandler } from "express";
import {
  createEventraEvent,
  deleteEventraEvent,
  EventraServiceError,
  getEventraEvents,
  getPublishedEventraEvents,
  setEventraEventPublished,
  updateEventraEvent,
} from "./eventra.services";
import type {
  EventraEventInput,
  EventraPublicationInput,
} from "./eventra.schema";

function handleEventraError(
  error: unknown,
  next: (error?: unknown) => void,
) {
  if (error instanceof EventraServiceError) {
    return { statusCode: error.statusCode, message: error.message };
  }

  next(error);
  return null;
}

export const getPublicEventraEventsController: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const events = await getPublishedEventraEvents();
    return res.status(200).json({ success: true, data: events });
  } catch (error) {
    next(error);
  }
};

export const getAdminEventraEventsController: RequestHandler = async (
  _req,
  res,
  next,
) => {
  try {
    const events = await getEventraEvents();
    return res.status(200).json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

export const createEventraEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const event = await createEventraEvent(req.body as EventraEventInput);
    return res.status(201).json({
      success: true,
      message: "Event created successfully.",
      data: event,
    });
  } catch (error) {
    const handled = handleEventraError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const updateEventraEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const event = await updateEventraEvent(
      req.params.id as string,
      req.body as EventraEventInput,
    );
    return res.status(200).json({
      success: true,
      message: "Event updated successfully.",
      data: event,
    });
  } catch (error) {
    const handled = handleEventraError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const publishEventraEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const event = await setEventraEventPublished(
      req.params.id as string,
      (req.body as EventraPublicationInput).published,
    );
    return res.status(200).json({
      success: true,
      message: event.published
        ? "Event published successfully."
        : "Event unpublished successfully.",
      data: event,
    });
  } catch (error) {
    const handled = handleEventraError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};

export const deleteEventraEventController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    await deleteEventraEvent(req.params.id as string);
    return res.status(200).json({
      success: true,
      message: "Event deleted successfully.",
    });
  } catch (error) {
    const handled = handleEventraError(error, next);
    if (handled) {
      return res.status(handled.statusCode).json({
        success: false,
        message: handled.message,
      });
    }
  }
};
