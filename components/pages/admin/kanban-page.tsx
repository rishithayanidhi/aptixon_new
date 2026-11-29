
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { INFOTECH_USER_DASHBOARD_ROUTE } from "@/lib/auth";
import AdminTasksPage from "./admin-tasks-page";

interface CurrentUserResponse {
  success: boolean;
  user?: {
    id: string;
    email: string;
    fullName: string;
    role: "USER" | "ADMIN";
  };
}

export default function AdminKanbanPage() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyAdminSession() {
      try {
        const apiUrl =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

        const response = await fetch(`${apiUrl}/api/v1/auth/me`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        if (!response.ok) {
          if (response.status === 401) {
            router.replace("/login");
            return;
          }

          throw new Error("Unable to verify your session.");
        }

        const result =
          (await response.json()) as CurrentUserResponse;

        if (!result.success || !result.user) {
          router.replace("/login");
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
        console.error("Admin session verification failed:", err);

        if (active) {
          setError("Unable to verify your session. Please try again.");
          setIsChecking(false);
        }
      }
    }

    verifyAdminSession();

    return () => {
      active = false;
    };
  }, [router]);

  if (isChecking) {
    return null;
  }

  if (error) {
    return (
      <main>
        <p role="alert">{error}</p>
      </main>
    );
  }

  return <AdminTasksPage />;
}
