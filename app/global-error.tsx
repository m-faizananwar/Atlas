"use client";

import { useEffect } from "react";

/**
 * Last-resort boundary for an error thrown in the root layout itself, where the
 * normal error boundary cannot render. It must supply its own <html>/<body>.
 * Deliberately dependency-free and inline-styled so it works even if the app's
 * styles or providers are what failed.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0a0d0d",
          color: "#fff",
          fontFamily: "system-ui, sans-serif",
          padding: "0 24px",
        }}
      >
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>
            Atlas hit an unexpected error.
          </h1>
          <p style={{ marginTop: 12, color: "rgba(255,255,255,0.45)", fontSize: 14 }}>
            Reload the page — this is almost always transient.
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: 24,
              height: 40,
              padding: "0 18px",
              borderRadius: 8,
              border: "none",
              background: "#8ae9d0",
              color: "#0a1f1a",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
