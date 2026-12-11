
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getLoginRedirectHref,
  INFOTECH_USER_DASHBOARD_ROUTE,
} from "@/lib/auth";
import {
  getSessionGeneration,
  setSessionGeneration,
  terminateAuthSession,
} from "@/lib/auth-session";
import { getApiUrl } from "@/lib/api-url";
import { getUiErrorMessage } from "@/lib/ui-errors";
import { useToast } from "@/components/feedback/toast-provider";
import AdminTasksPage from "./admin-tasks-page";

interface CurrentUserResponse {
  success: boolean;
  code?: string;
  sessionGeneration?: string;
  user?: {
    id: string;
    email: string;
    fullName: string;
    role: "USER" | "ADMIN";
  };
}

export default function AdminKanbanPage() {
  const { showToast } = useToast();
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function verifyAdminSession() {
      const requestGeneration = getSessionGeneration();

      try {
        const apiUrl = getApiUrl();

        const response = await fetch(`${apiUrl}/api/v1/auth/me`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        const result =
          (await response.json()) as CurrentUserResponse;

        if (requestGeneration !== getSessionGeneration()) {
          if (active) {
            setRetryCount((current) => current + 1);
          }
          return;
        }

        if (!response.ok) {
          if (response.status === 401) {
            terminateAuthSession(requestGeneration);
            router.replace(getLoginRedirectHref(result.code));
            return;
          }

          throw new Error("Unable to verify your account.");
        }

        if (!result.success || !result.user) {
          router.replace(getLoginRedirectHref());
          return;
        }

        if (
          typeof result.sessionGeneration !== "string" ||
          !setSessionGeneration(result.sessionGeneration, requestGeneration)
        ) {
          return;
        }

        if (result.user.role !== "ADMIN") {
          router.replace(INFOTECH_USER_DASHBOARD_ROUTE);
          return;
        }

        if (active) {
          setIsChecking(false);
        }
      } catch (err) {
        if (requestGeneration !== getSessionGeneration()) {
          if (active) {
            setRetryCount((current) => current + 1);
          }
          return;
        }

        console.error("Admin session verification failed:", err);

        if (active) {
          const message = getUiErrorMessage(
            err,
            "Unable to verify your account. Please try again.",
          );
          setError(message);
          showToast(message, "error");
          setIsChecking(false);
        }
      }
    }

    verifyAdminSession();

    return () => {
      active = false;
    };
  }, [router, retryCount, showToast]);

  if (isChecking) {
    return null;
  }

  if (error) {
    return (
      <main>
        <p role="alert">{error}</p>
        <button
          type="button"
          onClick={() => {
            setError("");
            setIsChecking(true);
            setRetryCount((current) => current + 1);
          }}
        >
          Try again
        </button>
      </main>
    );
  }

  return <AdminTasksPage />;
}
