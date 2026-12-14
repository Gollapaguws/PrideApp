"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RsvpButtons({ slug, current }: { slug: string; current: string | null }) {
  const router = useRouter();
  const [status, setStatus] = useState(current);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function send(next: "GOING" | "INTERESTED" | "CANCELLED") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/events/${encodeURIComponent(slug)}/rsvp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setStatus(next === "CANCELLED" ? null : next);
      setMessage(
        next === "CANCELLED"
          ? "Your RSVP is cancelled."
          : next === "GOING"
            ? "You are going. The organiser sees only the total."
            : "Marked as interested.",
      );
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => send("GOING")}
          disabled={busy}
          className={status === "GOING" ? "btn-solid" : "btn"}
          aria-pressed={status === "GOING"}
        >
          Going
        </button>
        <button
          type="button"
          onClick={() => send("INTERESTED")}
          disabled={busy}
          className={status === "INTERESTED" ? "btn-solid" : "btn"}
          aria-pressed={status === "INTERESTED"}
        >
          Interested
        </button>
        {status ? (
          <button type="button" onClick={() => send("CANCELLED")} disabled={busy} className="btn btn-danger">
            Cancel
          </button>
        ) : null}
      </div>
      {message ? <p className="text-sm text-[var(--cyan)]">{message}</p> : null}
      {error ? <p className="text-sm text-[var(--pink)]">{error}</p> : null}
      <p className="text-xs faint">Your RSVP is private. Nobody sees a list of who is going.</p>
    </div>
  );
}
