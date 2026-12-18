"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import ReportTarget from "@/components/report-target";

type Media = { url: string; mime: string; durationMs: number | null };

type Message = {
  id: string;
  kind: "text" | "photo" | "voice";
  body: string;
  mine: boolean;
  createdAt: string;
  removed: boolean;
  media: Media | null;
  read: boolean;
};

type StreamPayload = {
  messages?: Message[];
  typing?: boolean;
  readUpTo?: string | null;
  closed?: boolean;
};

const TIME = new Intl.DateTimeFormat("en-ZA", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Johannesburg",
});

const MAX_LENGTH = 1000;
const TYPING_EVERY_MS = 3000;
const VOICE_MAX_SECONDS = 60;
const SAFETY_KEY = "pride-connect-safety-v1";

const SAFETY_TIPS = [
  "Meet in a public place first. Tell a friend where you are going.",
  "Share your plan with a friend using the tool on this page. It sends nothing by itself.",
  "Photos and voice notes can be saved or screenshotted by the other phone. Send only what you are happy to share.",
  "No one is ever asked for money, gift cards or your banking details on Pride Connect.",
  "Use SOS at the top of the page for emergency numbers. Block and report are always free.",
];

function mergeMessages(prev: Message[], next: Message[]): Message[] {
  const map = new Map(prev.map((message) => [message.id, message]));
  for (const message of next) map.set(message.id, message);
  return [...map.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

function formatSeconds(total: number): string {
  const safe = Math.max(0, Math.min(VOICE_MAX_SECONDS, total));
  return `0:${String(safe).padStart(2, "0")}`;
}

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
  const [uploading, setUploading] = useState<"photo" | "voice" | null>(null);
  const [error, setError] = useState("");
  const [closed, setClosed] = useState(false);
  const [live, setLive] = useState<"live" | "reconnecting">("live");
  const [typingPartner, setTypingPartner] = useState(false);
  const [readUpTo, setReadUpTo] = useState<string | null>(null);
  const [blurMedia, setBlurMedia] = useState(false);
  const [safety, setSafety] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [shotWarning, setShotWarning] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(false);
  const lastTypingSentRef = useRef(0);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef(0);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSafety(window.localStorage.getItem(SAFETY_KEY) !== "ok");
  }, []);

  // Photos blur while the tab is in the background, and a screenshot shortcut
  // raises a warning. Neither can actually stop a screenshot, so we say so.
  useEffect(() => {
    function warn() {
      setShotWarning(true);
      if (shotTimerRef.current) clearTimeout(shotTimerRef.current);
      shotTimerRef.current = setTimeout(() => setShotWarning(false), 8000);
    }
    function onKey(event: KeyboardEvent) {
      const printScreen = event.key === "PrintScreen";
      const macShot = event.metaKey && event.shiftKey && ["3", "4", "5"].includes(event.key);
      if (printScreen || macShot) warn();
    }
    function onVisibility() {
      setBlurMedia(document.hidden);
      if (document.hidden) warn();
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      if (shotTimerRef.current) clearTimeout(shotTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, typingPartner]);

  // The live feed: new messages, typing and read marks without a refresh.
  useEffect(() => {
    if (closed) return;
    let source: EventSource | null = null;
    try {
      source = new EventSource(`/api/connect/matches/${encodeURIComponent(matchId)}/stream`);
    } catch {
      setLive("reconnecting");
      return;
    }

    source.onopen = () => setLive("live");
    source.onmessage = (event) => {
      let data: StreamPayload;
      try {
        data = JSON.parse(event.data) as StreamPayload;
      } catch {
        return;
      }
      if (data.closed) {
        setClosed(true);
        source?.close();
        return;
      }
      if (data.messages && data.messages.length > 0) {
        setMessages((prev) => mergeMessages(prev, data.messages ?? []));
      }
      if (typeof data.typing === "boolean") setTypingPartner(data.typing);
      if (data.readUpTo !== undefined) setReadUpTo(data.readUpTo);
    };
    source.onerror = () => {
      // The browser reconnects on its own; show it rather than pretend.
      setLive("reconnecting");
    };

    return () => {
      source?.close();
    };
  }, [matchId, closed]);

  function dismissSafety() {
    window.localStorage.setItem(SAFETY_KEY, "ok");
    setSafety(false);
  }

  function noteTyping(value: string) {
    setText(value);
    if (!value.trim()) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < TYPING_EVERY_MS) return;
    lastTypingSentRef.current = now;
    void fetch(`/api/connect/matches/${encodeURIComponent(matchId)}/typing`, {
      method: "POST",
    }).catch(() => undefined);
  }

  function appendMessage(message: Message) {
    setMessages((prev) => mergeMessages(prev, [message]));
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
        appendMessage(data.message);
        setText("");
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadMedia(
    file: Blob,
    kind: "photo" | "voice",
    filename: string,
    durationMs?: number,
  ) {
    setUploading(kind);
    setError("");
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file, filename);
      if (durationMs) form.append("durationMs", String(Math.round(durationMs)));
      const response = await fetch(
        `/api/connect/matches/${encodeURIComponent(matchId)}/media`,
        { method: "POST", body: form },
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
      if (data.message) appendMessage(data.message);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setUploading(null);
    }
  }

  async function onPhotoPicked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || closed) return;
    await uploadMedia(file, "photo", file.name || "photo");
  }

  function pickAudioMime(): string {
    if (typeof MediaRecorder === "undefined") return "";
    const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    return options.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
  }

  function clearRecordTimer() {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  }

  async function startRecording() {
    if (recording || uploading || closed) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record a voice note. Send a photo or text instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickAudioMime();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recordStartRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        clearRecordTimer();
        setRecording(false);
        const durationMs = Date.now() - recordStartRef.current;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        if (durationMs < 400 || blob.size < 64) {
          setError("That voice note was too short. Hold on a little longer.");
          return;
        }
        void uploadMedia(blob, "voice", "voice-note", Math.min(durationMs, VOICE_MAX_SECONDS * 1000));
      };

      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setRecordSeconds(0);
      clearRecordTimer();
      recordTimerRef.current = setInterval(() => {
        const seconds = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(seconds);
        if (seconds >= VOICE_MAX_SECONDS) recorder.stop();
      }, 250);
    } catch {
      setError("The microphone is blocked. Allow it in your browser, then try again.");
    }
  }

  function stopRecording() {
    if (!recorderRef.current || recorderRef.current.state === "inactive") return;
    recorderRef.current.stop();
  }

  useEffect(() => {
    return () => {
      clearRecordTimer();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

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

  const lastMine = [...messages].reverse().find((message) => message.mine && !message.removed);
  const lastMineSeen = Boolean(
    lastMine && readUpTo && new Date(readUpTo).getTime() >= new Date(lastMine.createdAt).getTime(),
  );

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
          <div className="pg-chat-tools">
            <span className={`pg-live ${live === "live" ? "is-live" : ""}`}>
              {live === "live" ? "Live" : "Reconnecting…"}
            </span>
            <span className="pg-chat-tools__spacer" />
            <button
              type="button"
              onClick={() => setSafetyOpen((open) => !open)}
              className="pg-chip-btn"
              aria-expanded={safetyOpen}
            >
              Safety
            </button>
            <a href="/sos" className="pg-chip-btn">
              SOS
            </a>
          </div>

          {shotWarning ? (
            <div className="pg-shot-warning" role="status">
              <span>
                A screenshot was just taken. Screenshots and screen recording cannot be blocked, and
                photos blur only while this tab is hidden. Send only what you are happy to share.
              </span>
              <button type="button" onClick={() => setShotWarning(false)} className="pg-chip-btn">
                Dismiss
              </button>
            </div>
          ) : null}

          {safetyOpen ? (
            <div className="pg-safety-panel">
              <p className="pg-safety-panel__line">
                Screenshots are possible. Photos and voice notes can be saved on the other phone, and
                nothing you send here disappears.
              </p>
              <div className="pg-actions" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  onClick={() => void block()}
                  disabled={actionBusy}
                  className="pg-btn pg-btn--ghost"
                >
                  Block
                </button>
                <button
                  type="button"
                  onClick={() => void unmatch()}
                  disabled={actionBusy}
                  className="pg-btn pg-btn--ghost"
                >
                  Unmatch
                </button>
                <a href="/sos" className="pg-btn pg-btn--ghost">
                  Emergency help
                </a>
              </div>
              <div className="pg-safety-panel__report">
                <ReportTarget targetType="user" targetId={partnerUserId} />
              </div>
              {actionError ? (
                <p className="text-sm text-[var(--pink)]" role="alert">
                  {actionError}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="pg-chat" aria-live="polite">
            {messages.length === 0 ? (
              <p className="pg-empty" style={{ margin: "auto" }}>
                Say hello. Text, a photo or a voice note.
              </p>
            ) : (
              messages.map((message) => {
                const seen =
                  message.mine &&
                  message.id === lastMine?.id &&
                  lastMineSeen &&
                  !message.removed;
                return (
                  <div
                    key={message.id}
                    className={`pg-bubble ${message.mine ? "pg-bubble--mine" : ""} ${
                      message.media ? "pg-bubble--media" : ""
                    }`}
                  >
                    {message.media ? (
                      message.kind === "photo" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={message.media.url}
                          alt={message.mine ? "Photo you sent" : `Photo from ${partnerName}`}
                          className={`pg-bubble-photo ${blurMedia ? "is-blurred" : ""}`}
                          loading="lazy"
                          draggable={false}
                          onContextMenu={(event) => event.preventDefault()}
                        />
                      ) : (
                        <audio
                          controls
                          controlsList="nodownload"
                          preload="none"
                          src={message.media.url}
                          className="pg-bubble-audio"
                          onContextMenu={(event) => event.preventDefault()}
                        >
                          Your browser cannot play this voice note.
                        </audio>
                      )
                    ) : null}
                    {message.body ? (
                      <span className={message.removed ? "italic opacity-70" : ""}>{message.body}</span>
                    ) : null}
                    <span className="pg-bubble-time">
                      {TIME.format(new Date(message.createdAt))}
                      {message.removed ? " · removed" : ""}
                      {seen ? <span className="pg-bubble-seen">Seen</span> : null}
                    </span>
                    {!message.mine && !message.removed ? (
                      <div style={{ marginTop: 4 }}>
                        <ReportTarget targetType="connect_message" targetId={message.id} />
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
            {typingPartner ? (
              <p className="pg-typing" role="status">
                {partnerName} is typing…
              </p>
            ) : null}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={send} className="pg-composer">
            <label htmlFor="connect-chat-body" className="text-sm">
              Message {partnerName}
            </label>
            <textarea
              id="connect-chat-body"
              value={text}
              onChange={(event) => noteTyping(event.target.value)}
              maxLength={MAX_LENGTH}
              rows={3}
              className="field w-full px-3 py-2 text-sm"
              placeholder="Write a message, send a photo or record a voice note."
            />
            <div className="pg-composer__row">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => void onPhotoPicked(event)}
                className="sr-only"
                aria-label="Send a photo"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={Boolean(uploading) || recording || closed}
                className="pg-btn pg-btn--ghost"
              >
                {uploading === "photo" ? "Sending…" : "Photo"}
              </button>
              {recording ? (
                <button type="button" onClick={stopRecording} className="pg-btn pg-btn--ghost">
                  Stop &amp; send {formatSeconds(recordSeconds)}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  disabled={Boolean(uploading) || closed}
                  className="pg-btn pg-btn--ghost"
                >
                  {uploading === "voice" ? "Sending…" : "Voice"}
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !text.trim() || recording}
                className="pg-btn pg-btn--lime"
              >
                {busy ? "Sending…" : "Send"}
              </button>
            </div>
            <span className="pg-meta">
              {text.length} of {MAX_LENGTH} characters. Voice notes up to {VOICE_MAX_SECONDS} seconds.
              First 5 messages are free, then a 30-second slow mode.
            </span>
            {error ? (
              <p className="text-sm text-[var(--pink)]" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        </>
      )}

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
