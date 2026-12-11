import { getApiErrorMessage } from "./ui-errors";

export type ContactSubmissionPayload = {
  fullName: string;
  email: string;
  enquiryType: string;
  subject: string;
  message: string;
};

type ContactSubmissionResponse = {
  success: boolean;
  message?: string;
};

export type ContactSubmissionResult =
  | { success: true; message?: string }
  | { success: false; message: string };

export async function postContactSubmission(
  apiUrl: string,
  payload: ContactSubmissionPayload,
  requestKey: string,
  fetcher: typeof fetch = fetch,
): Promise<ContactSubmissionResult> {
  const fallbackMessage =
    "Unable to submit your enquiry right now. Please try again shortly.";
  const response = await fetcher(`${apiUrl}/api/v1/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, requestKey }),
  });
  const result = (await response.json()) as ContactSubmissionResponse;

  if (!response.ok || !result.success) {
    return {
      success: false,
      message: getApiErrorMessage(result, fallbackMessage),
    };
  }

  return {
    success: true,
    ...(typeof result.message === "string" ? { message: result.message } : {}),
  };
}
