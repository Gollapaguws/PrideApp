"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CONSENT_TEXT, REQUIRED_CONSENTS, type ConsentKind } from "@/lib/consent";

const OPTIONAL: ConsentKind[] = ["email", "push"];

export default function WelcomeForm({ privacyHref = null }: { privacyHref?: string | null }) {
  const router = useRouter();
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [suburb, setSuburb] = useState("");
  const [is18, setIs18] = useState(false);
  const [consents, setConsents] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function toggle(kind: string) {
    setConsents((prev) => ({ ...prev, [kind]: !prev[kind] }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (!is18) {
      setError("This app is for adults. You must confirm you are 18 or older.");
      return;
    }
    const missing = REQUIRED_CONSENTS.filter((kind) => !consents[kind]);
    if (missing.length) {
      setError("Please tick each required consent. None are pre-ticked.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/profile/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          handle,
          displayName: displayName || handle,
          pronouns,
          suburb,
          is18,
          consents,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      router.push("/account");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">Handle</span>
          <input
            value={handle}
            onChange={(event) => setHandle(event.target.value.toLowerCase())}
            required
            minLength={3}
            maxLength={20}
            pattern="[a-z0-9_]+"
            placeholder="e.g. trailwalker"
            className="field w-full px-3 py-2"
          />
          <span className="text-xs faint">Letters, numbers and underscore. No real name needed.</span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Display name</span>
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={40}
            placeholder="What should rooms show?"
            className="field w-full px-3 py-2"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Pronouns (optional)</span>
          <input
            value={pronouns}
            onChange={(event) => setPronouns(event.target.value)}
            maxLength={20}
            placeholder="they/them"
            className="field w-full px-3 py-2"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Suburb (optional)</span>
          <input
            value={suburb}
            onChange={(event) => setSuburb(event.target.value)}
            maxLength={60}
            placeholder="Sea Point"
            className="field w-full px-3 py-2"
          />
          <span className="text-xs faint">Suburb only. Never a street address.</span>
        </label>
      </div>

      <fieldset className="panel space-y-3 p-4">
        <legend className="px-1 text-sm font-medium">Age</legend>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={is18}
            onChange={(event) => setIs18(event.target.checked)}
            className="mt-1"
          />
          <span>I am 18 or older. This app is for adults only.</span>
        </label>
      </fieldset>

      <fieldset className="panel space-y-3 p-4">
        <legend className="px-1 text-sm font-medium">Consent</legend>
        {[...REQUIRED_CONSENTS, ...OPTIONAL].map((kind) => (
          <label key={kind} className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={Boolean(consents[kind])}
              onChange={() => toggle(kind)}
              className="mt-1"
            />
            <span>
              {CONSENT_TEXT[kind]}
              {kind === "privacy" && privacyHref ? (
                <>
                  {" "}
                  <Link href={privacyHref} className="underline" target="_blank">
                    Read the privacy policy
                  </Link>
                </>
              ) : null}
              {REQUIRED_CONSENTS.includes(kind) ? (
                <span className="text-[var(--pink)]"> Required.</span>
              ) : (
                <span className="faint"> Optional.</span>
              )}
            </span>
          </label>
        ))}
        <p className="text-xs faint">
          You can withdraw any consent later in More. Withdrawal is recorded as a new entry, so the
          history stays true.
        </p>
      </fieldset>

      {error ? <p className="text-sm text-[var(--pink)]">{error}</p> : null}

      <button type="submit" disabled={busy} className="btn-solid">
        {busy ? "Saving…" : "Create my profile"}
      </button>
    </form>
  );
}
