import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { MUTE_HOURS } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Action = "mute" | "unmute" | "suspend" | "reinstate";
const ACTIONS: Action[] = ["mute", "unmute", "suspend", "reinstate"];

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Mute stops posting in rooms for a set time. Suspend ends all sessions at once.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | { action?: unknown; hours?: unknown; reason?: unknown }
      | null;
    const action = body?.action as Action;
    if (!ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Unknown moderation action." }, { status: 400 });
    }
    const reason = requireReason(body?.reason);

    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, status: true, mutedUntil: true, deletedAt: true },
    });
    if (!user || user.deletedAt) {
      return NextResponse.json({ error: "No such user." }, { status: 404 });
    }
    if (user.id === admin.id) {
      return NextResponse.json({ error: "Ask another admin to act on your own account." }, { status: 403 });
    }

    let data: { mutedUntil: Date | null } | { status: string };
    let mutedUntil: Date | null = null;

    if (action === "mute") {
      const hours = Number(body?.hours);
      if (!(MUTE_HOURS as readonly number[]).includes(hours)) {
        return NextResponse.json(
          { error: `Choose a mute of ${MUTE_HOURS.join(", ")} hours.` },
          { status: 400 },
        );
      }
      mutedUntil = new Date(Date.now() + hours * 60 * 60 * 1000);
      data = { mutedUntil };
    } else if (action === "unmute") {
      data = { mutedUntil: null };
    } else if (action === "suspend") {
      data = { status: "suspended" };
    } else {
      data = { status: "active" };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id },
        data,
        select: { id: true, status: true, mutedUntil: true },
      });

      // A suspended person loses every open session and push device at once.
      if (action === "suspend") {
        await tx.session.deleteMany({ where: { userId: id } });
        await tx.pushSubscription.deleteMany({ where: { userId: id } });
      }

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: `user.${action}`,
          entity: "User",
          entityId: user.id,
          before: { status: user.status, mutedUntil: user.mutedUntil },
          after: { status: next.status, mutedUntil: next.mutedUntil, reason },
        },
      });

      await tx.moderationLog.create({
        data: {
          actorId: admin.id,
          action: `user.${action}`,
          targetType: "User",
          targetId: user.id,
          reason,
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch (error) {
    return fail(error);
  }
}
