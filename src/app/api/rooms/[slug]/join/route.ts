import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import { AGE_RESTRICTED_MESSAGE, canEnterRoom, getRoomViewer } from "@/lib/rooms";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type Context = { params: Promise<{ slug: string }> };

async function ready(context: Context) {
  const viewer = await getRoomViewer();
  if (viewer.state === "anon") throw new AuthError(401, "Sign in first.");
  if (viewer.state === "attest") {
    throw new AuthError(403, "Confirm you are 18+ before you join rooms.");
  }
  const { slug } = await context.params;
  const room = await prisma.room.findUnique({
    where: { slug },
    select: { id: true, status: true, maxMembers: true, ageRestricted: true },
  });
  if (!room || room.status === "CLOSED") throw new AuthError(404, "No such room.");
  return { viewer, room };
}

// Join a room, or confirm that you are already a member.
export async function POST(_request: Request, context: Context) {
  try {
    const { viewer, room } = await ready(context);
    if (!canEnterRoom(viewer, room)) throw new AuthError(403, AGE_RESTRICTED_MESSAGE);
    const where = { roomId_userId: { userId: viewer.user.id, roomId: room.id } };

    const existing = await prisma.roomMember.findUnique({ where, select: { id: true } });
    if (!existing) {
      const memberCount = await prisma.roomMember.count({ where: { roomId: room.id } });
      if (memberCount >= room.maxMembers) {
        return NextResponse.json({ error: "This room is full." }, { status: 409 });
      }
      await prisma.roomMember.create({ data: { roomId: room.id, userId: viewer.user.id } });
    }

    const memberCount = await prisma.roomMember.count({ where: { roomId: room.id } });
    return NextResponse.json({ ok: true, joined: true, memberCount });
  } catch (error) {
    return fail(error);
  }
}

// Leave a room. Messages already posted stay in the room.
export async function DELETE(_request: Request, context: Context) {
  try {
    const { viewer, room } = await ready(context);
    await prisma.roomMember.deleteMany({
      where: { roomId: room.id, userId: viewer.user.id },
    });
    const memberCount = await prisma.roomMember.count({ where: { roomId: room.id } });
    return NextResponse.json({ ok: true, joined: false, memberCount });
  } catch (error) {
    return fail(error);
  }
}
