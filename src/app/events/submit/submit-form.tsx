"use client";

import { useState, type FormEvent } from "react";
import { EVENT_CATEGORIES, EVENT_TAGS } from "@/lib/event-admin";

export default function SubmitEventForm({ defaultOrganiser }: { defaultOrganiser: string }) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [organiserName, setOrganiserName] = useState(defaultOrganiser);
  const [organiserUrl, setOrganiserUrl] = useState("");
  const [ticketMode, setTicketMode] = useState("FREE");
  const [ticketUrl, setTicketUrl] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [venue, setVenue] = useState("");
  const [venueArea, setVenueArea] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [accessibilityNotes, setAccessibilityNotes] = useState("");
  const [priceNote, setPriceNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  function toggleTag(tag: string) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setDone("");
    try {
      const response = await fetch("/api/events/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          summary,
          description,
          organiserName,
          organiserUrl,
          ticketMode,
          ticketUrl: ticketMode === "EXTERNAL" ? ticketUrl : "",
          startsAt,
          endsAt,
          venue,
          venueArea,
          category,
          tags,
          accessibilityNotes,
          priceNote,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work. Try again.");
        return;
      }
      setDone(data.message ?? "Thanks. An admin will review this event.");
      setTitle("");
      setSummary("");
      setDescription("");
      setOrganiserUrl("");
      setTicketUrl("");
      setStartsAt("");
      setEndsAt("");
      setVenue("");
      setVenueArea("");
      setCategory("");
      setTags([]);
      setAccessibilityNotes("");
      setPriceNote("");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            minLength={2}
            maxLength={140}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">One-line summary (optional)</span>
          <input
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            maxLength={280}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">Description (optional)</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={4000}
            rows={4}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Organiser name</span>
          <input
            value={organiserName}
            onChange={(event) => setOrganiserName(event.target.value)}
            maxLength={120}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Organiser link (optional)</span>
          <input
            value={organiserUrl}
            onChange={(event) => setOrganiserUrl(event.target.value)}
            type="url"
            placeholder="https://"
            maxLength={300}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Starts (South African time)</span>
          <input
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
            type="datetime-local"
            required
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Ends (optional, South African time)</span>
          <input
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
            type="datetime-local"
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Venue (optional)</span>
          <input
            value={venue}
            onChange={(event) => setVenue(event.target.value)}
            maxLength={160}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Area or suburb (optional)</span>
          <input
            value={venueArea}
            onChange={(event) => setVenueArea(event.target.value)}
            maxLength={80}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Category (optional)</span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="field w-full px-3 py-2"
          >
            <option value="">No category</option>
            {EVENT_CATEGORIES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Tickets</span>
          <select
            value={ticketMode}
            onChange={(event) => setTicketMode(event.target.value)}
            className="field w-full px-3 py-2"
          >
            <option value="FREE">Free</option>
            <option value="EXTERNAL">Tickets at the organiser (link)</option>
          </select>
        </label>

        {ticketMode === "EXTERNAL" ? (
          <label className="space-y-1 text-sm sm:col-span-2">
            <span className="font-medium">Ticket link</span>
            <input
              value={ticketUrl}
              onChange={(event) => setTicketUrl(event.target.value)}
              type="url"
              placeholder="https://"
              required
              maxLength={300}
              className="field w-full px-3 py-2"
            />
          </label>
        ) : null}

        <label className="space-y-1 text-sm">
          <span className="font-medium">Price note (optional)</span>
          <input
            value={priceNote}
            onChange={(event) => setPriceNote(event.target.value)}
            maxLength={120}
            placeholder="e.g. Free entry, R50 at the door"
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Accessibility notes (optional)</span>
          <input
            value={accessibilityNotes}
            onChange={(event) => setAccessibilityNotes(event.target.value)}
            maxLength={300}
            className="field w-full px-3 py-2"
          />
        </label>
      </div>

      <fieldset className="panel space-y-2 p-4">
        <legend className="px-1 text-sm font-medium">Tags (optional)</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {EVENT_TAGS.map(([value, label]) => (
            <label key={value} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={tags.includes(value)}
                onChange={() => toggleTag(value)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn-solid disabled:opacity-50">
          {busy ? "Sending…" : "Send for review"}
        </button>
        {error ? (
          <p role="alert" className="text-sm text-[var(--pink)]">
            {error}
          </p>
        ) : null}
      </div>

      {done ? (
        <p className="panel p-4 text-sm" role="status">
          {done}
        </p>
      ) : null}
    </form>
  );
}
