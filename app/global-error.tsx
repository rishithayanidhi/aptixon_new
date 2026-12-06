"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Unexpected root application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          color: "#17233a",
          background: "#f5f7fb",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <main
          role="alert"
          style={{
            width: "min(520px, 100%)",
            padding: 30,
            background: "#fff",
            border: "1px solid #f1c6cb",
            borderRadius: 16,
            boxShadow: "0 16px 40px rgba(23, 35, 58, 0.1)",
          }}
        >
          <h1 style={{ marginTop: 0 }}>Aptixon is having trouble</h1>
          <p>Something went wrong while loading the site. Please try again.</p>
          <button
            type="button"
            onClick={retry}
            style={{
              padding: "11px 16px",
              color: "#fff",
              background: "#20892d",
              border: 0,
              borderRadius: 8,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
