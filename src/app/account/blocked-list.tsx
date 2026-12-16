"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type BlockedPerson = { userId: string; name: string; handle: string | null };

export default function BlockedList({ people }: { people: BlockedPerson[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function unblock(userId: string) {
    setBusyId(userId);
    setError("");
    try {
      const response = await fetch(`/api/blocks/${encodeURIComponent(userId)}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "That did not work.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-2">
      {error ? <p className="text-sm text-[var(--pink)]">{error}</p> : null}
      <ul className="space-y-2">
        {people.map((person) => (
          <li key={person.userId} className="panel flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <span>
              {person.name}
              {person.handle ? <span className="faint"> @{person.handle}</span> : null}
            </span>
            <button
              type="button"
              onClick={() => unblock(person.userId)}
              disabled={busyId === person.userId}
              className="btn px-2 py-1 text-xs"
            >
              {busyId === person.userId ? "Unblocking…" : "Unblock"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
