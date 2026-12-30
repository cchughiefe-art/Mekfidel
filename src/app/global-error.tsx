"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/site/error-reporting";

/**
 * Last-resort boundary for failures in the root layout itself.
 * Must render its own <html>/<body> (it replaces the root layout).
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    reportError(error, "global-error-boundary");
  }, [error]);
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          padding: "4rem 1rem",
          textAlign: "center",
        }}
      >
        <h1>Something went wrong</h1>
        <p>Please try again. If it keeps happening, contact the shop.</p>
        <button
          onClick={() => retry()}
          style={{
            background: "#2563eb",
            color: "#fff",
            border: 0,
            borderRadius: "0.75rem",
            padding: "0.75rem 1.5rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
