export function getUiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof TypeError && error.message === "Failed to fetch") {
    return "Unable to connect to Aptixon services. Check your connection and try again.";
  }

  if (
    error instanceof Error &&
    error.message.trim() &&
    error.message !== "Internal server error" &&
    error.message !== "Validation failed" &&
    !(error instanceof SyntaxError)
  ) {
    return error.message;
  }

  return fallback;
}

export function getApiErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") {
    return fallback;
  }

  const response = payload as Record<string, unknown>;
  const errors = response.errors;

  if (errors && typeof errors === "object") {
    const details = Object.values(errors)
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter((value): value is string => typeof value === "string");

    if (details.length) {
      return details.join(" ");
    }
  }

  return getUiErrorMessage(
    typeof response.message === "string"
      ? new Error(response.message)
      : undefined,
    fallback,
  );
}
