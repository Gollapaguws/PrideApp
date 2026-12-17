"use client";

import { useState, type FormEvent } from "react";

const REASONS: [string, string][] = [
  ["harassment", "Harassment or threats"],
  ["hate", "Hate speech"],
  ["spam", "Spam or selling"],
  ["safety", "Safety risk or doxxing"],
  ["other", "Something else"],
];

/**
 * Small report control for a listing or an event. A report goes to the
 * moderator queue only and never tells the person or venue.
 */
export default function ReportTarget({
  targetType,
  targetId,
}: {
  targetType: "listing" | "event";
  targetId: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, detail }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(
          data.error ??
            (response.status === 401
              ? "Sign in to report this."
              : "That did not work. Try again."),
        );
        return;
      }
      setDone("Thanks. A moderator will look at your report. No one is told who reported.");
      setOpen(false);
      setReason("");
      setDetail("");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return <p className="text-xs muted" role="status">{done}</p>;
  }

  if (!open) {
    return (
      <p className="text-xs muted">
        <button type="button" className="underline" onClick={() => setOpen(true)}>
          Report this {targetType}
        </button>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="panel max-w-md space-y-2 p-3 text-xs">
      <label className="block space-y-1">
        <span className="font-medium">Why do you report this {targetType}?</span>
        <select
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          className="field w-full px-2 py-1"
        >
          <option value="">Pick a reason…</option>
          {REASONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="font-medium">More detail (optional)</span>
        <textarea
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
          maxLength={500}
          rows={2}
          className="field w-full px-2 py-1"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="btn px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Sending…" : "Send report"}
        </button>
        <button type="button" className="underline" onClick={() => setOpen(false)}>
          Cancel
        </button>
        {error ? (
          <p role="alert" className="text-[var(--pink)]">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
