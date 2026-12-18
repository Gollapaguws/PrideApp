import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import {
  CONNECT_CLOSED_MESSAGE,
  CONNECT_LIMITS,
  connectEnabled,
  isActiveConnectMember,
  requireConnectUser,
} from "@/lib/connect";
import { getBlockedIds } from "@/lib/moderation";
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

function partnerOf(match: { userAId: string; userBId: string }, me: string) {
  return match.userAId === me ? match.userBId : match.userAId;
}

async function findMyMatch(id: string, userId: string) {
  const match = await prisma.connectMatch.findUnique({
    where: { id },
    select: { id: true, userAId: true, userBId: true, closedAt: true },
  });
  if (!match) return null;
  if (match.userAId !== userId && match.userBId !== userId) return null;
  return match;
}

// Read the chat. Both people must be in the match and not blocked either way.
export async function GET(_request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id } = await context.params;

    const match = await findMyMatch(id, user.id);
    if (!match) return NextResponse.json({ error: "No such chat." }, { status: 404 });
    if (match.closedAt) return NextResponse.json({ error: CONNECT_CLOSED_MESSAGE }, { status: 403 });

    const blockedIds = await getBlockedIds(user.id);
    if (blockedIds.includes(partnerOf(match, user.id))) {
      return NextResponse.json({ error: "No such chat." }, { status: 404 });
    }

    const rows = await prisma.connectMessage.findMany({
      where: { matchId: match.id },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { id: true, senderId: true, body: true, createdAt: true, removedAt: true },
    });

    return NextResponse.json({
      ok: true,
      messages: rows.map((row) => ({
        id: row.id,
        body: row.removedAt ? "[removed]" : row.body,
        mine: row.senderId === user.id,
        createdAt: row.createdAt.toISOString(),
        removed: Boolean(row.removedAt),
      })),
    });
  } catch (error) {
    return fail(error);
  }
}

// Send a text message (1 to 1000 characters, text only).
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

    const match = await findMyMatch(id, user.id);
    if (!match) return NextResponse.json({ error: "No such chat." }, { status: 404 });
    if (match.closedAt) return NextResponse.json({ error: CONNECT_CLOSED_MESSAGE }, { status: 403 });

    const partnerId = partnerOf(match, user.id);
    const blockedIds = await getBlockedIds(user.id);
    if (blockedIds.includes(partnerId) || !(await isActiveConnectMember(partnerId))) {
      return NextResponse.json({ error: CONNECT_CLOSED_MESSAGE }, { status: 403 });
    }

    const payload = (await request.json().catch(() => null)) as { body?: unknown } | null;
    const body = typeof payload?.body === "string" ? payload.body.trim() : "";
    if (body.length < 1 || body.length > CONNECT_LIMITS.messageMax) {
      return NextResponse.json(
        { error: `Write a message of 1 to ${CONNECT_LIMITS.messageMax} characters.` },
        { status: 400 },
      );
    }

    const now = Date.now();
    const minuteAgo = new Date(now - 60 * 1000);
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);

    const [sentInMatch, lastInMatch, lastMinute, lastDay] = await Promise.all([
      prisma.connectMessage.count({ where: { matchId: match.id, senderId: user.id } }),
      prisma.connectMessage.findFirst({
        where: { matchId: match.id, senderId: user.id },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
      prisma.connectMessage.count({ where: { senderId: user.id, createdAt: { gte: minuteAgo } } }),
      prisma.connectMessage.count({ where: { senderId: user.id, createdAt: { gte: dayAgo } } }),
    ]);

    if (sentInMatch >= CONNECT_LIMITS.freeMessagesPerMatch && lastInMatch) {
      const waitMs = lastInMatch.createdAt.getTime() + CONNECT_LIMITS.slowModeSeconds * 1000 - now;
      if (waitMs > 0) {
        const wait = Math.ceil(waitMs / 1000);
        return NextResponse.json(
          { error: `Slow mode: wait ${wait} more ${wait === 1 ? "second" : "seconds"}.` },
          { status: 429, headers: { "retry-after": String(wait) } },
        );
      }
    }

    if (lastMinute >= CONNECT_LIMITS.messagesPerMinute) {
      return NextResponse.json(
        { error: `You reached the limit of ${CONNECT_LIMITS.messagesPerMinute} messages a minute.` },
        { status: 429 },
      );
    }
    if (lastDay >= CONNECT_LIMITS.messagesPerDay) {
      return NextResponse.json(
        { error: `You reached the limit of ${CONNECT_LIMITS.messagesPerDay} messages a day.` },
        { status: 429 },
      );
    }

    const created = await prisma.connectMessage.create({
      data: { matchId: match.id, senderId: user.id, body },
      select: { id: true, body: true, createdAt: true },
    });

    return NextResponse.json(
      {
        ok: true,
        message: {
          id: created.id,
          body: created.body,
          mine: true,
          createdAt: created.createdAt.toISOString(),
          removed: false,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return fail(error);
  }
}
