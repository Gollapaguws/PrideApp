"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Stage = "intro" | "selfie" | "id" | "done";

const MAX_WIDTH = 1280;
const FRAME_GAP_MS = 700;

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function captureFrame(video: HTMLVideoElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      reject(new Error("The camera has no picture yet. Wait a second and try again."));
      return;
    }
    const scale = Math.min(1, MAX_WIDTH / width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Could not make the photo."));
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not make the photo."))),
      "image/jpeg",
      0.85,
    );
  });
}

/**
 * Identity and age check capture: three live selfie frames plus a photo of an
 * ID document. The camera is used directly. A file from the gallery is not
 * accepted, because an old or shared image is too easy to send.
 */
export default function AgeCheckForm({
  verifiedAt,
  waiting,
}: {
  verifiedAt: string | null;
  waiting: boolean;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [stage, setStage] = useState<Stage>("intro");
  const [consent, setConsent] = useState(false);
  const [checkId, setCheckId] = useState("");
  const [challenge, setChallenge] = useState("");
  const [selfies, setSelfies] = useState<Blob[]>([]);
  const [selfiePreviews, setSelfiePreviews] = useState<string[]>([]);
  const [idFront, setIdFront] = useState<Blob | null>(null);
  const [idFrontPreview, setIdFrontPreview] = useState("");
  const [idBack, setIdBack] = useState<Blob | null>(null);
  const [idBackPreview, setIdBackPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  // Open the camera for the stage. The front camera is for the selfie; the rear
  // camera is preferred for the ID document.
  useEffect(() => {
    if (stage !== "selfie" && stage !== "id") return;
    let cancelled = false;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setError("");

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("no camera");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: stage === "id" ? { ideal: "environment" } : { ideal: "user" },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          void video.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setError(
            "The camera did not open. Allow camera access in your browser, or ask the curator for an in-person check at an event.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [stage]);

  // Stop the camera and free preview links when the user leaves the page.
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function replaceSelfies(blobs: Blob[]) {
    const next = blobs.map((blob) => URL.createObjectURL(blob));
    setSelfiePreviews((old) => {
      old.forEach((url) => URL.revokeObjectURL(url));
      return next;
    });
    setSelfies(blobs);
  }

  async function start() {
    if (!consent) {
      setError("Tick the consent box first. Nothing is ticked for you.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/age-checks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ consent: true }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        checkId?: string;
        challenge?: string;
      };
      if (!response.ok || !data.checkId) {
        setError(data.error ?? "That did not work.");
        return;
      }
      setCheckId(data.checkId);
      setChallenge(data.challenge ?? "");
      replaceSelfies([]);
      setIdFront(null);
      setIdBack(null);
      setStage("selfie");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function takeSelfies() {
    const video = videoRef.current;
    if (!video || capturing || busy) return;
    setError("");
    setCapturing(true);
    try {
      const blobs: Blob[] = [];
      for (let i = 0; i < 3; i += 1) {
        if (i > 0) await wait(FRAME_GAP_MS);
        blobs.push(await captureFrame(video));
      }
      replaceSelfies(blobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not take the photo.");
    } finally {
      setCapturing(false);
    }
  }

  async function takeId(which: "front" | "back") {
    const video = videoRef.current;
    if (!video || capturing || busy) return;
    setError("");
    setCapturing(true);
    try {
      const blob = await captureFrame(video);
      const url = URL.createObjectURL(blob);
      if (which === "front") {
        setIdFrontPreview((old) => {
          if (old) URL.revokeObjectURL(old);
          return url;
        });
        setIdFront(blob);
      } else {
        setIdBackPreview((old) => {
          if (old) URL.revokeObjectURL(old);
          return url;
        });
        setIdBack(blob);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not take the photo.");
    } finally {
      setCapturing(false);
    }
  }

  function nextToId() {
    if (selfies.length !== 3) {
      setError("Take the three selfie frames first.");
      return;
    }
    setError("");
    setStage("id");
  }

  async function send() {
    if (selfies.length !== 3) {
      setError("Take the three selfie frames first.");
      return;
    }
    if (!idFront) {
      setError("Take a photo of the photo page of your ID.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      selfies.forEach((blob, index) => form.append("selfie", blob, `selfie-${index + 1}.jpg`));
      form.append("idFront", idFront, "id-front.jpg");
      if (idBack) form.append("idBack", idBack, "id-back.jpg");

      const response = await fetch(`/api/age-checks/${encodeURIComponent(checkId)}/files`, {
        method: "POST",
        body: form,
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "That did not work.");
        return;
      }
      stopCamera();
      selfiePreviews.forEach((url) => URL.revokeObjectURL(url));
      if (idFrontPreview) URL.revokeObjectURL(idFrontPreview);
      if (idBackPreview) URL.revokeObjectURL(idBackPreview);
      setSelfiePreviews([]);
      setIdFrontPreview("");
      setIdBackPreview("");
      setStage("done");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  if (verifiedAt) {
    return (
      <div className="panel space-y-2 p-4 text-sm">
        <p className="font-medium">Identity and age check passed on {verifiedAt}.</p>
        <p className="muted">
          You can enter rooms that need an adult ID check. Your photos were deleted after the
          decision. The app keeps only the result.
        </p>
      </div>
    );
  }

  if (waiting) {
    return (
      <div className="panel space-y-2 p-4 text-sm">
        <p className="font-medium">Your check is waiting for an admin to review it.</p>
        <p className="muted">
          An admin will compare your selfie with your ID, check the date of birth and then delete the
          photos. Refresh this page later to see the result.
        </p>
      </div>
    );
  }

  if (stage === "done") {
    return (
      <div className="panel space-y-2 p-4 text-sm">
        <p className="font-medium">Your check was sent for review.</p>
        <p className="muted">
          An admin will look at the selfie and the ID, then delete both. Refresh this page later to
          see the result.
        </p>
      </div>
    );
  }

  if (stage === "selfie" || stage === "id") {
    return (
      <div className="panel space-y-4 p-4 text-sm">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full max-w-md rounded-none border border-[var(--line)] bg-black"
          style={{ aspectRatio: "4 / 3", objectFit: "cover" }}
        />

        {stage === "selfie" ? (
          <>
            <div className="space-y-2">
              <p className="font-medium">Live selfie: {challenge}</p>
              <p className="muted text-xs">
                Look at the camera and follow the prompt. The three frames are taken about a second
                apart. The admin sees the prompt and the frames.
              </p>
            </div>

            {selfiePreviews.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {selfiePreviews.map((url, index) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={url}
                    src={url}
                    alt={`Selfie frame ${index + 1}`}
                    className="h-24 w-32 rounded-none border border-[var(--line)] object-cover"
                  />
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void takeSelfies()}
                disabled={capturing || busy}
                className="btn-solid"
              >
                {capturing ? "Taking photos…" : selfies.length === 3 ? "Take the 3 frames again" : "Take 3 selfie frames"}
              </button>
              <button
                type="button"
                onClick={nextToId}
                disabled={selfies.length !== 3 || capturing}
                className="btn disabled:opacity-50"
              >
                Next: ID photo
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <p className="font-medium">Photo of your ID document</p>
              <p className="muted text-xs">
                Hold the photo page of your ID in front of the camera. It must show your photo, your
                name and your date of birth. Use one of: a South African ID card or book, a passport
                photo page, or a driver&apos;s licence card.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {idFrontPreview ? (
                <figure className="space-y-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={idFrontPreview}
                    alt="ID front preview"
                    className="h-28 w-44 rounded-none border border-[var(--line)] object-cover"
                  />
                  <figcaption className="text-xs faint">Front (photo page)</figcaption>
                </figure>
              ) : null}
              {idBackPreview ? (
                <figure className="space-y-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={idBackPreview}
                    alt="ID back preview"
                    className="h-28 w-44 rounded-none border border-[var(--line)] object-cover"
                  />
                  <figcaption className="text-xs faint">Back (optional)</figcaption>
                </figure>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void takeId("front")}
                disabled={capturing || busy}
                className="btn"
              >
                {capturing ? "Taking photo…" : idFront ? "Retake ID front" : "Capture ID front"}
              </button>
              <button
                type="button"
                onClick={() => void takeId("back")}
                disabled={capturing || busy}
                className="btn"
              >
                {idBack ? "Retake ID back" : "Capture ID back (optional)"}
              </button>
              <button
                type="button"
                onClick={() => setStage("selfie")}
                disabled={busy}
                className="btn"
              >
                Back to selfie
              </button>
              <button
                type="button"
                onClick={() => void send()}
                disabled={!idFront || selfies.length !== 3 || busy || capturing}
                className="btn-solid disabled:opacity-50"
              >
                {busy ? "Sending…" : "Send for review"}
              </button>
            </div>
          </>
        )}

        {error ? (
          <p className="text-xs text-[var(--pink)]" role="status">
            {error}
          </p>
        ) : null}

        <p className="text-xs faint">
          Your ID number and date of birth are not stored. The photos are deleted when an admin saves
          the decision. You can close this page to cancel.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="muted">
        Rooms with an adult ID check need this check. You take three live selfie frames and a photo
        of your ID. An admin compares the ID photo with your selfie and reads your date of birth. No
        ID number is typed in or stored. The photos are deleted after the decision.
      </p>
      <ul className="muted list-disc space-y-1 pl-5 text-xs">
        <li>You need a camera on this device. The camera opens on this page.</li>
        <li>
          You need a South African ID card or book, a passport photo page, or a driver&apos;s
          licence card.
        </li>
        <li>An admin cannot review their own check. One admin reviews each check.</li>
        <li>You get 3 tries a day. No camera? Ask the curator for an in-person check at an event.</li>
        <li>A fake or borrowed ID can still pass a visual check. This lowers the risk; it does not remove it.</li>
      </ul>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1"
        />
        <span>
          I agree that PrideApp.Site may take three live selfie photos and a photo of my ID document,
          and that an admin may look at them to confirm my identity and that I am 18 or older. The
          photos are deleted after the decision. My ID number and date of birth are not stored.
        </span>
      </label>
      {error ? (
        <p className="text-xs text-[var(--pink)]" role="status">
          {error}
        </p>
      ) : null}
      <button type="button" onClick={() => void start()} disabled={busy || !consent} className="btn-solid disabled:opacity-50">
        {busy ? "Starting…" : "Start the check"}
      </button>
    </div>
  );
}
