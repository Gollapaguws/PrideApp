"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SignInForm({
  initialToken,
  signedIn,
}: {
  initialToken: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(initialToken);
  const [demoToken, setDemoToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestLink(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    const response = await fetch("/api/auth/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await response.json();
    setBusy(false);

    if (!response.ok) {
      setError(data.error ?? "That did not work.");
      return;
    }
    setMessage(data.message);
    if (data.demoToken) {
      setDemoToken(data.demoToken);
      setToken(data.demoToken);
    }
  }

  async function useToken(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const response = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await response.json();
    setBusy(false);

    if (!response.ok) {
      setError(data.error ?? "That link is not valid.");
      return;
    }
    router.push("/sos");
    router.refresh();
  }

  async function signOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={requestLink} className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Send link
          </button>
        </div>
        {message ? <p className="text-sm text-black/60">{message}</p> : null}
      </form>

      {demoToken ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          Demo build: no email was sent. Press Use this link to sign in now.
        </p>
      ) : null}

      <form onSubmit={useToken} className="space-y-2">
        <label htmlFor="token" className="text-sm font-medium">
          Link or code
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Paste the code from the link"
            className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy || token.length === 0}
            className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Use this link
          </button>
        </div>
      </form>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {signedIn ? (
        <button type="button" onClick={signOut} className="text-sm underline">
          Sign out
        </button>
      ) : null}
    </div>
  );
}
