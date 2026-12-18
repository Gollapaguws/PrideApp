"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicMessage } from "@/lib/rooms";

const TIME = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Johannesburg",
});

const POLL_MS = 4000;
const MAX_LENGTH = 1000;

export default function RoomChat({
  slug,
  initialMessages,
  initialJoined,
  initialMemberCount,
  maxMembers,
  slowModeSeconds,
  canPost,
}: {
  slug: string;
  initialMessages: PublicMessage[];
  initialJoined: boolean;
  initialMemberCount: number;
  maxMembers: number;
  slowModeSeconds: number;
  canPost: boolean;
}) {
  const [messages, setMessages] = useState<PublicMessage[]>(initialMessages);
  const [joined, setJoined] = useState(initialJoined);
  const [memberCount, setMemberCount] = useState(initialMemberCount);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reportFor, setReportFor] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("harassment");
  const [reportDetail, setReportDetail] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(false);
  const lastIdRef = useRef<string | null>(
    initialMessages.length > 0 ? initialMessages[initialMessages.length - 1].id : null,
  );

  useEffect(() => {
    // Scroll to the newest message after the first paint, not before it.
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
        const qs = lastIdRef.current ? `?after=${encodeURIComponent(lastIdRef.current)}` : "";
        const response = await fetch(`/api/rooms/${encodeURIComponent(slug)}/messages${qs}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as {
          messages?: PublicMessage[];
          joined?: boolean;
          memberCount?: number;
        };
        if (cancelled) return;
        if (typeof data.memberCount === "number") setMemberCount(data.memberCount);
        if (typeof data.joined === "boolean") setJoined(data.joined);
        const fresh = data.messages ?? [];
        if (fresh.length > 0) {
          lastIdRef.current = fresh[fresh.length - 1].id;
          setMessages((prev) => {
            const seen = new Set(prev.map((message) => message.id));
            const next = [...prev];
            for (const message of fresh) {
              if (!seen.has(message.id)) next.push(message);
            }
            return next;
          });
        }
      } catch {
        // Polling is best effort. The next tick tries again.
      }
    }

    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [slug]);

  async function toggleJoin() {
    setJoining(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/rooms/${encodeURIComponent(slug)}/join`, {
        method: joined ? "DELETE" : "POST",
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        joined?: boolean;
        memberCount?: number;
      };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setJoined(Boolean(data.joined));
      if (typeof data.memberCount === "number") setMemberCount(data.memberCount);
      setNotice(data.joined ? "You joined the room." : "You left the room. Your messages stay.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setJoining(false);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/rooms/${encodeURIComponent(slug)}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: PublicMessage;
      };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      if (data.message) {
        lastIdRef.current = data.message.id;
        setMessages((prev) => (prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!]));
      }
      setText("");
      setJoined(true);
      setMemberCount((count) => Math.max(count, 1));
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/rooms/${encodeURIComponent(slug)}/messages/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setMessages((prev) =>
        prev.map((message) => (message.id === id ? { ...message, body: "[removed]", deleted: true } : message)),
      );
    } catch {
      setError("Could not reach the server.");
    }
  }

  async function report(messageId: string) {
    setReportBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          targetType: "message",
          targetId: messageId,
          reason: reportReason,
          detail: reportDetail,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setReportFor(null);
      setReportDetail("");
      setReportReason("harassment");
      setNotice("Report sent. A moderator will look at it. The other person is not told.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setReportBusy(false);
    }
  }

  async function block(authorId: string) {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/blocks/${encodeURIComponent(authorId)}`, { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setMessages((prev) => prev.filter((message) => message.authorId !== authorId));
      setReportFor((current) => {
        const target = messages.find((message) => message.id === current);
        return target?.authorId === authorId ? null : current;
      });
      setNotice("You blocked this person. Their messages are hidden from you and yours from them. Undo this in More.");
    } catch {
      setError("Could not reach the server.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm muted">
          {memberCount} of {maxMembers} members{joined ? " · You are a member" : ""}
        </p>
        {canPost ? (
          <button type="button" onClick={toggleJoin} disabled={joining} className={joined ? "btn" : "btn-solid"}>
            {joined ? "Leave room" : "Join room"}
          </button>
        ) : null}
      </div>

      {!canPost ? (
        <p className="panel p-4 text-sm muted">This room is read-only right now.</p>
      ) : null}

      <section aria-label="Messages" className="panel max-h-[60vh] min-h-[220px] space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <p className="muted text-sm">No messages yet. Say hello.</p>
        ) : (
          messages.map((message) => (
            <article key={message.id} className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-2 text-xs">
                <span className="font-bold">{message.author}</span>
                <span className="faint">{TIME.format(new Date(message.createdAt))}</span>
                {message.deleted && message.mine ? <span className="faint">removed</span> : null}
                {message.mine && !message.deleted ? (
                  <button
                    type="button"
                    onClick={() => remove(message.id)}
                    className="underline text-[var(--cream-dim)] hover:text-[var(--pink)]"
                  >
                    Remove
                  </button>
                ) : null}
                {!message.mine && !message.deleted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setReportFor(reportFor === message.id ? null : message.id);
                        setReportDetail("");
                      }}
                      className="underline text-[var(--cream-dim)] hover:text-[var(--pink)]"
                    >
                      Report
                    </button>
                    <button
                      type="button"
                      onClick={() => block(message.authorId)}
                      className="underline text-[var(--cream-dim)] hover:text-[var(--pink)]"
                    >
                      Block
                    </button>
                  </>
                ) : null}
              </div>
              <p className={message.deleted ? "faint text-sm italic" : "whitespace-pre-wrap break-words text-[15px]"}>
                {message.body}
              </p>
              {reportFor === message.id ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void report(message.id);
                  }}
                  className="space-y-2 rounded-none border border-white/10 p-3 text-xs"
                >
                  <label className="block space-y-1">
                    <span className="font-medium">Why are you reporting this message?</span>
                    <select
                      value={reportReason}
                      onChange={(event) => setReportReason(event.target.value)}
                      className="field w-full px-2 py-1 text-xs"
                    >
                      <option value="harassment">Harassment or threats</option>
                      <option value="hate">Hate speech</option>
                      <option value="spam">Spam or selling</option>
                      <option value="safety">Safety risk or doxxing</option>
                      <option value="other">Something else</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium">More detail (optional)</span>
                    <input
                      value={reportDetail}
                      onChange={(event) => setReportDetail(event.target.value)}
                      maxLength={500}
                      placeholder="What should the moderator know?"
                      className="field w-full px-2 py-1 text-xs"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="submit" disabled={reportBusy} className="btn-solid px-2 py-1 text-xs">
                      {reportBusy ? "Sending…" : "Send report"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportFor(null)}
                      className="btn px-2 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    <span className="faint">Only a moderator sees this. The author is not told.</span>
                  </div>
                </form>
              ) : null}
            </article>
          ))
        )}
        <div ref={bottomRef} />
      </section>

      <form onSubmit={send} className="space-y-2">
        <label htmlFor="room-message" className="sr-only">
          Message
        </label>
        <textarea
          id="room-message"
          className="field min-h-[84px] w-full"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_LENGTH}
          placeholder="Write a message. Keep it kind, and keep it short."
        />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy || !text.trim()} className="btn-solid">
            Send
          </button>
          <span className="text-xs faint">
            {text.length}/{MAX_LENGTH} · {slowModeSeconds}s slow mode · Posting joins the room
          </span>
        </div>
      </form>

      {notice ? <p className="text-sm text-[var(--cyan)]">{notice}</p> : null}
      {error ? <p className="text-sm text-[var(--pink)]">{error}</p> : null}
    </div>
  );
}
