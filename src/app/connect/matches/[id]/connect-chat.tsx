"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import ReportTarget from "@/components/report-target";

type Message = {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
  removed: boolean;
};

const TIME = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Johannesburg",
});

const MAX_LENGTH = 1000;
const POLL_MS = 4000;
const SAFETY_KEY = "pride-connect-safety-v1";

const SAFETY_TIPS = [
  "Meet in a public place first. Tell a friend where you are going.",
  "Share your plan with a friend using the tool on this page. It sends nothing by itself.",
  "Photos can be copied. Do not send photos you would not want shared.",
  "No one is ever asked for money, gift cards or your banking details on Pride Connect.",
  "Use SOS at the top of the page for emergency numbers. Block and report are always free.",
];

export default function ConnectChat({
  matchId,
  partnerName,
  partnerUserId,
  initialMessages,
}: {
  matchId: string;
  partnerName: string;
  partnerUserId: string;
  initialMessages: Message[];
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [closed, setClosed] = useState(false);
  const [safety, setSafety] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(false);
  const lastIdRef = useRef<string | null>(
    initialMessages.length > 0 ? initialMessages[initialMessages.length - 1].id : null,
  );

  useEffect(() => {
    setSafety(window.localStorage.getItem(SAFETY_KEY) !== "ok");
  }, []);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      if (document.hidden) return;
      try {
        const response = await fetch(
          `/api/connect/matches/${encodeURIComponent(matchId)}/messages`,
          { cache: "no-store" },
        );
        if (cancelled) return;
        if (response.status === 403 || response.status === 404) {
          setClosed(true);
          return;
        }
        if (!response.ok) return;
        const data = (await response.json()) as { messages?: Message[] };
        const fresh = data.messages ?? [];
        if (fresh.length > 0) lastIdRef.current = fresh[fresh.length - 1].id;
        setMessages(fresh);
      } catch {
        // Polling is best effort. The next tick tries again.
      }
    }

    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [matchId]);

  function dismissSafety() {
    window.localStorage.setItem(SAFETY_KEY, "ok");
    setSafety(false);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body || busy || closed) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/connect/matches/${encodeURIComponent(matchId)}/messages`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body }),
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: Message;
      };
      if (!response.ok) {
        if (response.status === 403) setClosed(true);
        setError(data.error ?? "That did not work.");
        return;
      }
      if (data.message) {
        lastIdRef.current = data.message.id;
        setMessages((prev) => [...prev, data.message as Message]);
        setText("");
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function unmatch() {
    if (actionBusy) return;
    if (!window.confirm("Unmatch? This closes the chat for both people.")) return;
    setActionBusy(true);
    setActionError("");
    try {
      const response = await fetch(`/api/connect/matches/${encodeURIComponent(matchId)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setActionError(data.error ?? "That did not work.");
        return;
      }
      router.push("/connect/matches");
      router.refresh();
    } catch {
      setActionError("Could not reach the server.");
    } finally {
      setActionBusy(false);
    }
  }

  async function block() {
    if (actionBusy) return;
    if (!window.confirm(`Block ${partnerName}? They cannot find you or message you, and they are not told.`)) {
      return;
    }
    setActionBusy(true);
    setActionError("");
    try {
      const response = await fetch(`/api/blocks/${encodeURIComponent(partnerUserId)}`, {
        method: "POST",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setActionError(data.error ?? "That did not work.");
        return;
      }
      router.push("/connect/discover");
      router.refresh();
    } catch {
      setActionError("Could not reach the server.");
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="pg-stack" style={{ gap: 16 }}>
      {safety ? (
        <section className="pg-card pg-card--plain" style={{ padding: 18 }}>
          <h2 className="pg-section-title" style={{ fontSize: "1.05rem", marginBottom: 8 }}>
            Before you meet
          </h2>
          <ul
            style={{
              listStyle: "disc",
              paddingLeft: 20,
              color: "var(--pg-dark-muted)",
              fontSize: "0.9rem",
              display: "grid",
              gap: 4,
            }}
          >
            {SAFETY_TIPS.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={dismissSafety}
            className="pg-btn pg-btn--ghost"
            style={{ marginTop: 12 }}
          >
            I understand
          </button>
        </section>
      ) : null}

      {closed ? (
        <p className="pg-notice">This chat is closed. You can no longer send or read messages here.</p>
      ) : (
        <>
          <div className="pg-chat" aria-live="polite">
            {messages.length === 0 ? (
              <p className="pg-empty" style={{ margin: "auto" }}>
                Say hello. Messages are text only.
              </p>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`pg-bubble ${message.mine ? "pg-bubble--mine" : ""}`}
                >
                  <span className={message.removed ? "italic opacity-70" : ""}>
                    {message.body}
                  </span>
                  <span className="pg-bubble-time">
                    {TIME.format(new Date(message.createdAt))}
                    {message.removed ? " · removed" : ""}
                  </span>
                  {!message.mine && !message.removed ? (
                    <div style={{ marginTop: 4 }}>
                      <ReportTarget targetType="connect_message" targetId={message.id} />
                    </div>
                  ) : null}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={send} className="pg-stack" style={{ gap: 8 }}>
            <label htmlFor="connect-chat-body" className="text-sm">
              Message {partnerName}
            </label>
            <textarea
              id="connect-chat-body"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MAX_LENGTH}
              rows={3}
              className="field w-full px-3 py-2 text-sm"
              placeholder="Write a message. Text only."
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={busy || !text.trim()} className="pg-btn pg-btn--magenta">
                {busy ? "Sending…" : "Send"}
              </button>
              <span className="pg-meta">
                {text.length} of {MAX_LENGTH} characters. First 5 messages are free, then a 30-second slow
                mode.
              </span>
            </div>
            {error ? (
              <p className="text-sm text-[var(--pink)]" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        </>
      )}

      <div className="pg-actions" style={{ marginTop: 0 }}>
        <button
          type="button"
          onClick={() => void unmatch()}
          disabled={actionBusy}
          className="pg-btn pg-btn--ghost"
        >
          Unmatch
        </button>
        <button
          type="button"
          onClick={() => void block()}
          disabled={actionBusy}
          className="pg-btn pg-btn--ghost"
        >
          Block
        </button>
      </div>
      {actionError ? (
        <p className="text-sm text-[var(--pink)]" role="alert">
          {actionError}
        </p>
      ) : null}

      <details className="pg-card pg-card--plain" style={{ padding: "16px 20px" }}>
        <summary className="cursor-pointer text-sm font-medium">Share my plan with a friend</summary>
        <SharePlan />
      </details>
    </div>
  );
}

function SharePlan() {
  const [who, setWho] = useState("");
  const [when, setWhen] = useState("");
  const [where, setWhere] = useState("");
  const [plan, setPlan] = useState("");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  async function makePlan() {
    setDone("");
    setError("");
    const lines = [
      "Pride Connect safety plan",
      who.trim() ? `Meeting: ${who.trim()}` : "",
      when.trim() ? `When: ${when.trim()}` : "",
      where.trim() ? `Where: ${where.trim()}` : "",
      plan.trim() ? `Plan and check-in: ${plan.trim()}` : "",
      "This plan has no live location.",
    ].filter(Boolean);
    if (lines.length === 2) {
      setError("Fill in at least one line first.");
      return;
    }
    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setDone("Plan copied. Send it to a friend yourself. The app sends nothing.");
    } catch {
      setError("Could not copy. Select the text in the boxes and copy it yourself.");
    }
  }

  return (
    <div className="pg-stack" style={{ gap: 10, marginTop: 12 }}>
      <p className="pg-meta" style={{ margin: 0 }}>
        Build a short text plan and copy it to a friend. No live location leaves the app.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Who I am meeting</span>
          <input value={who} onChange={(e) => setWho(e.target.value)} className="field w-full px-3 py-2" />
        </label>
        <label className="space-y-1 text-sm">
          <span>When</span>
          <input value={when} onChange={(e) => setWhen(e.target.value)} className="field w-full px-3 py-2" />
        </label>
        <label className="space-y-1 text-sm">
          <span>Where (public place)</span>
          <input value={where} onChange={(e) => setWhere(e.target.value)} className="field w-full px-3 py-2" />
        </label>
        <label className="space-y-1 text-sm">
          <span>My plan and check-in time</span>
          <input value={plan} onChange={(e) => setPlan(e.target.value)} className="field w-full px-3 py-2" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void makePlan()} className="pg-btn pg-btn--ghost">
          Copy my plan
        </button>
        {done ? <span className="pg-meta">{done}</span> : null}
        {error ? <span className="text-xs text-[var(--pink)]">{error}</span> : null}
      </div>
    </div>
  );
}
