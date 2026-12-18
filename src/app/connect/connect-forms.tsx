"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CONSENT_TEXT } from "@/lib/consent";

function Status({ error, done }: { error: string; done: string }) {
  if (!error && !done) return null;
  return (
    <p
      className={`text-sm ${error ? "text-[var(--pink)]" : "text-[var(--cyan)]"}`}
      role="status"
    >
      {error || done}
    </p>
  );
}

/**
 * The explicit dating consent step. Not pre-ticked. Posts the same `dating`
 * consent row that More shows and can withdraw.
 */
export function ConnectConsent() {
  const router = useRouter();
  const [tick, setTick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!tick || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/consents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "dating", granted: true }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="pg-card pg-card--plain space-y-4" style={{ padding: 20 }}>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={tick}
          onChange={(event) => setTick(event.target.checked)}
          className="mt-1"
        />
        <span>{CONSENT_TEXT.dating}</span>
      </label>
      <Status error={error} done="" />
      <button type="submit" disabled={busy || !tick} className="pg-btn pg-btn--magenta">
        {busy ? "Saving…" : "Give dating consent"}
      </button>
    </form>
  );
}

export type ConnectProfileValues = {
  displayName: string;
  bio: string;
  area: string;
  tags: string[];
  relationshipStyle: string;
  prompt1: string;
  prompt2: string;
  isVisible: boolean;
};

export function ConnectProfileEditor({
  profile,
  photos,
  areas,
  tagsList,
  styles,
  promptLabels,
  hiddenByAdmin,
}: {
  profile: ConnectProfileValues | null;
  photos: { id: string }[];
  areas: readonly string[];
  tagsList: readonly string[];
  styles: readonly string[];
  promptLabels: readonly string[];
  hiddenByAdmin: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<ConnectProfileValues>(
    profile ?? {
      displayName: "",
      bio: "",
      area: areas[0] ?? "Elsewhere",
      tags: [],
      relationshipStyle: "",
      prompt1: "",
      prompt2: "",
      isVisible: false,
    },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoDone, setPhotoDone] = useState("");

  function set<K extends keyof ConnectProfileValues>(key: K, value: ConnectProfileValues[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleTag(tag: string) {
    setForm((prev) => {
      if (prev.tags.includes(tag)) {
        return { ...prev, tags: prev.tags.filter((item) => item !== tag) };
      }
      if (prev.tags.length >= 6) return prev;
      return { ...prev, tags: [...prev.tags, tag] };
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setDone("");
    try {
      const response = await fetch("/api/connect/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setDone("Saved.");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function addPhoto(file: File | null) {
    if (!file) return;
    setPhotoBusy(true);
    setPhotoError("");
    setPhotoDone("");
    try {
      const body = new FormData();
      body.append("photo", file);
      const response = await fetch("/api/connect/photos", { method: "POST", body });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setPhotoError(data.error ?? "That did not work.");
        return;
      }
      setPhotoDone("Photo added.");
      router.refresh();
    } catch {
      setPhotoError("Could not reach the server.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto(id: string) {
    setPhotoBusy(true);
    setPhotoError("");
    setPhotoDone("");
    try {
      const response = await fetch(`/api/connect/photos/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setPhotoError(data.error ?? "That did not work.");
        return;
      }
      setPhotoDone("Photo removed.");
      router.refresh();
    } catch {
      setPhotoError("Could not reach the server.");
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <div className="pg-stack" style={{ gap: 22 }}>
      <section className="pg-card pg-card--plain" style={{ padding: 22 }}>
        <h2 className="pg-section-title" style={{ fontSize: "1.1rem", marginBottom: 12 }}>
          Photos
        </h2>
        <p className="pg-meta" style={{ marginBottom: 12 }}>
          One to three photos. They are private: only verified adults on Pride Connect can see them.
          JPEG, PNG or WebP, up to 5 MB each.
        </p>
        {photos.length > 0 ? (
          <div className="flex flex-wrap gap-3" style={{ marginBottom: 14 }}>
            {photos.map((photo) => (
              <div key={photo.id} className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/connect/photos/${encodeURIComponent(photo.id)}`}
                  alt="Your Pride Connect photo"
                  className="pg-photo-thumb"
                />
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => void removePhoto(photo.id)}
                  className="pg-btn pg-btn--ghost"
                  style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="pg-meta" style={{ marginBottom: 14 }}>
            No photos yet. Add one before you turn on visibility.
          </p>
        )}
        {photos.length < 3 ? (
          <label className="flex flex-wrap items-center gap-3 text-sm">
            <span>Add a photo</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={photoBusy}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                void addPhoto(file);
                event.target.value = "";
              }}
              className="field px-2 py-1 text-xs"
            />
          </label>
        ) : (
          <p className="pg-meta">You have 3 photos, the maximum. Remove one to add another.</p>
        )}
        <div className="mt-2">
          <Status error={photoError} done={photoDone} />
        </div>
      </section>

      <form onSubmit={save} className="pg-card pg-card--plain space-y-4" style={{ padding: 22 }}>
        <h2 className="pg-section-title" style={{ fontSize: "1.1rem", marginBottom: 4 }}>
          Profile
        </h2>
        {hiddenByAdmin ? (
          <p className="pg-notice" style={{ margin: 0 }}>
            A moderator hid this profile. It stays hidden from Discover until a moderator restores
            it.
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Display name</span>
            <input
              value={form.displayName}
              onChange={(event) => set("displayName", event.target.value)}
              required
              minLength={2}
              maxLength={30}
              className="field w-full px-3 py-2"
            />
            <span className="text-xs faint">2 to 30 characters. Not your full name.</span>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Area</span>
            <select
              value={form.area}
              onChange={(event) => set("area", event.target.value)}
              className="field w-full px-3 py-2"
            >
              {areas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
            <span className="text-xs faint">
              One area only. No GPS, no distance and no map pin.
            </span>
          </label>
          <label className="space-y-1 text-sm sm:col-span-2">
            <span className="font-medium">Short bio</span>
            <textarea
              value={form.bio}
              onChange={(event) => set("bio", event.target.value)}
              maxLength={280}
              rows={3}
              className="field w-full px-3 py-2"
            />
            <span className="text-xs faint">{form.bio.length} of 280 characters.</span>
          </label>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Tags (up to 6, from the list)</legend>
          <div className="flex flex-wrap gap-2">
            {tagsList.map((tag) => {
              const on = form.tags.includes(tag);
              const full = !on && form.tags.length >= 6;
              return (
                <label
                  key={tag}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${
                    on
                      ? "border-[var(--pg-magenta)] bg-[var(--pg-magenta)] text-white"
                      : "border-white/15 text-[var(--pg-dark-muted)]"
                  } ${full ? "opacity-40" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={full}
                    onChange={() => toggleTag(tag)}
                    className="sr-only"
                  />
                  {tag}
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="block space-y-1 text-sm">
          <span className="font-medium">Relationship style (optional)</span>
          <select
            value={form.relationshipStyle}
            onChange={(event) => set("relationshipStyle", event.target.value)}
            className="field w-full px-3 py-2 sm:w-auto"
          >
            <option value="">No answer</option>
            {styles.map((style) => (
              <option key={style} value={style}>
                {style}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium">{promptLabels[0]}</span>
            <input
              value={form.prompt1}
              onChange={(event) => set("prompt1", event.target.value)}
              maxLength={140}
              className="field w-full px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">{promptLabels[1]}</span>
            <input
              value={form.prompt2}
              onChange={(event) => set("prompt2", event.target.value)}
              maxLength={140}
              className="field w-full px-3 py-2"
            />
          </label>
        </div>

        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.isVisible}
            disabled={hiddenByAdmin}
            onChange={(event) => set("isVisible", event.target.checked)}
            className="mt-1"
          />
          <span>
            Show my profile in Pride Connect Discover. I can turn this off at any time. Turning it
            off hides me at once.
          </span>
        </label>

        <Status error={error} done={done} />
        <button type="submit" disabled={busy} className="pg-btn pg-btn--magenta">
          {busy ? "Saving…" : "Save profile"}
        </button>
      </form>
    </div>
  );
}

export function ConnectInterestButton({
  profileId,
  initialSent,
}: {
  profileId: string;
  initialSent: boolean;
}) {
  const [sent, setSent] = useState(initialSent);
  const [matchId, setMatchId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function tap() {
    if (sent || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/connect/interest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ profileId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        matched?: boolean;
        matchId?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setSent(true);
      if (data.matched && data.matchId) setMatchId(data.matchId);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  if (matchId) {
    return (
      <div className="pg-stack" style={{ gap: 10 }}>
        <p className="pg-chip pg-chip--on" style={{ alignSelf: "flex-start" }}>
          You matched
        </p>
        <Link href={`/connect/matches/${encodeURIComponent(matchId)}`} className="pg-btn pg-btn--magenta">
          Open the chat
        </Link>
      </div>
    );
  }

  return (
    <div className="pg-stack" style={{ gap: 8 }}>
      <button
        type="button"
        onClick={() => void tap()}
        disabled={sent || busy}
        className="pg-btn pg-btn--magenta"
        style={sent ? { opacity: 0.7 } : undefined}
      >
        {busy ? "Sending…" : sent ? "Interested sent" : "Interested"}
      </button>
      <p className="pg-meta" style={{ margin: 0 }}>
        {sent
          ? "They only see this if they tap Interested too. If not, they never know."
          : "No message is sent. If they tap Interested too, a chat opens for both of you."}
      </p>
      <Status error={error} done="" />
    </div>
  );
}

export function ConnectBlockButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function block() {
    if (busy) return;
    if (!window.confirm("Block this person? They cannot find you or message you, and they are not told.")) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/blocks/${encodeURIComponent(userId)}`, { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      router.push("/connect/discover");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pg-stack" style={{ gap: 6 }}>
      <button
        type="button"
        onClick={() => void block()}
        disabled={busy}
        className="pg-btn pg-btn--ghost"
      >
        {busy ? "Blocking…" : "Block"}
      </button>
      <Status error={error} done="" />
    </div>
  );
}
