"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const TRUST_STATUSES = [
  "UNVERIFIED",
  "PENDING",
  "VERIFIED_OWNED",
  "VERIFIED_FRIENDLY",
  "COMMUNITY_SUPPORTER",
  "REJECTED",
  "SUSPENDED",
] as const;

export const TRUST_LABELS: Record<string, string> = {
  UNVERIFIED: "Not verified",
  PENDING: "Verification pending",
  VERIFIED_OWNED: "LGBTQ+-owned (needs a passed ownership check)",
  VERIFIED_FRIENDLY: "LGBTQ+-friendly (needs a passed conduct or ownership check)",
  COMMUNITY_SUPPORTER: "Community supporter",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};

type Result = { ok: boolean; message: string };

async function post(url: string, body: unknown): Promise<Result> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string; trustStatus?: string };

  // A stale page is the usual cause here: reload so the table shows the true state.
  if (response.status === 401) {
    return { ok: false, message: "Your session ended. Sign in again." };
  }
  if (!response.ok) {
    return { ok: false, message: data.error ?? `Request failed (${response.status}).` };
  }
  return { ok: true, message: `Saved${data.trustStatus ? `: ${TRUST_LABELS[data.trustStatus] ?? data.trustStatus}` : ""}.` };
}

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function run(url: string, body: unknown) {
    setBusy(true);
    setResult(null);
    try {
      const next = await post(url, body);
      setResult(next);
      if (next.ok) router.refresh();
    } catch {
      setResult({ ok: false, message: "Could not reach the server." });
    } finally {
      setBusy(false);
    }
  }

  return { busy, result, run };
}

function Message({ result }: { result: Result | null }) {
  if (!result) return null;
  return (
    <p className={`text-xs ${result.ok ? "text-green-700" : "text-red-700"}`} role="status">
      {result.message}
    </p>
  );
}

export function TrustForm({ slug, current }: { slug: string; current: string }) {
  const { busy, result, run } = useAction();
  const [status, setStatus] = useState(current);
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(`/api/admin/listings/${encodeURIComponent(slug)}/trust`, { status, reason });
    setReason("");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`status-${slug}`}>
        New trust label
      </label>
      <select
        id={`status-${slug}`}
        value={status}
        onChange={(event) => setStatus(event.target.value)}
        className="rounded border border-black/15 bg-white px-2 py-1 text-xs"
      >
        {TRUST_STATUSES.map((value) => (
          <option key={value} value={value}>
            {TRUST_LABELS[value]}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`reason-${slug}`}>
        Reason
      </label>
      <input
        id={`reason-${slug}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        required
        minLength={5}
        placeholder="Reason (5+ characters)"
        className="w-40 rounded border border-black/15 bg-white px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={busy}
        className="rounded bg-black px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
      >
        {busy ? "Saving…" : "Save"}
      </button>
      <Message result={result} />
    </form>
  );
}

const CHECK_KINDS = [
  ["OWNERSHIP", "Ownership"],
  ["CONDUCT", "Conduct"],
  ["LICENCE", "Licence"],
  ["IDENTITY", "Identity"],
  ["EMERGENCY_NUMBER", "Emergency number"],
] as const;

const CHECK_OUTCOMES = [
  ["PASSED", "Passed"],
  ["FAILED", "Failed"],
  ["PENDING", "Pending"],
] as const;

export function VerificationForm({ slug }: { slug: string }) {
  const { busy, result, run } = useAction();
  const [kind, setKind] = useState<string>("OWNERSHIP");
  const [outcome, setOutcome] = useState<string>("PASSED");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(`/api/admin/listings/${encodeURIComponent(slug)}/verifications`, {
      kind,
      outcome,
      reference,
      notes,
    });
    setReference("");
    setNotes("");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`kind-${slug}`}>
        Check type
      </label>
      <select
        id={`kind-${slug}`}
        value={kind}
        onChange={(event) => setKind(event.target.value)}
        className="rounded border border-black/15 bg-white px-2 py-1 text-xs"
      >
        {CHECK_KINDS.map(([value, label]) => (
          <option key={value} value={value}>
            {label} check
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`outcome-${slug}`}>
        Outcome
      </label>
      <select
        id={`outcome-${slug}`}
        value={outcome}
        onChange={(event) => setOutcome(event.target.value)}
        className="rounded border border-black/15 bg-white px-2 py-1 text-xs"
      >
        {CHECK_OUTCOMES.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`ref-${slug}`}>
        Reference
      </label>
      <input
        id={`ref-${slug}`}
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        required={outcome !== "PENDING"}
        placeholder="Reference (file or call)"
        className="w-40 rounded border border-black/15 bg-white px-2 py-1 text-xs"
      />
      <label className="sr-only" htmlFor={`notes-${slug}`}>
        Notes
      </label>
      <input
        id={`notes-${slug}`}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="Notes (optional)"
        className="w-40 rounded border border-black/15 bg-white px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={busy}
        className="rounded border border-black/20 bg-white px-2 py-1 text-xs font-medium disabled:opacity-50"
      >
        {busy ? "Saving…" : "Record check"}
      </button>
      <Message result={result} />
    </form>
  );
}

export function AgeForm({ userId, verified }: { userId: string; verified: boolean }) {
  const { busy, result, run } = useAction();
  const [reason, setReason] = useState("");

  async function submit(next: boolean) {
    await run(`/api/admin/users/${encodeURIComponent(userId)}/age-verification`, {
      verified: next,
      reason,
    });
    setReason("");
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(!verified);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <label className="sr-only" htmlFor={`reason-${userId}`}>
        Reason
      </label>
      <input
        id={`reason-${userId}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        required
        minLength={5}
        placeholder="Reason (5+ characters)"
        className="w-40 rounded border border-black/15 bg-white px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={busy}
        className={`rounded px-2 py-1 text-xs font-medium text-white disabled:opacity-50 ${
          verified ? "bg-red-700" : "bg-black"
        }`}
      >
        {busy ? "Saving…" : verified ? "Clear age check" : "Set age check"}
      </button>
      <Message result={result} />
    </form>
  );
}
