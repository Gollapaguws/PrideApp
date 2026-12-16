import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import { getBlockedIds, isMuted, muteLabel } from "@/lib/moderation";
import {
  AGE_RESTRICTED_MESSAGE,
  MAX_MESSAGE_LENGTH,
  MAX_MESSAGES_PER_HOUR,
  PAGE_SIZE,
  canEnterRoom,
  getRoomViewer,
  messageSelect,
  toPublicMessage,
} from "@/lib/rooms";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type Context = { params: Promise<{ slug: string }> };

// Read messages. Signed-in and 18+ attested only. The cursor `after` is a
// message id: the server returns newer rows only.
export async function GET(request: Request, context: Context) {
  try {
    const viewer = await getRoomViewer();
    if (viewer.state !== "ok") {
      return NextResponse.json({ error: "Sign in and confirm you are 18+ to enter rooms." }, { status: 401 });
    }

    const { slug } = await context.params;
    const room = await prisma.room.findUnique({
      where: { slug },
      select: { id: true, status: true, maxMembers: true, ageRestricted: true },
    });
    if (!room || room.status === "CLOSED") {
      return NextResponse.json({ error: "No such room." }, { status: 404 });
    }
    if (!canEnterRoom(viewer, room)) {
      return NextResponse.json({ error: AGE_RESTRICTED_MESSAGE }, { status: 403 });
    }

    const after = new URL(request.url).searchParams.get("after");
    const blockedIds = await getBlockedIds(viewer.user.id);
    let cursor: { createdAt: Date } | null = null;
    if (after) {
      cursor = await prisma.message.findFirst({
        where: { id: after, roomId: room.id },
        select: { createdAt: true },
      });
    }

    const [rows, memberCount, membership] = await Promise.all([
      prisma.message.findMany({
        where: {
          roomId: room.id,
          ...(blockedIds.length > 0 ? { userId: { notIn: blockedIds } } : {}),
          ...(cursor ? { createdAt: { gt: cursor.createdAt } } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: cursor ? 100 : PAGE_SIZE,
        select: messageSelect,
      }),
      prisma.roomMember.count({ where: { roomId: room.id } }),
      prisma.roomMember.findUnique({
        where: { roomId_userId: { userId: viewer.user.id, roomId: room.id } },
        select: { id: true },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      messages: rows.reverse().map((row) => toPublicMessage(row, viewer.user.id)),
      memberCount,
      joined: Boolean(membership),
    });
  } catch (error) {
    return fail(error);
  }
}

// Post a message. Posting joins the room if there is space. Slow mode and an
// hourly cap apply to every member, admins included.
export async function POST(request: Request, context: Context) {
  try {
    const viewer = await getRoomViewer();
    if (viewer.state === "anon") throw new AuthError(401, "Sign in first.");
    if (viewer.state === "attest") {
      throw new AuthError(403, "Confirm you are 18+ before you post in rooms.");
    }
    if (isMuted(viewer.user.mutedUntil)) {
      return NextResponse.json(
        { error: `You are muted until ${muteLabel(viewer.user.mutedUntil)}. You can read the room but not post.` },
        { status: 403 },
      );
    }

    const { slug } = await context.params;
    const room = await prisma.room.findUnique({
      where: { slug },
      select: { id: true, status: true, maxMembers: true, slowModeSeconds: true, ageRestricted: true },
    });
    if (!room || room.status === "CLOSED") {
      return NextResponse.json({ error: "No such room." }, { status: 404 });
    }
    if (!canEnterRoom(viewer, room)) {
      return NextResponse.json({ error: AGE_RESTRICTED_MESSAGE }, { status: 403 });
    }
    if (room.status !== "OPEN") {
      return NextResponse.json({ error: "This room is read-only right now." }, { status: 403 });
    }

    const payload = (await request.json().catch(() => null)) as { body?: unknown } | null;
    const body = typeof payload?.body === "string" ? payload.body.trim() : "";
    if (body.length < 1 || body.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `Write a message of 1 to ${MAX_MESSAGE_LENGTH} characters.` },
        { status: 400 },
      );
    }

    const membership = await prisma.roomMember.findUnique({
      where: { roomId_userId: { userId: viewer.user.id, roomId: room.id } },
      select: { id: true },
    });
    if (!membership) {
      const memberCount = await prisma.roomMember.count({ where: { roomId: room.id } });
      if (memberCount >= room.maxMembers) {
        return NextResponse.json({ error: "This room is full." }, { status: 409 });
      }
      await prisma.roomMember.create({ data: { roomId: room.id, userId: viewer.user.id } });
    }

    const now = Date.now();
    const hourAgo = new Date(now - 60 * 60 * 1000);
    const [last, recentCount] = await Promise.all([
      prisma.message.findFirst({
        where: { roomId: room.id, userId: viewer.user.id },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
      prisma.message.count({
        where: { roomId: room.id, userId: viewer.user.id, createdAt: { gte: hourAgo } },
      }),
    ]);

    if (last) {
      const waitMs = last.createdAt.getTime() + room.slowModeSeconds * 1000 - now;
      if (waitMs > 0) {
        const wait = Math.ceil(waitMs / 1000);
        return NextResponse.json(
          { error: `Slow mode: wait ${wait} more ${wait === 1 ? "second" : "seconds"}.` },
          { status: 429, headers: { "retry-after": String(wait) } },
        );
      }
    }
    if (recentCount >= MAX_MESSAGES_PER_HOUR) {
      return NextResponse.json(
        { error: `You reached the limit of ${MAX_MESSAGES_PER_HOUR} messages an hour in this room.` },
        { status: 429 },
      );
    }

    const created = await prisma.message.create({
      data: { roomId: room.id, userId: viewer.user.id, body },
      select: messageSelect,
    });

    return NextResponse.json({ ok: true, message: toPublicMessage(created, viewer.user.id) }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
