"use client";

import { useState, type FormEvent } from "react";

export default function SubmitListingForm({
  categories,
}: {
  categories: { slug: string; name: string }[];
}) {
  const [name, setName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [claim, setClaim] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [evidenceText, setEvidenceText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setDone("");
    try {
      const response = await fetch("/api/listings/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          categorySlug,
          description,
          address,
          phone,
          website,
          claim,
          evidenceUrl: claim ? evidenceUrl : "",
          evidenceText: claim ? evidenceText : "",
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work. Try again.");
        return;
      }
      setDone(data.message ?? "Thanks. A person will review this listing.");
      setName("");
      setCategorySlug("");
      setDescription("");
      setAddress("");
      setPhone("");
      setWebsite("");
      setClaim("");
      setEvidenceUrl("");
      setEvidenceText("");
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
          <span className="font-medium">Name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            minLength={2}
            maxLength={100}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Category</span>
          <select
            value={categorySlug}
            onChange={(event) => setCategorySlug(event.target.value)}
            required
            className="field w-full px-3 py-2"
          >
            <option value="">Pick a category…</option>
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Address or area (optional)</span>
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            maxLength={200}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm sm:col-span-2">
          <span className="font-medium">Description (optional)</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={600}
            rows={3}
            className="field w-full px-3 py-2"
          />
          <span className="text-xs faint">{description.length} of 600 characters.</span>
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Phone (optional)</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={40}
            className="field w-full px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span className="font-medium">Website (optional)</span>
          <input
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            type="url"
            placeholder="https://"
            maxLength={300}
            className="field w-full px-3 py-2"
          />
        </label>
      </div>

      <fieldset className="panel space-y-3 p-4">
        <legend className="px-1 text-sm font-medium">Trust label claim (optional)</legend>
        <label className="space-y-1 text-sm block">
          <span className="font-medium">Do you claim a label for this listing?</span>
          <select
            value={claim}
            onChange={(event) => setClaim(event.target.value)}
            className="field w-full px-3 py-2"
          >
            <option value="">No label claim</option>
            <option value="OWNERSHIP">LGBTQ+-owned</option>
            <option value="CONDUCT">LGBTQ+-friendly</option>
          </select>
        </label>
        <p className="text-xs faint">
          A claim goes to an admin with your proof. A label is only given after a person checks it.
        </p>
        {claim ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Proof link (optional)</span>
              <input
                value={evidenceUrl}
                onChange={(event) => setEvidenceUrl(event.target.value)}
                type="url"
                placeholder="https://"
                maxLength={500}
                className="field w-full px-3 py-2"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Proof note (optional)</span>
              <input
                value={evidenceText}
                onChange={(event) => setEvidenceText(event.target.value)}
                maxLength={500}
                className="field w-full px-3 py-2"
              />
            </label>
            <p className="text-xs faint sm:col-span-2">
              Send a proof link or a proof note so an admin can check the claim.
            </p>
          </div>
        ) : null}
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
