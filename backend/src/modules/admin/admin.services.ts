
import prisma from "../../config/database";
import type { QuoteStatus } from "./admin.schema";

export class AdminServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "AdminServiceError";
  }
}

// Retrieve all quote requests for the Kanban dashboard.
export async function getAllQuotes() {
  return prisma.websiteRequirement.findMany({
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      referenceNumber: true,
      fullName: true,
      companyName: true,
      email: true,
      age: true,
      phone: true,
      eventDate: true,
      websiteType: true,
      budget: true,
      timeline: true,
      estimatedCompletionDate: true,
      statusChangeReason: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

// Retrieve complete details of an individual quote.
export async function getQuoteById(id: string) {
  const quote = await prisma.websiteRequirement.findUnique({
    where: { id },
    include: {
      statusHistory: {
        orderBy: [{ changedAt: "desc" }, { id: "desc" }],
        include: {
          changedBy: {
            select: { fullName: true },
          },
        },
      },
    },
  });

  if (!quote) {
    throw new AdminServiceError("Quote request not found.", 404);
  }

  return quote;
}

// Update the status of an existing quote.
export async function updateQuoteStatus(
  id: string,
  status: QuoteStatus,
  changedById: string,
  statusChangeReason?: string,
) {
  try {
    const reason = statusChangeReason?.trim();
    const hasReason = statusChangeReason !== undefined;

    return await prisma.$transaction(async (transaction) => {
      const current = await transaction.websiteRequirement.findUnique({
        where: { id },
        select: { status: true },
      });

      if (!current) {
        throw new AdminServiceError("Quote request not found.", 404);
      }

      const isTransition = current.status !== status;
      const involvesCancellation =
        isTransition &&
        (current.status === "CANCELLED" || status === "CANCELLED");

      if (involvesCancellation && !reason) {
        throw new AdminServiceError(
          "A reason is required when moving to or from Cancelled.",
          400,
        );
      }

      if (!involvesCancellation && hasReason) {
        throw new AdminServiceError(
          "A reason is only accepted when moving to or from Cancelled.",
          400,
        );
      }

      const updatedCount = await transaction.websiteRequirement.updateMany({
        where: { id, status: current.status },
        data: {
          status,
          ...(involvesCancellation && reason
            ? { statusChangeReason: reason }
            : {}),
        },
      });

      if (updatedCount.count !== 1) {
        throw new AdminServiceError(
          "The task status changed before the update completed. Refresh and try again.",
          409,
        );
      }

      const shouldTrackTransition =
        isTransition && (involvesCancellation || status === "COMPLETED");

      if (shouldTrackTransition) {
        await transaction.websiteRequirementStatusHistory.create({
          data: {
            requirementId: id,
            fromStatus: current.status,
            toStatus: status,
            reason: involvesCancellation ? reason : null,
            changedById,
          },
        });
      }

      const updated = await transaction.websiteRequirement.findUnique({
        where: { id },
        select: {
          id: true,
          referenceNumber: true,
          status: true,
          statusChangeReason: true,
          updatedAt: true,
        },
      });

      if (!updated) {
        throw new AdminServiceError("Quote request not found.", 404);
      }

      return updated;
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      throw new AdminServiceError("Quote request not found.", 404);
    }

    throw error;
  }
}

export async function updateQuoteEstimatedDate(
  id: string,
  estimatedCompletionDate: Date | null,
) {
  try {
    return await prisma.websiteRequirement.update({
      where: { id },
      data: { estimatedCompletionDate },
      select: {
        id: true,
        estimatedCompletionDate: true,
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      throw new AdminServiceError("Quote request not found.", 404);
    }

    throw error;
  }
}
