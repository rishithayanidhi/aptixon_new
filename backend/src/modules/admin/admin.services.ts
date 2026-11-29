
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
      phone: true,
      websiteType: true,
      budget: true,
      timeline: true,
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
  });

  if (!quote) {
    throw new AdminServiceError("Quote request not found.", 404);
  }

  return quote;
}

// Update the status of an existing quote.
export async function updateQuoteStatus(
  id: string,
  status: QuoteStatus
) {
  try {
    return await prisma.websiteRequirement.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        referenceNumber: true,
        status: true,
        updatedAt: true,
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
