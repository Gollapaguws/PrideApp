import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { parseRoomPatch } from "@/lib/room-admin";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Edit a room. Setting status to CLOSED archives it: it leaves the public list
// and the room page returns 404, but the rows stay for moderators.
export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const { slug } = await context.params;

    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);
    const parsed = parseRoomPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    const room = await prisma.room.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        description: true,
        topic: true,
        status: true,
        maxMembers: true,
        slowModeSeconds: true,
        sortOrder: true,
        ageRestricted: true,
      },
    });
    if (!room) {
      return NextResponse.json({ error: "No such room." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.room.update({
        where: { id: room.id },
        data: patch,
        select: {
          slug: true,
          name: true,
          description: true,
          topic: true,
          status: true,
          maxMembers: true,
          slowModeSeconds: true,
          sortOrder: true,
          ageRestricted: true,
        },
      });

      const before: Record<string, string | number | boolean | null> = {};
      for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
        before[key] = room[key];
      }

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: patch.status === "CLOSED" && room.status !== "CLOSED" ? "room.archive" : "room.update",
          entity: "Room",
          entityId: room.id,
          before,
          after: { ...patch, reason },
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, room: updated });
  } catch (error) {
    return fail(error);
  }
}
