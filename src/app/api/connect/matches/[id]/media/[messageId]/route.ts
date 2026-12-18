import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { readConnectFile } from "@/lib/connect-media";
import { connectEnabled, requireConnectUser } from "@/lib/connect";
import { openChat } from "@/lib/connect-chat";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type Context = { params: Promise<{ id: string; messageId: string }> };

// Serve one photo or voice note from a chat I am part of. Nothing is public and
// nothing is cached.
export async function GET(_request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id, messageId } = await context.params;

    const chat = await openChat(id, user.id);
    if ("error" in chat) {
      return NextResponse.json({ error: chat.error }, { status: chat.status });
    }

    const message = await prisma.connectMessage.findFirst({
      where: { id: messageId, matchId: chat.match.id, removedAt: null, mediaPath: { not: null } },
      select: { mediaPath: true, mediaMime: true },
    });
    if (!message?.mediaPath) {
      return NextResponse.json({ error: "No such file." }, { status: 404 });
    }

    let data: Buffer;
    try {
      data = await readConnectFile(message.mediaPath);
    } catch {
      return NextResponse.json({ error: "The file is gone." }, { status: 404 });
    }

    return new NextResponse(new Blob([new Uint8Array(data)], { type: message.mediaMime ?? "application/octet-stream" }), {
      status: 200,
      headers: {
        "content-type": message.mediaMime ?? "application/octet-stream",
        "content-length": String(data.byteLength),
        "cache-control": "no-store, private",
        "x-content-type-options": "nosniff",
        "content-disposition": "inline",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
