import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { parseNewRoom } from "@/lib/room-admin";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Make a new room. A new room is never a sample room: sample rooms come from the seed only.
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);

    const parsed = parseNewRoom(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const fields = parsed.value;

    const existing = await prisma.room.findUnique({
      where: { slug: fields.slug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: "That slug is already used by another room." }, { status: 409 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const room = await tx.room.create({
        data: { ...fields, isSample: false },
        select: {
          id: true,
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

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "room.create",
          entity: "Room",
          entityId: room.id,
          after: { ...room, reason },
        },
      });

      return room;
    });

    return NextResponse.json({ ok: true, room: created }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
