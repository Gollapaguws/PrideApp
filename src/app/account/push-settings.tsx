"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type BrowserPushSubscription = {
  endpoint: string;
  toJSON: () => unknown;
  unsubscribe: () => Promise<boolean>;
};

type BrowserPushManager = {
  getSubscription: () => Promise<BrowserPushSubscription | null>;
  subscribe: (options: {
    userVisibleOnly: boolean;
    applicationServerKey: Uint8Array;
  }) => Promise<BrowserPushSubscription>;
};

type BrowserRegistration = ServiceWorkerRegistration & {
  pushManager?: BrowserPushManager;
};

type PushState = "checking" | "unsupported" | "off" | "on" | "denied";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export default function PushSettings({
  publicKey,
  consentGranted,
  deviceCount,
}: {
  publicKey: string;
  consentGranted: boolean;
  deviceCount: number;
}) {
  const router = useRouter();
  const [state, setState] = useState<PushState>("checking");
  const [consentOn, setConsentOn] = useState(consentGranted);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function check() {
      if (!publicKey) {
        if (!cancelled) setState("unsupported");
        return;
      }
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (!cancelled) setState("unsupported");
        return;
      }
      try {
        const registration = (await navigator.serviceWorker.register(
          "/sw.js",
        )) as BrowserRegistration;
        if (!registration.pushManager) {
          if (!cancelled) setState("unsupported");
          return;
        }
        const existing = await registration.pushManager.getSubscription();
        if (cancelled) return;
        if (existing) setState("on");
        else if (Notification.permission === "denied") setState("denied");
        else setState("off");
      } catch {
        if (!cancelled) setState("unsupported");
      }
    }

    void check();
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  async function turnOn() {
    setBusy(true);
    setMessage("");
    try {
      if (!publicKey) {
        setMessage("Push is not set up on this server yet.");
        return;
      }
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        setState("unsupported");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        setMessage(
          "The browser did not allow notifications. You can change this in the browser settings.",
        );
        return;
      }

      // Record the consent first. The server only stores a device after the
      // push consent exists.
      const consentResponse = await fetch("/api/consents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "push", granted: true }),
      });
      if (!consentResponse.ok) {
        const data = (await consentResponse.json().catch(() => ({}))) as { error?: string };
        setMessage(data.error ?? "Could not save the consent.");
        return;
      }
      setConsentOn(true);

      const registration = (await navigator.serviceWorker.register(
        "/sw.js",
      )) as BrowserRegistration;
      if (!registration.pushManager) {
        setState("unsupported");
        return;
      }
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setMessage(data.error ?? "Could not turn on push notifications.");
        router.refresh();
        return;
      }

      setState("on");
      setMessage("Push notifications are on for this browser.");
      router.refresh();
    } catch {
      setMessage("Could not turn on push notifications in this browser.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function withdrawConsent() {
    setBusy(true);
    setMessage("");
    try {
      await fetch("/api/consents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "push", granted: false }),
      });
      setConsentOn(false);
      setMessage("Push consent is off.");
      router.refresh();
    } catch {
      setMessage("Could not turn off push consent.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setMessage("");
    try {
      if ("serviceWorker" in navigator) {
        const registration = (await navigator.serviceWorker.ready) as BrowserRegistration;
        const subscription = registration.pushManager
          ? await registration.pushManager.getSubscription()
          : null;
        if (subscription) {
          await fetch("/api/push/unsubscribe", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          }).catch(() => null);
          await subscription.unsubscribe().catch(() => false);
        }
      }

      await fetch("/api/consents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "push", granted: false }),
      });

      setConsentOn(false);
      setState("off");
      setMessage("Push notifications are off.");
      router.refresh();
    } catch {
      setMessage("Could not turn off push notifications.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel space-y-3 p-4">
      <p className="text-sm muted">
        Push sends a reminder for events you marked as going, in the 24 hours before they start.
        Admins who turn push on get a note when a new report needs review. Push needs your
        permission. You can turn it off here at any time.
      </p>

      {state === "checking" ? <p className="text-sm muted">Checking this browser…</p> : null}

      {state === "unsupported" ? (
        <p className="text-sm muted">
          {publicKey
            ? "This browser does not support push notifications. On an iPhone, add the app to your Home Screen first (iOS 16.4 or newer), then turn push on here."
            : "Push notifications are not set up on this server yet."}
        </p>
      ) : null}

      {state === "denied" ? (
        <p className="text-sm muted">
          This browser has blocked notifications for this site. Allow notifications in the browser
          settings, then try again.
        </p>
      ) : null}

      {state === "off" && consentOn ? (
        <p className="text-xs muted">
          Push consent is on, but this browser is not subscribed yet.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {state === "off" ? (
          <button type="button" onClick={turnOn} disabled={busy} className="btn-solid disabled:opacity-50">
            {busy ? "Working…" : "Turn on push notifications"}
          </button>
        ) : null}
        {state === "on" ? (
          <button type="button" onClick={turnOff} disabled={busy} className="btn disabled:opacity-50">
            {busy ? "Working…" : "Turn off push notifications"}
          </button>
        ) : null}
        {consentOn && state !== "on" && state !== "checking" ? (
          <button
            type="button"
            onClick={withdrawConsent}
            disabled={busy}
            className="btn disabled:opacity-50"
          >
            {busy ? "Working…" : "Turn off push consent"}
          </button>
        ) : null}
        <span className="text-xs faint">
          {deviceCount === 1
            ? "Push is on for 1 device on this account."
            : `Push is on for ${deviceCount} devices on this account.`}
        </span>
      </div>

      {message ? (
        <p role="status" className="text-xs">
          {message}
        </p>
      ) : null}
    </div>
  );
}
