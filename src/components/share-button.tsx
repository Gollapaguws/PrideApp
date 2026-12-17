"use client";

import { useState } from "react";

/**
 * Share the current page. Uses the phone share sheet when the browser has
 * one, else copies the link. Never sends anything to the server.
 */
export default function ShareButton({ title }: { title: string }) {
  const [message, setMessage] = useState("");

  async function share() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // The person closed the share sheet. Fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied");
    } catch {
      setMessage("Copy the link from the address bar");
    }
    window.setTimeout(() => setMessage(""), 2500);
  }

  return (
    <>
      <button type="button" className="pg-btn pg-btn--ghost" onClick={share}>
        Share
      </button>
      {message ? (
        <span role="status" style={{ alignSelf: "center", fontSize: "0.8rem", color: "var(--pg-dark-muted)" }}>
          {message}
        </span>
      ) : null}
    </>
  );
}
