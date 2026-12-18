"use client";

import { useState } from "react";

export default function GroupJoin({
  slug,
  initialJoined,
  initialMemberCount,
  canJoin,
}: {
  slug: string;
  initialJoined: boolean;
  initialMemberCount: number;
  canJoin: boolean;
}) {
  const [joined, setJoined] = useState(initialJoined);
  const [memberCount, setMemberCount] = useState(initialMemberCount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/groups/${encodeURIComponent(slug)}/membership`, {
        method: joined ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        joined?: boolean;
        memberCount?: number;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not save your choice. Try again.");
        return;
      }
      if (typeof data.memberCount === "number") setMemberCount(data.memberCount);
      setJoined(Boolean(data.joined));
      setNotice(data.joined ? "You joined the group." : "You left the group.");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel space-y-3 p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="muted">
          {memberCount} {memberCount === 1 ? "member" : "members"}
          {joined ? " · You are a member" : ""}
        </span>
        {canJoin ? (
          <button type="button" onClick={toggle} disabled={busy} className={joined ? "btn" : "btn-solid"}>
            {busy ? "Saving…" : joined ? "Leave group" : "Join group"}
          </button>
        ) : (
          <span className="chip">Read only</span>
        )}
      </div>
      {notice ? <p className="text-xs faint">{notice}</p> : null}
      {error ? (
        <p role="alert" className="text-xs text-[var(--magenta)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
