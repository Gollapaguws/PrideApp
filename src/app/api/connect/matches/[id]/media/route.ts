import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { sniffImage } from "@/lib/age-check-media";
import { AuthError } from "@/lib/age-gate";
import { CONNECT_MEDIA_MIN_BYTES, saveConnectFile } from "@/lib/connect-media";
import { connectEnabled, isActiveConnectMember, requireConnectUser } from "@/lib/connect";
import {
  CHAT_LIMITS,
  chatMessageSelect,
  openChat,
  sendLimitError,
  serialiseChatMessage,
  sniffAudio,
} from "@/lib/connect-chat";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type Context = { params: Promise<{ id: string }> };

// Send a photo (JPEG, PNG or WebP, up to 5 MB) or a voice note (Ogg, WebM or
// M4A, up to 2 MB and 60 seconds). The file goes to the private Connect volume;
// it is never in public/ and has no public URL.
export async function POST(request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id } = await context.params;

    const chat = await openChat(id, user.id);
    if ("error" in chat) {
      return NextResponse.json({ error: chat.error }, { status: chat.status });
    }
    if (!(await isActiveConnectMember(chat.partnerId))) {
      return NextResponse.json({ error: "This chat is closed." }, { status: 403 });
    }

    const form = await request.formData().catch(() => null);
    const kind = form?.get("kind");
    const file = form?.get("file");
    if (kind !== "photo" && kind !== "voice") {
      return NextResponse.json({ error: "Choose a photo or a voice note." }, { status: 400 });
    }
    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ error: "Pick a file to send." }, { status: 400 });
    }

    const maxBytes = kind === "photo" ? CHAT_LIMITS.photoBytes : CHAT_LIMITS.voiceBytes;
    if (file.size < CONNECT_MEDIA_MIN_BYTES || file.size > maxBytes) {
      return NextResponse.json(
        {
          error:
            kind === "photo"
              ? "The photo must be 5 MB or smaller."
              : "The voice note must be 2 MB or smaller.",
        },
        { status: 400 },
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength < CONNECT_MEDIA_MIN_BYTES || bytes.byteLength > maxBytes) {
      return NextResponse.json({ error: "That file is the wrong size." }, { status: 400 });
    }

    const sniffed = kind === "photo" ? sniffImage(bytes) : sniffAudio(bytes);
    if (!sniffed) {
      return NextResponse.json(
        {
          error:
            kind === "photo"
              ? "Use a JPEG, PNG or WebP photo."
              : "Use a voice note recorded in the app (Ogg, WebM or M4A).",
        },
        { status: 400 },
      );
    }

    let durationMs: number | null = null;
    if (kind === "voice") {
      const raw = Number(form?.get("durationMs"));
      if (!Number.isFinite(raw) || raw < 300 || raw > CHAT_LIMITS.voiceSeconds * 1000) {
        return NextResponse.json(
          { error: `Voice notes can be up to ${CHAT_LIMITS.voiceSeconds} seconds.` },
          { status: 400 },
        );
      }
      durationMs = Math.round(raw);
    }

    const limited = await sendLimitError(chat.match.id, user.id);
    if (limited) {
      const { error, status, retryAfter } = limited;
      return NextResponse.json(
        { error },
        { status, ...(retryAfter ? { headers: { "retry-after": String(retryAfter) } } : {}) },
      );
    }

    const relativePath = `${user.id}/${chat.match.id}-${randomBytes(8).toString("hex")}.${sniffed.ext}`;
    await saveConnectFile(relativePath, bytes);

    const created = await prisma.connectMessage
      .create({
        data: {
          matchId: chat.match.id,
          senderId: user.id,
          kind,
          body: "",
          mediaPath: relativePath,
          mediaMime: sniffed.mime,
          mediaBytes: bytes.byteLength,
          durationMs,
        },
        select: chatMessageSelect,
      })
      .catch(async (error) => {
        const { deleteConnectFile } = await import("@/lib/connect-media");
        await deleteConnectFile(relativePath);
        throw error;
      });

    await prisma.connectTyping.deleteMany({ where: { matchId: chat.match.id, userId: user.id } });

    return NextResponse.json(
      { ok: true, message: serialiseChatMessage(created, user.id) },
      { status: 201 },
    );
  } catch (error) {
    return fail(error);
  }
}
