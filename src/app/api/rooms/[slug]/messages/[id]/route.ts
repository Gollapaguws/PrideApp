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

// Soft delete. The author may remove their own message. An admin may remove any
// message, and that action writes an audit row.
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ slug: string; id: string }> },
) {
  try {
    const viewer = await getRoomViewer();
    if (viewer.state === "anon") throw new AuthError(401, "Sign in first.");
    if (viewer.state === "attest") {
      throw new AuthError(403, "Confirm you are 18+ before you use rooms.");
    }

    const { slug, id } = await context.params;
    const message = await prisma.message.findFirst({
      where: { id, room: { slug } },
      select: {
        id: true,
        roomId: true,
        userId: true,
        deletedAt: true,
        room: { select: { ageRestricted: true } },
      },
    });
    if (!message) {
      return NextResponse.json({ error: "No such message." }, { status: 404 });
    }

    const isAdmin = viewer.user.role === "ADMIN";
    // A member needs a passed age check for a restricted room. An admin keeps the
    // moderator route into the room for reports, as with the report queue.
    if (!canEnterRoom(viewer, message.room) && !isAdmin) {
      return NextResponse.json({ error: AGE_RESTRICTED_MESSAGE }, { status: 403 });
    }
    if (message.userId !== viewer.user.id && !isAdmin) {
      return NextResponse.json({ error: "You can remove only your own messages." }, { status: 403 });
    }
    if (message.deletedAt) return NextResponse.json({ ok: true });

    await prisma.$transaction(async (tx) => {
      await tx.message.update({
        where: { id: message.id },
        data: { deletedAt: new Date(), deletedById: viewer.user.id },
      });
      if (message.userId !== viewer.user.id) {
        await tx.auditLog.create({
          data: {
            actorId: viewer.user.id,
            action: "message.delete",
            entity: "Message",
            entityId: message.id,
            after: { roomId: message.roomId, authorId: message.userId },
          },
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
