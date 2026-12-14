"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Contact = { id: string; name: string; number: string };

const LOCATION_KEY = "wp.sos.location";
const CONTACTS_KEY = "wp.sos.contacts";

function readDeviceContacts(): Contact[] {
  try {
    const raw = window.localStorage.getItem(CONTACTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function SosTools({
  signedIn,
  initialContacts,
}: {
  signedIn: boolean;
  initialContacts: Contact[];
}) {
  const [ready, setReady] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [location, setLocation] = useState("");
  const [savedLocation, setSavedLocation] = useState("");
  const [contacts, setContacts] = useState<Contact[]>(initialContacts);
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLocation(window.localStorage.getItem(LOCATION_KEY) ?? "");
    setSavedLocation(window.localStorage.getItem(LOCATION_KEY) ?? "");
    // Signed out: contacts live on this device. Signed in: they come from the database.
    if (!signedIn) setContacts(readDeviceContacts());
    setReady(true);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => setOfflineReady(true))
        .catch(() => setOfflineReady(false));
    }
  }, [signedIn]);

  function saveLocation(event: React.FormEvent) {
    event.preventDefault();
    const value = location.trim();
    window.localStorage.setItem(LOCATION_KEY, value);
    setSavedLocation(value);
  }

  function saveDeviceContacts(next: Contact[]) {
    setContacts(next);
    window.localStorage.setItem(CONTACTS_KEY, JSON.stringify(next));
  }

  async function addContact(event: React.FormEvent) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanNumber = number.trim();
    if (!cleanName || !cleanNumber) return;
    setError("");

    if (!signedIn) {
      saveDeviceContacts([...contacts, { id: crypto.randomUUID(), name: cleanName, number: cleanNumber }]);
      setName("");
      setNumber("");
      return;
    }

    const response = await fetch("/api/trusted-contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: cleanName, phone: cleanNumber }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "The contact was not saved.");
      return;
    }
    setContacts([...contacts, { id: data.id, name: data.name, number: data.phone ?? "" }]);
    setName("");
    setNumber("");
  }

  async function removeContact(contact: Contact) {
    setError("");
    if (!signedIn) {
      saveDeviceContacts(contacts.filter((item) => item.id !== contact.id));
      return;
    }

    const response = await fetch(`/api/trusted-contacts/${contact.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setError(data.error ?? "The contact was not removed.");
      return;
    }
    setContacts(contacts.filter((item) => item.id !== contact.id));
  }

  const message = [
    "Emergency. I need help.",
    savedLocation ? `I am at: ${savedLocation}.` : "I do not know my exact address.",
    ...contacts.map((c) => `${c.name}: ${c.number}`),
  ].join(" ");

  async function copyMessage() {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="where" className="space-y-3">
        <h2 id="where" className="text-lg font-semibold">
          Where you are
        </h2>
        <p className="max-w-2xl text-sm text-black/60">
          Type the place you are in. The app does not read your GPS and keeps this on your device
          only. Read it to the operator.
        </p>
        <form onSubmit={saveLocation} className="flex flex-wrap gap-2">
          <label htmlFor="location" className="sr-only">
            Where you are
          </label>
          <input
            id="location"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="For example: corner of Long Street and Kloof Street"
            className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white">
            Save on this device
          </button>
        </form>
        {savedLocation ? (
          <p className="text-sm">
            Saved: <strong>{savedLocation}</strong>
          </p>
        ) : null}
      </section>

      <section aria-labelledby="contacts" className="space-y-3">
        <h2 id="contacts" className="text-lg font-semibold">
          Trusted contacts
        </h2>
        <p className="max-w-2xl text-sm text-black/60">
          {signedIn
            ? "Saved to your account, so they follow you to another device. Only you can see them."
            : "Stored on this device only. Sign in to save them to an account and keep them on a new phone."}
        </p>

        <form onSubmit={addContact} className="flex flex-wrap gap-2">
          <label htmlFor="contact-name" className="sr-only">
            Contact name
          </label>
          <input
            id="contact-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name"
            className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-2 text-sm"
          />
          <label htmlFor="contact-number" className="sr-only">
            Contact number
          </label>
          <input
            id="contact-number"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            placeholder="Number"
            inputMode="tel"
            className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white">
            Add
          </button>
        </form>

        {error ? <p className="text-sm text-red-700">{error}</p> : null}

        {contacts.length > 0 ? (
          <ul className="space-y-2">
            {contacts.map((contact) => (
              <li
                key={contact.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-black/10 bg-white p-3"
              >
                <div>
                  <p className="text-sm font-medium">{contact.name}</p>
                  <p className="text-xs text-black/50">{contact.number}</p>
                </div>
                <div className="flex gap-2">
                  <a
                    href={`tel:${contact.number.replace(/[^+\d]/g, "")}`}
                    className="rounded-lg border border-black/20 px-3 py-1 text-sm"
                  >
                    Call
                  </a>
                  <button
                    type="button"
                    onClick={() => removeContact(contact)}
                    className="rounded-lg border border-black/10 px-3 py-1 text-sm text-black/60"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : ready ? (
          <p className="text-sm text-black/50">
            No contacts yet.{" "}
            {signedIn ? null : (
              <Link href="/signin" className="underline">
                Sign in
              </Link>
            )}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="say" className="space-y-3">
        <h2 id="say" className="text-lg font-semibold">
          What to say
        </h2>
        <p className="rounded-lg border border-black/10 bg-white p-3 text-sm">{message}</p>
        <button
          type="button"
          onClick={copyMessage}
          className="rounded-lg border border-black/20 bg-white px-4 py-2 text-sm font-medium"
        >
          {copied ? "Copied" : "Copy this text"}
        </button>
      </section>

      <p className="text-xs text-black/50">
        {offlineReady
          ? "This page is stored on your device and opens without data."
          : "The page could not be stored for offline use. Keep the numbers written down as well."}
      </p>
    </div>
  );
}
