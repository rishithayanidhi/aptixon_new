"use client";

import { useEffect } from "react";
import { useToast } from "@/components/feedback/toast-provider";
import styles from "./error.module.css";

export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const { showToast } = useToast();

  useEffect(() => {
    console.error("Unexpected application error:", error);
    showToast("Something went wrong. Please try again.", "error");
  }, [error, showToast]);

  return (
    <main className={styles.fallback} role="alert">
      <h1>Something went wrong</h1>
      <p>The page could not be displayed. Try loading it again.</p>
      <button type="button" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
