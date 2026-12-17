import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const STATES = ["REVIEWING", "RESOLVED", "DISMISSED"] as const;
type NextState = (typeof STATES)[number];

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Move a report through the queue. A note is required to close one.
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | { state?: unknown; resolution?: unknown }
      | null;
    const state = body?.state as NextState;
    if (!STATES.includes(state)) {
      return NextResponse.json({ error: "Unknown report state." }, { status: 400 });
    }
    const note = typeof body?.resolution === "string" ? body.resolution.trim() : "";
    const closing = state === "RESOLVED" || state === "DISMISSED";
    if (closing && note.length < 5) {
      return NextResponse.json(
        { error: "Give a note of at least 5 characters to close a report." },
        { status: 400 },
      );
    }

    const report = await prisma.report.findUnique({
      where: { id },
      select: { id: true, state: true, targetType: true, targetId: true },
    });
    if (!report) {
      return NextResponse.json({ error: "No such report." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.report.update({
        where: { id },
        data: {
          state,
          handledBy: admin.id,
          handledAt: closing ? new Date() : null,
          resolution: note || null,
        },
        select: { id: true, state: true, resolution: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "report.state",
          entity: "Report",
          entityId: report.id,
          before: { state: report.state },
          after: { state, resolution: note, targetType: report.targetType, targetId: report.targetId },
        },
      });

      await tx.moderationLog.create({
        data: {
          actorId: admin.id,
          action: "report.state",
          targetType:
            report.targetType === "message"
              ? "Message"
              : report.targetType === "listing"
                ? "Listing"
                : report.targetType === "event"
                  ? "Event"
                  : "User",
          targetId: report.targetId,
          reason: note || null,
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, report: updated });
  } catch (error) {
    return fail(error);
  }
}
