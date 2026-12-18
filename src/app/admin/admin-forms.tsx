"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { CARE_KINDS } from "@/lib/content-admin";
import { EVENT_CATEGORIES, EVENT_TAGS } from "@/lib/event-admin";
import { SOS_KINDS } from "@/lib/sos-admin";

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

type RowError = { row: number; error: string };
type Result = { ok: boolean; message: string; errors?: RowError[] };

async function request(url: string, body: unknown, method = "POST"): Promise<Result> {
  const response = await fetch(url, {
    method,
    ...(method === "DELETE"
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
    trustStatus?: string;
    errors?: RowError[];
  };

  // A stale page is the usual cause here: reload so the table shows the true state.
  if (response.status === 401) {
    return { ok: false, message: "Your session ended. Sign in again." };
  }
  if (!response.ok) {
    return {
      ok: false,
      message: data.error ?? `Request failed (${response.status}).`,
      errors: data.errors,
    };
  }
  return {
    ok: true,
    message:
      typeof data.message === "string"
        ? data.message
        : `Saved${data.trustStatus ? `: ${TRUST_LABELS[data.trustStatus] ?? data.trustStatus}` : ""}.`,
    errors: data.errors,
  };
}

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function run(url: string, body: unknown, method = "POST"): Promise<Result> {
    setBusy(true);
    setResult(null);
    try {
      const next = await request(url, body, method);
      setResult(next);
      if (next.ok) router.refresh();
      return next;
    } catch {
      const next: Result = { ok: false, message: "Could not reach the server." };
      setResult(next);
      return next;
    } finally {
      setBusy(false);
    }
  }

  return { busy, result, run };
}

function Message({ result }: { result: Result | null }) {
  if (!result) return null;
  return (
    <p className={`text-xs ${result.ok ? "text-[var(--lime)]" : "text-[var(--magenta)]"}`} role="status">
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
  const [validUntil, setValidUntil] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(`/api/admin/listings/${encodeURIComponent(slug)}/verifications`, {
      kind,
      outcome,
      reference,
      notes,
      validUntil: validUntil ? new Date(`${validUntil}T23:59:59+02:00`).toISOString() : null,
    });
    setReference("");
    setNotes("");
    setValidUntil("");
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
      <label className="text-xs faint" htmlFor={`valid-${slug}`}>
        Valid until
      </label>
      <input
        id={`valid-${slug}`}
        type="date"
        value={validUntil}
        onChange={(event) => setValidUntil(event.target.value)}
        className="field px-2 py-1 text-xs"
        title="Optional. A passed check stops counting after this date."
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

// Quick action from the report queue: hide a reported listing from the public directory.
export function ReportListingAction({ slug }: { slug: string }) {
  const { busy, result, run } = useAction();
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(`/api/admin/listings/${encodeURIComponent(slug)}/trust`, {
      status: "SUSPENDED",
      reason,
    });
    setReason("");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`report-listing-reason-${slug}`}>
        Reason
      </label>
      <input
        id={`report-listing-reason-${slug}`}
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
        className="btn-danger px-2 py-1 text-xs disabled:opacity-50"
        title="Sets the trust label to Suspended. The listing stays out of the public directory."
      >
        {busy ? "Saving…" : "Suspend listing"}
      </button>
      <Message result={result} />
    </form>
  );
}

// Quick action from the report queue: take a reported event off the calendar.
export function ReportEventAction({ slug }: { slug: string }) {
  const { busy, result, run } = useAction();
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(
      `/api/admin/events/${encodeURIComponent(slug)}`,
      { status: "draft", reason },
      "PATCH",
    );
    setReason("");
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`report-event-reason-${slug}`}>
        Reason
      </label>
      <input
        id={`report-event-reason-${slug}`}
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
        className="btn-danger px-2 py-1 text-xs disabled:opacity-50"
        title="Sets the event back to draft. It leaves the public calendar."
      >
        {busy ? "Saving…" : "Unpublish event"}
      </button>
      <Message result={result} />
    </form>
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

const GROUP_STATE_OPTIONS = [
  ["open", "Open (people can join)"],
  ["readonly", "Read only (no new joins)"],
  ["closed", "Closed (hidden from public)"],
] as const;

type GroupValues = {
  countryCode: string;
  slug: string;
  name: string;
  description: string;
  moderationState: string;
};

function GroupFields({
  values,
  onChange,
  editing,
  countries,
}: {
  values: GroupValues;
  onChange: (next: Partial<GroupValues>) => void;
  editing: boolean;
  countries: { code: string; name: string; flag: string | null }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!editing ? (
        <>
          <label className="sr-only" htmlFor="group-country">
            Country
          </label>
          <select
            id="group-country"
            value={values.countryCode}
            onChange={(event) => onChange({ countryCode: event.target.value })}
            required
            className="field px-2 py-1 text-xs"
          >
            <option value="">Country…</option>
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name} ({country.code})
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="group-slug">
            Slug
          </label>
          <input
            id="group-slug"
            value={values.slug}
            onChange={(event) => onChange({ slug: event.target.value })}
            required
            minLength={3}
            maxLength={40}
            placeholder="Slug (e.g. south-africa)"
            className="w-44 field px-2 py-1 text-xs"
          />
        </>
      ) : null}
      <label className="sr-only" htmlFor={`group-name-${values.slug}`}>
        Name
      </label>
      <input
        id={`group-name-${values.slug}`}
        value={values.name}
        onChange={(event) => onChange({ name: event.target.value })}
        required
        minLength={2}
        maxLength={80}
        placeholder="Group name"
        className="w-48 field px-2 py-1 text-xs"
      />
      <label className="sr-only" htmlFor={`group-state-${values.slug}`}>
        State
      </label>
      <select
        id={`group-state-${values.slug}`}
        value={values.moderationState}
        onChange={(event) => onChange({ moderationState: event.target.value })}
        className="field px-2 py-1 text-xs"
      >
        {GROUP_STATE_OPTIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function GroupForm({
  group,
}: {
  group: {
    slug: string;
    name: string;
    description: string | null;
    moderationState: string;
  };
}) {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<GroupValues>({
    countryCode: "",
    slug: group.slug,
    name: group.name,
    description: group.description ?? "",
    moderationState: group.moderationState,
  });
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(
      `/api/admin/groups/${encodeURIComponent(group.slug)}`,
      {
        name: values.name,
        description: values.description,
        moderationState: values.moderationState,
        reason,
      },
      "PATCH",
    );
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs muted">
        <span>/{group.slug}</span>
      </div>
      <GroupFields values={values} editing countries={[]} onChange={(next) => setValues((prev) => ({ ...prev, ...next }))} />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`group-desc-${group.slug}`}>
          Description
        </label>
        <input
          id={`group-desc-${group.slug}`}
          value={values.description}
          onChange={(event) => setValues((prev) => ({ ...prev, description: event.target.value }))}
          maxLength={300}
          placeholder="Description (optional)"
          className="min-w-0 flex-1 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`group-reason-${group.slug}`}>
          Reason
        </label>
        <input
          id={`group-reason-${group.slug}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Saving…" : "Save group"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export function NewGroupForm({
  countries,
}: {
  countries: { code: string; name: string; flag: string | null }[];
}) {
  const { busy, result, run } = useAction();
  const empty: GroupValues = {
    countryCode: "",
    slug: "",
    name: "",
    description: "",
    moderationState: "open",
  };
  const [values, setValues] = useState<GroupValues>(empty);
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run("/api/admin/groups", { ...values, reason });
    setValues(empty);
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2 panel p-4">
      <h2 className="serif text-lg">New group</h2>
      <GroupFields
        values={values}
        editing={false}
        countries={countries}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="group-new-desc">
          Description
        </label>
        <input
          id="group-new-desc"
          value={values.description}
          onChange={(event) => setValues((prev) => ({ ...prev, description: event.target.value }))}
          maxLength={300}
          placeholder="Description (optional)"
          className="min-w-0 flex-1 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor="group-new-reason">
          Reason
        </label>
        <input
          id="group-new-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Creating…" : "Create group"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

const EVENT_CATEGORY_OPTIONS: [string, string][] = [
  ["", "No category"],
  ...EVENT_CATEGORIES.map(([value, label]) => [value, label] as [string, string]),
];

const EVENT_STATUS_OPTIONS = [
  ["draft", "Draft (hidden from the calendar)"],
  ["published", "Published (shown on the calendar)"],
] as const;

const EVENT_TICKET_OPTIONS = [
  ["FREE", "Free"],
  ["EXTERNAL", "Tickets at the organiser (external link)"],
] as const;

export type EventFormEvent = {
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  organiserName: string | null;
  organiserUrl: string | null;
  ticketUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  venue: string | null;
  venueArea: string | null;
  category: string | null;
  tags: string[];
  accessibilityNotes: string | null;
  priceNote: string | null;
  ticketMode: string;
  status: string;
};

type EventValues = {
  title: string;
  summary: string;
  description: string;
  organiserName: string;
  organiserUrl: string;
  ticketUrl: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  venueArea: string;
  category: string;
  tags: string[];
  accessibilityNotes: string;
  priceNote: string;
  ticketMode: string;
  status: string;
};

/** Show an ISO date as a datetime-local value in South African time. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Read a datetime-local value as South African time and return ISO text. */
function fromLocalInput(value: string): string | null {
  const clean = value.trim();
  if (!clean) return null;
  const withSeconds = clean.length === 16 ? `${clean}:00` : clean;
  const date = new Date(`${withSeconds}+02:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function eventPayload(values: EventValues) {
  return {
    title: values.title,
    summary: values.summary,
    description: values.description,
    organiserName: values.organiserName,
    organiserUrl: values.organiserUrl,
    ticketUrl: values.ticketUrl,
    startsAt: fromLocalInput(values.startsAt) ?? values.startsAt,
    endsAt: fromLocalInput(values.endsAt),
    venue: values.venue,
    venueArea: values.venueArea,
    category: values.category,
    tags: values.tags,
    accessibilityNotes: values.accessibilityNotes,
    priceNote: values.priceNote,
    ticketMode: values.ticketMode,
    status: values.status,
  };
}

function EventField({
  label,
  children,
  wide,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={`flex flex-col gap-0.5 text-xs ${wide ? "sm:col-span-2" : ""}`}>
      <span className="muted">{label}</span>
      {children}
    </label>
  );
}

function EventFieldGrid({
  values,
  onChange,
  editing,
  slug,
  onSlug,
}: {
  values: EventValues;
  onChange: (next: Partial<EventValues>) => void;
  editing: boolean;
  slug: string;
  onSlug: (next: string) => void;
}) {
  function toggleTag(tag: string) {
    onChange({
      tags: values.tags.includes(tag)
        ? values.tags.filter((item) => item !== tag)
        : [...values.tags, tag],
    });
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {!editing ? (
        <EventField label="Slug (lowercase and hyphens; fixed after create)">
          <input
            value={slug}
            onChange={(event) => onSlug(event.target.value)}
            required
            minLength={3}
            maxLength={80}
            placeholder="e.g. pride-march"
            className="field px-2 py-1 text-xs"
          />
        </EventField>
      ) : null}
      <EventField label="Title">
        <input
          value={values.title}
          onChange={(event) => onChange({ title: event.target.value })}
          required
          minLength={2}
          maxLength={140}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Category">
        <select
          value={values.category}
          onChange={(event) => onChange({ category: event.target.value })}
          className="field px-2 py-1 text-xs"
        >
          {EVENT_CATEGORY_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </EventField>
      <EventField label="Starts (South African time)">
        <input
          type="datetime-local"
          value={values.startsAt}
          onChange={(event) => onChange({ startsAt: event.target.value })}
          required
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Ends (optional, South African time)">
        <input
          type="datetime-local"
          value={values.endsAt}
          onChange={(event) => onChange({ endsAt: event.target.value })}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Venue">
        <input
          value={values.venue}
          onChange={(event) => onChange({ venue: event.target.value })}
          maxLength={160}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Area (suburb or part of town)">
        <input
          value={values.venueArea}
          onChange={(event) => onChange({ venueArea: event.target.value })}
          maxLength={80}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Summary (shown on the calendar card)" wide>
        <input
          value={values.summary}
          onChange={(event) => onChange({ summary: event.target.value })}
          maxLength={300}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Description" wide>
        <textarea
          value={values.description}
          onChange={(event) => onChange({ description: event.target.value })}
          maxLength={5000}
          rows={2}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Organiser name">
        <input
          value={values.organiserName}
          onChange={(event) => onChange({ organiserName: event.target.value })}
          maxLength={120}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Organiser link">
        <input
          type="url"
          value={values.organiserUrl}
          onChange={(event) => onChange({ organiserUrl: event.target.value })}
          maxLength={500}
          placeholder="https://…"
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Price note">
        <input
          value={values.priceNote}
          onChange={(event) => onChange({ priceNote: event.target.value })}
          maxLength={120}
          placeholder="e.g. Free or R150 at the door"
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Tickets">
        <select
          value={values.ticketMode}
          onChange={(event) => onChange({ ticketMode: event.target.value })}
          className="field px-2 py-1 text-xs"
        >
          {EVENT_TICKET_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </EventField>
      <EventField label="Ticket link (needed for tickets at the organiser)">
        <input
          type="url"
          value={values.ticketUrl}
          onChange={(event) => onChange({ ticketUrl: event.target.value })}
          maxLength={500}
          placeholder="https://…"
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Accessibility notes" wide>
        <input
          value={values.accessibilityNotes}
          onChange={(event) => onChange({ accessibilityNotes: event.target.value })}
          maxLength={500}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <div className="flex flex-col gap-1 text-xs sm:col-span-2">
        <span className="muted">Tags</span>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {EVENT_TAGS.map(([tag, label]) => (
            <label key={tag} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={values.tags.includes(tag)}
                onChange={() => toggleTag(tag)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
      <EventField label="Calendar status">
        <select
          value={values.status}
          onChange={(event) => onChange({ status: event.target.value })}
          className="field px-2 py-1 text-xs"
        >
          {EVENT_STATUS_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </EventField>
    </div>
  );
}

const EMPTY_EVENT: EventValues = {
  title: "",
  summary: "",
  description: "",
  organiserName: "",
  organiserUrl: "",
  ticketUrl: "",
  startsAt: "",
  endsAt: "",
  venue: "",
  venueArea: "",
  category: "",
  tags: [],
  accessibilityNotes: "",
  priceNote: "",
  ticketMode: "FREE",
  status: "draft",
};

export function EventForm({ event }: { event: EventFormEvent }) {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<EventValues>({
    title: event.title,
    summary: event.summary ?? "",
    description: event.description ?? "",
    organiserName: event.organiserName ?? "",
    organiserUrl: event.organiserUrl ?? "",
    ticketUrl: event.ticketUrl ?? "",
    startsAt: toLocalInput(event.startsAt),
    endsAt: toLocalInput(event.endsAt),
    venue: event.venue ?? "",
    venueArea: event.venueArea ?? "",
    category: event.category ?? "",
    tags: event.tags,
    accessibilityNotes: event.accessibilityNotes ?? "",
    priceNote: event.priceNote ?? "",
    ticketMode: event.ticketMode,
    status: event.status,
  });
  const [reason, setReason] = useState("");

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    await run(
      `/api/admin/events/${encodeURIComponent(event.slug)}`,
      { ...eventPayload(values), reason },
      "PATCH",
    );
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <p className="text-xs muted">/{event.slug}</p>
      <EventFieldGrid
        values={values}
        editing
        slug={event.slug}
        onSlug={() => undefined}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`event-reason-${event.slug}`}>
          Reason
        </label>
        <input
          id={`event-reason-${event.slug}`}
          value={reason}
          onChange={(changeEvent) => setReason(changeEvent.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Saving…" : "Save event"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export function NewEventForm() {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<EventValues>(EMPTY_EVENT);
  const [slug, setSlug] = useState("");
  const [reason, setReason] = useState("");

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    const next = await run("/api/admin/events", { slug, ...eventPayload(values), reason });
    if (next.ok) {
      setValues(EMPTY_EVENT);
      setSlug("");
      setReason("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 panel p-4">
      <h2 className="serif text-lg">New event</h2>
      <EventFieldGrid
        values={values}
        editing={false}
        slug={slug}
        onSlug={setSlug}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="event-new-reason">
          Reason
        </label>
        <input
          id="event-new-reason"
          value={reason}
          onChange={(changeEvent) => setReason(changeEvent.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Creating…" : "Create event"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export function ImportEventsForm() {
  const { busy, result, run } = useAction();
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [data, setData] = useState("");
  const [reason, setReason] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setFileError("");
    if (file.size > 200_000) {
      setFileError("The file is larger than 200 KB. Split it and try again.");
      input.value = "";
      return;
    }
    const text = await file.text();
    setData(text);
    setFileName(file.name);
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".json")) setFormat("json");
    else if (lower.endsWith(".csv")) setFormat("csv");
    input.value = "";
  }

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    const next = await run("/api/admin/events/import", { format, data, reason });
    if (next.ok) {
      setData("");
      setReason("");
      setFileName("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 panel p-4">
      <h2 className="serif text-lg">Bulk import events</h2>
      <p className="text-xs muted">
        Paste CSV or JSON below, or choose a file. The header or keys must use these columns:
        slug, title, startsAt, endsAt, summary, description, organiserName, organiserUrl,
        ticketUrl, venue, venueArea, category, tags, accessibilityNotes, priceNote, ticketMode,
        status. The header needs slug, title and startsAt. Separate tags with a semicolon (;).
        Write times like 2027-02-05 14:00 (South African time). Rows without status are saved as
        draft. A row with the slug of an existing event updates that event, except a sample
        event. A bad row is skipped and shows its row number.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs" htmlFor="event-import-format">
          Format{" "}
          <select
            id="event-import-format"
            value={format}
            onChange={(event) => setFormat(event.target.value === "json" ? "json" : "csv")}
            className="field px-2 py-1 text-xs"
          >
            <option value="csv">CSV</option>
            <option value="json">JSON</option>
          </select>
        </label>
        <label className="text-xs" htmlFor="event-import-file">
          File{" "}
          <input
            id="event-import-file"
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={(event) => void onFile(event)}
            className="text-xs"
          />
        </label>
        {fileName ? <span className="text-xs faint">Loaded: {fileName}</span> : null}
        {fileError ? <span className="text-xs text-[var(--magenta)]">{fileError}</span> : null}
      </div>
      <label className="sr-only" htmlFor="event-import-data">
        CSV or JSON rows
      </label>
      <textarea
        id="event-import-data"
        value={data}
        onChange={(event) => setData(event.target.value)}
        required
        rows={5}
        spellCheck={false}
        placeholder={
          "slug,title,startsAt,endsAt,category,tags,venue,venueArea,priceNote,ticketMode,ticketUrl,status\nexample-march,Example march,2027-02-06 10:00,2027-02-06 12:00,march,free;accessible,Example venue,City Centre,Free,FREE,,draft"
        }
        className="w-full field px-2 py-1 font-mono text-xs"
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="event-import-reason">
          Reason
        </label>
        <input
          id="event-import-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Importing…" : "Import events"}
        </button>
        <Message result={result} />
      </div>
      {result?.errors && result.errors.length > 0 ? (
        <ul className="space-y-0.5 text-xs text-[var(--magenta)]">
          {result.errors.map((item, index) => (
            <li key={`${item.row}-${index}`}>
              Row {item.row}: {item.error}
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}

const GUIDE_STATUS_OPTIONS = [
  ["draft", "Draft (hidden from the public)"],
  ["published", "Published (shown on the site)"],
] as const;

export type GuideFormGuide = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  sourceName: string | null;
  sourceUrl: string | null;
  status: string;
  sortOrder: number;
};

type GuideValues = {
  title: string;
  summary: string;
  body: string;
  sourceName: string;
  sourceUrl: string;
  status: string;
  sortOrder: number;
};

function guidePayload(values: GuideValues) {
  return {
    title: values.title,
    summary: values.summary,
    body: values.body,
    sourceName: values.sourceName,
    sourceUrl: values.sourceUrl,
    status: values.status,
    sortOrder: values.sortOrder,
  };
}

function GuideFieldGrid({
  values,
  onChange,
  editing,
  slug,
  onSlug,
}: {
  values: GuideValues;
  onChange: (next: Partial<GuideValues>) => void;
  editing: boolean;
  slug: string;
  onSlug: (next: string) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {!editing ? (
        <EventField label="Slug (lowercase and hyphens; fixed after create)">
          <input
            value={slug}
            onChange={(event) => onSlug(event.target.value)}
            required
            minLength={3}
            maxLength={60}
            placeholder="e.g. first-pride"
            className="field px-2 py-1 text-xs"
          />
        </EventField>
      ) : null}
      <EventField label="Title">
        <input
          value={values.title}
          onChange={(event) => onChange({ title: event.target.value })}
          required
          minLength={2}
          maxLength={100}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Sort order (lower comes first)">
        <input
          type="number"
          min={0}
          max={999}
          value={values.sortOrder}
          onChange={(event) => onChange({ sortOrder: Number(event.target.value) })}
          className="w-24 field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Summary (shown on the guides list)" wide>
        <input
          value={values.summary}
          onChange={(event) => onChange({ summary: event.target.value })}
          required
          minLength={10}
          maxLength={300}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Guide text (blank line between paragraphs; plain text only)" wide>
        <textarea
          value={values.body}
          onChange={(event) => onChange({ body: event.target.value })}
          required
          minLength={20}
          maxLength={20000}
          rows={6}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Source name (optional)">
        <input
          value={values.sourceName}
          onChange={(event) => onChange({ sourceName: event.target.value })}
          maxLength={120}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Source link (optional)">
        <input
          type="url"
          value={values.sourceUrl}
          onChange={(event) => onChange({ sourceUrl: event.target.value })}
          maxLength={500}
          placeholder="https://…"
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Status">
        <select
          value={values.status}
          onChange={(event) => onChange({ status: event.target.value })}
          className="field px-2 py-1 text-xs"
        >
          {GUIDE_STATUS_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </EventField>
    </div>
  );
}

export function GuideForm({ guide }: { guide: GuideFormGuide }) {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<GuideValues>({
    title: guide.title,
    summary: guide.summary,
    body: guide.body,
    sourceName: guide.sourceName ?? "",
    sourceUrl: guide.sourceUrl ?? "",
    status: guide.status,
    sortOrder: guide.sortOrder,
  });
  const [reason, setReason] = useState("");

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    await run(
      `/api/admin/guides/${encodeURIComponent(guide.slug)}`,
      { ...guidePayload(values), reason },
      "PATCH",
    );
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <p className="text-xs muted">/{guide.slug}</p>
      <GuideFieldGrid
        values={values}
        editing
        slug={guide.slug}
        onSlug={() => undefined}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`guide-reason-${guide.slug}`}>
          Reason
        </label>
        <input
          id={`guide-reason-${guide.slug}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Saving…" : "Save guide"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

const EMPTY_GUIDE: GuideValues = {
  title: "",
  summary: "",
  body: "",
  sourceName: "",
  sourceUrl: "",
  status: "draft",
  sortOrder: 0,
};

export function NewGuideForm() {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<GuideValues>(EMPTY_GUIDE);
  const [slug, setSlug] = useState("");
  const [reason, setReason] = useState("");

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    const next = await run("/api/admin/guides", { slug, ...guidePayload(values), reason });
    if (next.ok) {
      setValues(EMPTY_GUIDE);
      setSlug("");
      setReason("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 panel p-4">
      <h2 className="serif text-lg">New guide</h2>
      <GuideFieldGrid
        values={values}
        editing={false}
        slug={slug}
        onSlug={setSlug}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="guide-new-reason">
          Reason
        </label>
        <input
          id="guide-new-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Creating…" : "Create guide"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export type CareFormResource = {
  id: string;
  name: string;
  kind: string;
  description: string | null;
  phone: string | null;
  url: string | null;
  address: string | null;
  sourceName: string;
  sourceUrl: string | null;
  lastVerifiedAt: string;
  status: string;
  sortOrder: number;
};

type CareValues = {
  name: string;
  kind: string;
  description: string;
  phone: string;
  url: string;
  address: string;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedAt: string;
  status: string;
  sortOrder: number;
};

function carePayload(values: CareValues) {
  return {
    name: values.name,
    kind: values.kind,
    description: values.description,
    phone: values.phone,
    url: values.url,
    address: values.address,
    sourceName: values.sourceName,
    sourceUrl: values.sourceUrl,
    lastVerifiedAt: values.lastVerifiedAt,
    status: values.status,
    sortOrder: values.sortOrder,
  };
}

function CareFieldGrid({
  values,
  onChange,
}: {
  values: CareValues;
  onChange: (next: Partial<CareValues>) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <EventField label="Name">
        <input
          value={values.name}
          onChange={(event) => onChange({ name: event.target.value })}
          required
          minLength={2}
          maxLength={120}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Type">
        <select
          value={values.kind}
          onChange={(event) => onChange({ kind: event.target.value })}
          className="field px-2 py-1 text-xs"
        >
          {CARE_KINDS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </EventField>
      <EventField label="Description (shown on the care page)" wide>
        <input
          value={values.description}
          onChange={(event) => onChange({ description: event.target.value })}
          maxLength={400}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Phone number">
        <input
          value={values.phone}
          onChange={(event) => onChange({ phone: event.target.value })}
          maxLength={40}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Web link">
        <input
          type="url"
          value={values.url}
          onChange={(event) => onChange({ url: event.target.value })}
          maxLength={500}
          placeholder="https://…"
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Address">
        <input
          value={values.address}
          onChange={(event) => onChange({ address: event.target.value })}
          maxLength={200}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Source name (where the details come from; required)">
        <input
          value={values.sourceName}
          onChange={(event) => onChange({ sourceName: event.target.value })}
          required
          minLength={2}
          maxLength={160}
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Source link">
        <input
          type="url"
          value={values.sourceUrl}
          onChange={(event) => onChange({ sourceUrl: event.target.value })}
          maxLength={500}
          placeholder="https://…"
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Last checked (date the details were confirmed)">
        <input
          type="date"
          value={values.lastVerifiedAt}
          onChange={(event) => onChange({ lastVerifiedAt: event.target.value })}
          required
          className="field px-2 py-1 text-xs"
        />
      </EventField>
      <EventField label="Status">
        <select
          value={values.status}
          onChange={(event) => onChange({ status: event.target.value })}
          className="field px-2 py-1 text-xs"
        >
          {GUIDE_STATUS_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </EventField>
      <EventField label="Sort order (lower comes first)">
        <input
          type="number"
          min={0}
          max={999}
          value={values.sortOrder}
          onChange={(event) => onChange({ sortOrder: Number(event.target.value) })}
          className="w-24 field px-2 py-1 text-xs"
        />
      </EventField>
    </div>
  );
}

export function CareForm({ resource }: { resource: CareFormResource }) {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<CareValues>({
    name: resource.name,
    kind: resource.kind,
    description: resource.description ?? "",
    phone: resource.phone ?? "",
    url: resource.url ?? "",
    address: resource.address ?? "",
    sourceName: resource.sourceName,
    sourceUrl: resource.sourceUrl ?? "",
    lastVerifiedAt: toLocalInput(resource.lastVerifiedAt).slice(0, 10),
    status: resource.status,
    sortOrder: resource.sortOrder,
  });
  const [reason, setReason] = useState("");

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    await run(
      `/api/admin/care/${encodeURIComponent(resource.id)}`,
      { ...carePayload(values), reason },
      "PATCH",
    );
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <CareFieldGrid
        values={values}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`care-reason-${resource.id}`}>
          Reason
        </label>
        <input
          id={`care-reason-${resource.id}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Saving…" : "Save care entry"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

const EMPTY_CARE: CareValues = {
  name: "",
  kind: "crisis_line",
  description: "",
  phone: "",
  url: "",
  address: "",
  sourceName: "",
  sourceUrl: "",
  lastVerifiedAt: "",
  status: "draft",
  sortOrder: 0,
};

export function NewCareForm() {
  const { busy, result, run } = useAction();
  const [values, setValues] = useState<CareValues>(EMPTY_CARE);
  const [reason, setReason] = useState("");

  async function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    const next = await run("/api/admin/care", { ...carePayload(values), reason });
    if (next.ok) {
      setValues(EMPTY_CARE);
      setReason("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 panel p-4">
      <h2 className="serif text-lg">New care entry</h2>
      <CareFieldGrid
        values={values}
        onChange={(next) => setValues((prev) => ({ ...prev, ...next }))}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="care-new-reason">
          Reason
        </label>
        <input
          id="care-new-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-44 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Creating…" : "Create care entry"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export function ListingEditForm({
  listing,
  categories,
}: {
  listing: {
    slug: string;
    name: string;
    categorySlug: string;
    description: string | null;
    address: string | null;
    phone: string | null;
    website: string | null;
  };
  categories: { slug: string; name: string }[];
}) {
  const { busy, result, run } = useAction();
  const [name, setName] = useState(listing.name);
  const [categorySlug, setCategorySlug] = useState(listing.categorySlug);
  const [description, setDescription] = useState(listing.description ?? "");
  const [address, setAddress] = useState(listing.address ?? "");
  const [phone, setPhone] = useState(listing.phone ?? "");
  const [website, setWebsite] = useState(listing.website ?? "");
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(
      `/api/admin/listings/${encodeURIComponent(listing.slug)}`,
      { name, categorySlug, description, address, phone, website, reason },
      "PATCH",
    );
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`listing-name-${listing.slug}`}>
          Name
        </label>
        <input
          id={`listing-name-${listing.slug}`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={2}
          maxLength={100}
          placeholder="Name"
          className="w-48 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`listing-cat-${listing.slug}`}>
          Category
        </label>
        <select
          id={`listing-cat-${listing.slug}`}
          value={categorySlug}
          onChange={(event) => setCategorySlug(event.target.value)}
          className="field px-2 py-1 text-xs"
        >
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor={`listing-addr-${listing.slug}`}>
          Address
        </label>
        <input
          id={`listing-addr-${listing.slug}`}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          maxLength={200}
          placeholder="Address or area (optional)"
          className="w-48 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`listing-phone-${listing.slug}`}>
          Phone
        </label>
        <input
          id={`listing-phone-${listing.slug}`}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          maxLength={40}
          placeholder="Phone (optional)"
          className="w-32 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`listing-web-${listing.slug}`}>
          Website
        </label>
        <input
          id={`listing-web-${listing.slug}`}
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          type="url"
          maxLength={300}
          placeholder="Website (optional)"
          className="w-44 field px-2 py-1 text-xs"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`listing-desc-${listing.slug}`}>
          Description
        </label>
        <textarea
          id={`listing-desc-${listing.slug}`}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={600}
          rows={2}
          placeholder="Description (optional)"
          className="min-w-0 flex-1 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`listing-reason-${listing.slug}`}>
          Reason
        </label>
        <input
          id={`listing-reason-${listing.slug}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-40 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Saving…" : "Save listing"}
        </button>
        <Message result={result} />
      </div>
    </form>
  );
}

export function SosForm({
  contact,
}: {
  contact: {
    id: string;
    label: string;
    number: string;
    kind: string;
    source: string | null;
    isActive: boolean;
    verifiedAt: string | null;
    needsRecheck: boolean;
  };
}) {
  const { busy, result, run } = useAction();
  const [label, setLabel] = useState(contact.label);
  const [number, setNumber] = useState(contact.number);
  const [kind, setKind] = useState(contact.kind);
  const [source, setSource] = useState(contact.source ?? "");
  const [isActive, setIsActive] = useState(contact.isActive);
  const [markChecked, setMarkChecked] = useState(false);
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await run(
      `/api/admin/sos/${encodeURIComponent(contact.id)}`,
      { label, number, kind, source, isActive, markChecked, reason },
      "PATCH",
    );
    setMarkChecked(false);
    setReason("");
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`sos-label-${contact.id}`}>
          Label
        </label>
        <input
          id={`sos-label-${contact.id}`}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          required
          minLength={2}
          maxLength={120}
          placeholder="Label"
          className="w-56 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`sos-number-${contact.id}`}>
          Number
        </label>
        <input
          id={`sos-number-${contact.id}`}
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          required
          minLength={3}
          maxLength={40}
          placeholder="Number"
          className="w-36 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor={`sos-kind-${contact.id}`}>
          Kind
        </label>
        <select
          id={`sos-kind-${contact.id}`}
          value={kind}
          onChange={(event) => setKind(event.target.value)}
          className="field px-2 py-1 text-xs"
        >
          {SOS_KINDS.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          <span>Shown on SOS page</span>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`sos-source-${contact.id}`}>
          Source
        </label>
        <input
          id={`sos-source-${contact.id}`}
          value={source}
          onChange={(event) => setSource(event.target.value)}
          maxLength={500}
          placeholder="Source name or link (optional)"
          className="min-w-0 flex-1 field px-2 py-1 text-xs"
        />
        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            checked={markChecked}
            onChange={(event) => setMarkChecked(event.target.checked)}
          />
          <span>I phoned this number today</span>
        </label>
        <label className="sr-only" htmlFor={`sos-reason-${contact.id}`}>
          Reason
        </label>
        <input
          id={`sos-reason-${contact.id}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          minLength={5}
          placeholder="Reason (5+ characters)"
          className="w-40 field px-2 py-1 text-xs"
        />
        <button type="submit" disabled={busy} className="btn-solid px-2 py-1 text-xs disabled:opacity-50">
          {busy ? "Saving…" : "Save number"}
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

/** Pride Connect moderation action. Needs a reason of 5+ characters. */
export function ConnectActionForm({
  action,
  targetId,
  label,
  tone = "danger",
}: {
  action: "remove_message" | "remove_photo" | "hide_profile" | "unhide_profile";
  targetId: string;
  label: string;
  tone?: "danger" | "solid";
}) {
  const { busy, result, run } = useAction();
  const [reason, setReason] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run("/api/admin/connect/action", { action, targetId, reason });
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <label className="sr-only" htmlFor={`connect-action-${action}-${targetId}`}>
        Reason
      </label>
      <input
        id={`connect-action-${action}-${targetId}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        required
        minLength={5}
        placeholder="Reason (5+ characters)"
        className="w-48 field px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={busy || reason.trim().length < 5}
        className={`${tone === "danger" ? "btn-danger" : "btn-solid"} px-2 py-1 text-xs disabled:opacity-50`}
      >
        {busy ? "Saving…" : label}
      </button>
      <Message result={result} />
    </form>
  );
}

/** Grant or remove Pride+ time for an account by email. No payment is taken. */
export function PridePlusForm() {
  const { busy, result, run } = useAction();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const ready = email.includes("@") && reason.trim().length >= 5 && !busy;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="connect-plus-email">
          Account email
        </label>
        <input
          id="connect-plus-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Account email"
          className="w-64 field px-2 py-1 text-xs"
        />
        <label className="sr-only" htmlFor="connect-plus-reason">
          Reason
        </label>
        <input
          id="connect-plus-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Reason (5+ characters)"
          className="w-48 field px-2 py-1 text-xs"
        />
        <button
          type="button"
          disabled={!ready}
          onClick={() =>
            void run("/api/admin/connect/action", { action: "grant_plus", email, reason })
          }
          className="btn-solid px-2 py-1 text-xs disabled:opacity-50"
        >
          Grant 30 days
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={() =>
            void run("/api/admin/connect/action", { action: "revoke_plus", email, reason })
          }
          className="btn-danger px-2 py-1 text-xs disabled:opacity-50"
        >
          Remove Pride+
        </button>
      </div>
      <Message result={result} />
    </div>
  );
}
