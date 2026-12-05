"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#050817", color: "#eef2ff", fontFamily: "system-ui", display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1>Something went wrong</h1>
          <p style={{ color: "#9aa8d6" }}>Your saved progress is safe. Please try again.</p>
          <button onClick={reset} style={{ marginTop: 12, background: "#f5b31a", border: 0, borderRadius: 999, padding: "12px 20px", fontWeight: 700 }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
