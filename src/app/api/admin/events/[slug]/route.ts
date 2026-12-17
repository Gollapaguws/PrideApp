import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import {
  checkEventFields,
  eventAuditSnapshot,
  parseEventPatch,
  type EventTicketModeValue,
} from "@/lib/event-admin";
import { prisma } from "@/lib/prisma";
import { sendEventDecisionMail } from "@/lib/submission-mail";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

const EVENT_SELECT = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  organiserName: true,
  organiserUrl: true,
  ticketUrl: true,
  startsAt: true,
  endsAt: true,
  timezone: true,
  venue: true,
  venueArea: true,
  category: true,
  tags: true,
  accessibilityNotes: true,
  priceNote: true,
  ticketMode: true,
  status: true,
  isSample: true,
  organiserUserId: true,
} as const;

// Edit an event. The slug stays fixed after create. Every change needs a
// reason and writes an audit row with the fields before and after.
export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const { slug } = await context.params;

    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);
    const parsed = parseEventPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    const event = await prisma.event.findUnique({
      where: { slug },
      select: EVENT_SELECT,
    });
    if (!event) {
      return NextResponse.json({ error: "No such event." }, { status: 404 });
    }

    // Some rules need the old value when only one side of the pair changes.
    const cross = checkEventFields({
      startsAt: patch.startsAt ?? event.startsAt,
      endsAt: "endsAt" in patch ? (patch.endsAt ?? null) : event.endsAt,
      ticketMode: patch.ticketMode ?? (event.ticketMode as EventTicketModeValue),
      ticketUrl: "ticketUrl" in patch ? (patch.ticketUrl ?? null) : event.ticketUrl,
    });
    if (cross) {
      return NextResponse.json({ error: cross }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.event.update({
        where: { id: event.id },
        data: patch,
        select: { slug: true, title: true, status: true },
      });

      const after = {
        ...event,
        ...patch,
        id: event.id,
        timezone: event.timezone,
        isSample: event.isSample,
      };

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "event.update",
          entity: "Event",
          entityId: event.id,
          before: eventAuditSnapshot(event),
          after: { ...eventAuditSnapshot(after), reason },
        },
      });

      return next;
    });

    if (event.status !== updated.status) {
      await sendEventDecisionMail(event.id, updated.status, event.status);
    }

    return NextResponse.json({ ok: true, event: updated });
  } catch (error) {
    return fail(error);
  }
}
