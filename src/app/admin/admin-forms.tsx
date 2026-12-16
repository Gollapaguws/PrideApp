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

async function request(url: string, body: unknown, method = "POST"): Promise<Result> {
  const response = await fetch(url, {
    method,
    ...(method === "DELETE"
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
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

  async function run(url: string, body: unknown, method = "POST") {
    setBusy(true);
    setResult(null);
    try {
      const next = await request(url, body, method);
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
        className="field px-2 py-1 text-xs"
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
        className="w-40 field px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={busy}
        className="btn-solid px-2 py-1 text-xs disabled:opacity-50"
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
        className="field px-2 py-1 text-xs"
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
        className="field px-2 py-1 text-xs"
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
        className="w-40 field px-2 py-1 text-xs"
      />
      <label className="sr-only" htmlFor={`notes-${slug}`}>
        Notes
      </label>
      <input
        id={`notes-${slug}`}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="Notes (optional)"
        className="w-40 field px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={busy}
        className="btn px-2 py-1 text-xs disabled:opacity-50"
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
        className="w-40 field px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={busy}
        className={`${verified ? "btn-danger" : "btn-solid"} px-2 py-1 text-xs`}
      >
        {busy ? "Saving…" : verified ? "Clear age check" : "Set age check"}
      </button>
      <Message result={result} />
    </form>
  );
}

const MUTE_OPTIONS = [
  [1, "1 hour"],
  [24, "24 hours"],
  [168, "7 days"],
] as const;

const REPORT_STATE_LABELS: Record<string, string> = {
  OPEN: "Open",
  REVIEWING: "In review",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};

export function ReportForm({ reportId, state }: { reportId: string; state: string }) {
  const { busy, result, run } = useAction();
  const [note, setNote] = useState("");

  async function setState(next: "REVIEWING" | "RESOLVED" | "DISMISSED") {
    await run(`/api/admin/reports/${encodeURIComponent(reportId)}`, { state: next, resolution: note }, "PATCH");
    if (next !== "REVIEWING") setNote("");
  }

  return (
    <div className="space-y-2">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void setState(state === "REVIEWING" ? "RESOLVED" : "REVIEWING");
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <label className="sr-only" htmlFor={`report-note-${reportId}`}>
          Moderator note
        </label>
        <input
          id={`report-note-${reportId}`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Note (needed to close)"
          className="w-48 field px-2 py-1 text-xs"
        />
        {state !== "REVIEWING" ? (
          <button type="submit" disabled={busy} className="btn px-2 py-1 text-xs disabled:opacity-50">
            {busy ? "Saving…" : "Start review"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void setState("RESOLVED")}
          disabled={busy}
          className="btn-solid px-2 py-1 text-xs disabled:opacity-50"
        >
          Resolve
        </button>
        <button
          type="button"
          onClick={() => void setState("DISMISSED")}
          disabled={busy}
          className="btn px-2 py-1 text-xs disabled:opacity-50"
        >
          Dismiss
        </button>
        <span className="text-xs muted">Now: {REPORT_STATE_LABELS[state] ?? state}</span>
      </form>
      <Message result={result} />
    </div>
  );
}

export function UserModerationForm({
  userId,
  status,
  muted,
}: {
  userId: string;
  status: string;
  muted: boolean;
}) {
  const { busy, result, run } = useAction();
  const [hours, setHours] = useState<string>("24");
  const [reason, setReason] = useState("");

  async function act(action: "mute" | "unmute" | "suspend" | "reinstate") {
    await run(`/api/admin/users/${encodeURIComponent(userId)}/moderation`, {
      action,
      hours: Number(hours),
      reason,
    });
    setReason("");
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void act(muted ? "unmute" : "mute");
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <label className="sr-only" htmlFor={`mod-hours-${userId}`}>
        Mute length
      </label>
      <select
        id={`mod-hours-${userId}`}
        value={hours}
        onChange={(event) => setHours(event.target.value)}
        className="field px-2 py-1 text-xs"
      >
        {MUTE_OPTIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`mod-reason-${userId}`}>
        Reason
      </label>
      <input
        id={`mod-reason-${userId}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        required
        minLength={5}
        placeholder="Reason (5+ characters)"
        className="w-40 field px-2 py-1 text-xs"
      />
      <button type="submit" disabled={busy} className="btn px-2 py-1 text-xs disabled:opacity-50">
        {muted ? "Unmute" : "Mute"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void act(status === "suspended" ? "reinstate" : "suspend")}
        className={`${status === "suspended" ? "btn-solid" : "btn-danger"} px-2 py-1 text-xs disabled:opacity-50`}
      >
        {status === "suspended" ? "Reinstate" : "Suspend"}
      </button>
      <Message result={result} />
    </form>
  );
}

const ROOM_STATUS_OPTIONS = [
  ["OPEN", "Open"],
  ["READ_ONLY", "Read only"],
  ["CLOSED", "Archived (hidden from public)"],
] as const;

type RoomValues = {
  slug: string;
  name: string;
  description: string;
  topic: string;
  status: string;
  maxMembers: number;
  slowModeSeconds: number;
  sortOrder: number;
  ageRestricted: boolean;
};

function RoomFields({
  values,
  onChange,
  editing,
}: {
  values: RoomValues;
  onChange: (next: Partial<RoomValues>) => void;
  editing: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!editing ? (
        <>
          <label className="sr-only" htmlFor="room-slug">
            Slug
          </label>
          <input
            id="room-slug"
            value={values.slug}
            onChange={(event) => onChange({ slug: event.target.value })}
            required
            minLength={3}
            maxLength={40}
            placeholder="Slug (e.g. pride-march)"
            className="w-44 field px-2 py-1 text-xs"
          />
        </>
      ) : null}
      <label className="sr-only" htmlFor={`room-name-${values.slug}`}>
        Name
      </label>
      <input
        id={`room-name-${values.slug}`}
        value={values.name}
        onChange={(event) => onChange({ name: event.target.value })}
        required
        minLength={2}
        maxLength={80}
        placeholder="Room name"
        className="w-48 field px-2 py-1 text-xs"
      />
      <label className="sr-only" htmlFor={`room-topic-${values.slug}`}>
        Topic
      </label>
      <input
        id={`room-topic-${values.slug}`}
        value={values.topic}
        onChange={(event) => onChange({ topic: event.target.value })}
        maxLength={40}
        placeholder="Topic (optional)"
        className="w-36 field px-2 py-1 text-xs"
      />
      <label className="sr-only" htmlFor={`room-status-${values.slug}`}>
        Status
      </label>
      <select
        id={`room-status-${values.slug}`}
        value={values.status}
        onChange={(event) => onChange({ status: event.target.value })}
        className="field px-2 py-1 text-xs"
      >
        {ROOM_STATUS_OPTIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`room-cap-${values.slug}`}>
        Member cap
      </label>
      <input
        id={`room-cap-${values.slug}`}
        type="number"
        min={2}
        max={5000}
        value={values.maxMembers}
        onChange={(event) => onChange({ maxMembers: Number(event.target.value) })}
        className="w-24 field px-2 py-1 text-xs"
      />
      <span className="text-xs faint">members</span>
      <label className="sr-only" htmlFor={`room-slow-${values.slug}`}>
        Slow mode in seconds
      </label>
      <input
        id={`room-slow-${values.slug}`}
        type="number"
        min={0}
        max={3600}
        value={values.slowModeSeconds}
        onChange={(event) => onChange({ slowModeSeconds: Number(event.target.value) })}
        className="w-20 field px-2 py-1 text-xs"
      />
      <span className="text-xs faint">s slow mode</span>
      <label className="sr-only" htmlFor={`room-sort-${values.slug}`}>
        Sort order
      </label>
      <input
        id={`room-sort-${values.slug}`}
        type="number"
        min={0}
        max={999}
        value={values.sortOrder}
        onChange={(event) => onChange({ sortOrder: Number(event.target.value) })}
        className="w-20 field px-2 py-1 text-xs"
        title="Sort order (lower comes first)"
      />
      <label className="flex items-center gap-1 text-xs">
        <input
          type="checkbox"
          checked={values.ageRestricted}
          onChange={(event) => onChange({ ageRestricted: event.target.checked })}
        />
        <span>Adults with an ID check only</span>
      </label>
    </div>
  );
}

export function RoomForm({
  room,
}: {
  room: Omit<RoomValues, "description" | "topic"> & { description: string | null; topic: string | null };
}) {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<RoomValues>({
    ...room,
    description: room.description ?? "",
    topic: room.topic ?? "",
  });
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(
      `/api/admin/rooms/${encodeURIComponent(room.slug)}`,
      {
        name: values.name,
        description: values.description,
        topic: values.topic,
        status: values.status,
        maxMembers: values.maxMembers,
        slowModeSeconds: values.slowModeSeconds,
        sortOrder: values.sortOrder,
        ageRestricted: values.ageRestricted,
        reason,
      },
      "PATCH",
    );
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs muted">
        <span>/{room.slug}</span>
      </div>
      <RoomFields
        values={values}
        editing
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`room-desc-${room.slug}`}>
          Description
        </label>
        <input
          id={`room-desc-${room.slug}`}
          value={values.description}
          onChange={(event) => setValues((prev) => ({ ...prev, description: event.target.value }))}
          maxLength={300}
          placeholder="Description (optional)"
          className="min-w-0 flex-1 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`room-reason-${room.slug}`}>
          Reason
        </label>
        <input
          id={`room-reason-${room.slug}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Saving…" : "Save room"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export function NewRoomForm() {
  const { busy, result, run } = useAction();
  const empty: RoomValues = {
    slug: "",
    name: "",
    description: "",
    topic: "",
    status: "OPEN",
    maxMembers: 200,
    slowModeSeconds: 15,
    sortOrder: 0,
    ageRestricted: false,
  };
  const [values, setValues] = useState<RoomValues>(empty);
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run("/api/admin/rooms", { ...values, reason });
    setValues((prev) => ({ ...empty, sortOrder: prev.sortOrder, maxMembers: prev.maxMembers, slowModeSeconds: prev.slowModeSeconds }));
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2 panel p-4">
      <h2 className="serif text-lg">New room</h2>
      <RoomFields
        values={values}
        editing={false}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="room-new-desc">
          Description
        </label>
        <input
          id="room-new-desc"
          value={values.description}
          onChange={(event) => setValues((prev) => ({ ...prev, description: event.target.value }))}
          maxLength={300}
          placeholder="Description (optional)"
          className="min-w-0 flex-1 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor="room-new-reason">
          Reason
        </label>
        <input
          id="room-new-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Creating…" : "Create room"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export function RemoveMessageForm({ slug, messageId }: { slug: string; messageId: string }) {
  const { busy, result, run } = useAction();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(
          `/api/rooms/${encodeURIComponent(slug)}/messages/${encodeURIComponent(messageId)}`,
          null,
          "DELETE",
        );
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <button type="submit" disabled={busy} className="btn-danger px-2 py-1 text-xs disabled:opacity-50">
        {busy ? "Removing…" : "Remove message"}
      </button>
      <Message result={result} />
    </form>
  );
}

/**
 * Identity and age check review. A pass needs all four ticks. The reason is
 * required for a pass and for a reject. The photos are deleted on save.
 */
export function AgeCheckDecisionForm({ id }: { id: string }) {
  const { busy, result, run } = useAction();
  const [liveness, setLiveness] = useState(false);
  const [match, setMatch] = useState(false);
  const [dob, setDob] = useState(false);
  const [valid, setValid] = useState(false);
  const [reason, setReason] = useState("");

  const allTicked = liveness && match && dob && valid;
  const reasonOk = reason.trim().length >= 5;

  async function decide(action: "pass" | "reject") {
    if (!reasonOk || busy) return;
    await run(`/api/admin/age-checks/${encodeURIComponent(id)}`, {
      action,
      livenessConfirmed: liveness,
      photoMatched: match,
      dobConfirmed: dob,
      documentValid: valid,
      reason,
    });
    setReason("");
  }

  const ticks: [string, boolean, (next: boolean) => void][] = [
    ["The selfie shows a live person, not a printed photo or a screen.", liveness, setLiveness],
    ["The photo on the ID matches the person in the selfie.", match, setMatch],
    ["The date of birth on the ID shows 18 or older.", dob, setDob],
    ["The ID looks genuine and is not expired.", valid, setValid],
  ];

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void decide("pass");
      }}
      className="space-y-2"
    >
      <fieldset className="space-y-1">
        <legend className="text-xs font-medium">Tick each check that is true</legend>
        {ticks.map(([label, checked, set]) => (
          <label key={label} className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => set(event.target.checked)}
              className="mt-0.5"
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`age-check-reason-${id}`}>
          Reason
        </label>
        <input
          id={`age-check-reason-${id}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-56 field px-2 py-1 text-xs"
        />
        <button
          type="submit"
          disabled={busy || !allTicked || !reasonOk}
          className="btn-solid px-2 py-1 text-xs disabled:opacity-50"
        >
          {busy ? "Saving…" : "Pass (18+)"}
        </button>
        <button
          type="button"
          onClick={() => void decide("reject")}
          disabled={busy || !reasonOk}
          className="btn-danger px-2 py-1 text-xs disabled:opacity-50"
        >
          Reject
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}
