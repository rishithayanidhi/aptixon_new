export function getApiUrl() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!apiUrl) {
    throw new Error("NEXT_PUBLIC_API_URL must be set in .env.");
  }

  return apiUrl.replace(/\/+$/, "");
}
