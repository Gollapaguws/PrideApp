"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Profile = {
  displayName: string;
  pronouns: string | null;
  bio: string | null;
  suburb: string | null;
  visibility: string;
  defaultRsvpVisibility: string;
  showSuburb: boolean;
  allowRoomInvites: boolean;
};

function usePost() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function post(url: string, body: unknown) {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return false;
      }
      setDone("Saved.");
      router.refresh();
      return true;
    } catch {
      setError("Could not reach the server.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, done, post, setError };
}

function Status({ error, done }: { error: string; done: string }) {
  if (!error && !done) return null;
  return (
    <p className={`text-sm ${error ? "text-[var(--pink)]" : "text-[var(--cyan)]"}`} role="status">
      {error || done}
    </p>
  );
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const { busy, error, done, post } = usePost();
  const [form, setForm] = useState(profile);

  function set<K extends keyof Profile>(key: K, value: Profile[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    await post("/api/profile", form);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Display name</span>
          <input
            value={form.displayName}
            onChange={(event) => set("displayName", event.target.value)}
            required
            maxLength={40}
            className="field w-full px-3 py-2"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Pronouns</span>
          <input
            value={form.pronouns ?? ""}
            onChange={(event) => set("pronouns", event.target.value)}
            maxLength={20}
            className="field w-full px-3 py-2"
          />
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">Short bio</span>
          <textarea
            value={form.bio ?? ""}
            onChange={(event) => set("bio", event.target.value)}
            maxLength={280}
            rows={3}
            className="field w-full px-3 py-2"
          />
          <span className="text-xs faint">{(form.bio ?? "").length} of 280 characters.</span>
        </label>
        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">Suburb</span>
          <input
            value={form.suburb ?? ""}
            onChange={(event) => set("suburb", event.target.value)}
            maxLength={60}
            className="field w-full px-3 py-2"
          />
        </label>
      </div>

      <fieldset className="panel space-y-3 p-4">
        <legend className="px-1 text-sm font-medium">Privacy</legend>
        <label className="block space-y-1 text-sm">
          <span>Who can see your profile?</span>
          <select
            value={form.visibility}
            onChange={(event) => set("visibility", event.target.value)}
            className="field w-full px-3 py-2 sm:w-auto"
          >
            <option value="rooms_only">Only people in my rooms</option>
            <option value="public">Anyone signed in</option>
          </select>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.showSuburb}
            onChange={(event) => set("showSuburb", event.target.checked)}
            className="mt-1"
          />
          <span>Show my suburb on my profile.</span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.allowRoomInvites}
            onChange={(event) => set("allowRoomInvites", event.target.checked)}
            className="mt-1"
          />
          <span>Let room moderators add me to rooms.</span>
        </label>
        <label className="block space-y-1 text-sm">
          <span>Who sees my RSVPs?</span>
          <select
            value={form.defaultRsvpVisibility}
            onChange={(event) => set("defaultRsvpVisibility", event.target.value)}
            className="field w-full px-3 py-2 sm:w-auto"
          >
            <option value="hidden">Nobody. The count is a total only</option>
            <option value="public">Show me as going</option>
          </select>
        </label>
      </fieldset>

      <Status error={error} done={done} />

      <button type="submit" disabled={busy} className="btn-solid">
        {busy ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

export function ConsentToggle({
  kind,
  label,
  granted,
  required,
}: {
  kind: string;
  label: string;
  granted: boolean;
  required: boolean;
}) {
  const { busy, error, post } = usePost();

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] py-3 last:border-b-0">
      <div className="text-sm">
        <p className="m-0">{label}</p>
        <p className="m-0 text-xs faint">
          {granted ? "Given" : "Not given"}
          {required ? " · needed while you use the app" : " · optional"}
        </p>
        {error ? <p className="m-0 text-xs text-[var(--pink)]">{error}</p> : null}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => post("/api/consents", { kind, granted: !granted })}
        className={granted ? "btn btn-danger px-3 py-1 text-xs" : "btn-solid px-3 py-1 text-xs"}
      >
        {granted ? (required ? "Withdraw anyway" : "Withdraw") : "Give consent"}
      </button>
    </div>
  );
}

export function DeleteAccount() {
  const { busy, error, post } = usePost();
  const [confirm, setConfirm] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await post("/api/account/delete", { confirm });
    if (ok) window.location.href = "/";
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm muted">
        This removes your profile, cancels your RSVPs and ends your sessions now. Messages you wrote
        would be shown as removed. Type DELETE to confirm.
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          value={confirm}
          onChange={(event) => setConfirm(event.target.value.toUpperCase())}
          placeholder="DELETE"
          className="field px-3 py-2 text-sm"
          aria-label="Type DELETE to confirm"
        />
        <button type="submit" disabled={busy || confirm !== "DELETE"} className="btn btn-danger">
          {busy ? "Deleting…" : "Delete my account"}
        </button>
      </div>
      <Status error={error} done="" />
    </form>
  );
}
