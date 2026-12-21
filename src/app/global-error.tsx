"use client";

/** Last resort, when even the layout fails. It has none of the site's CSS. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f8f5ee",
          color: "#1b1b1b",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <title>Something went wrong</title>
        <main style={{ maxWidth: 420, padding: 24 }}>
          <h1 style={{ color: "#083d29" }}>This page could not load</h1>
          <p style={{ lineHeight: 1.6 }}>
            Something went wrong on our side, or the connection dropped. Try
            again. If it keeps happening, come back in a few minutes.
          </p>
          <button
            onClick={() => retry()}
            style={{
              padding: "12px 28px",
              border: 0,
              background: "#0b4f35",
              color: "#fff",
              fontSize: 16,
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
