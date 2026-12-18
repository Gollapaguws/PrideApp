import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { CONNECT_LIMITS, connectEnabled, isActiveConnectMember, requireConnectUser } from "@/lib/connect";
import {
  chatMessageSelect,
  markChatRead,
  openChat,
  sendLimitError,
  serialiseChatMessage,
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

// Read the chat. Both people must be in the match and not blocked either way.
// Opening it marks the other person's messages as read.
export async function GET(_request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id } = await context.params;

    const chat = await openChat(id, user.id);
    if ("error" in chat) {
      return NextResponse.json({ error: chat.error }, { status: chat.status });
    }

    const rows = await prisma.connectMessage.findMany({
      where: { matchId: chat.match.id },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: chatMessageSelect,
    });

    await markChatRead(chat.match.id, chat.partnerId);

    return NextResponse.json({
      ok: true,
      messages: rows.map((row) => serialiseChatMessage(row, user.id)),
    });
  } catch (error) {
    return fail(error);
  }
}

// Send a text message (1 to 1000 characters). Photos and voice notes go to the
// media route and share the same slow mode and daily caps.
//
// Limits: the first 5 messages in a new match have no slow mode; after that
// there is a 30-second slow mode between your own messages. Across all chats a
// sender may send 20 a minute and 200 a day. Slow mode never applies to SOS,
// block or report: those are not messages.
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

    const payload = (await request.json().catch(() => null)) as { body?: unknown } | null;
    const body = typeof payload?.body === "string" ? payload.body.trim() : "";
    if (body.length < 1 || body.length > CONNECT_LIMITS.messageMax) {
      return NextResponse.json(
        { error: `Write a message of 1 to ${CONNECT_LIMITS.messageMax} characters.` },
        { status: 400 },
      );
    }

    const limited = await sendLimitError(chat.match.id, user.id);
    if (limited) {
      const { error, status, retryAfter } = limited;
      return NextResponse.json(
        { error },
        { status, ...(retryAfter ? { headers: { "retry-after": String(retryAfter) } } : {}) },
      );
    }

    const created = await prisma.connectMessage.create({
      data: { matchId: chat.match.id, senderId: user.id, kind: "text", body },
      select: chatMessageSelect,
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
