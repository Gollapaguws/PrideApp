import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { eventAuditSnapshot, parseNewEvent } from "@/lib/event-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Make a new event. A new event is never a sample event: sample events come
// from the seed only. A draft stays hidden from the calendar until published.
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);

    const parsed = parseNewEvent(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const fields = parsed.value;

    const existing = await prisma.event.findUnique({
      where: { slug: fields.slug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "That slug is already used by another event." },
        { status: 409 },
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: { ...fields, isSample: false },
        select: { id: true, slug: true, title: true, status: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "event.create",
          entity: "Event",
          entityId: event.id,
          after: { ...eventAuditSnapshot(fields), reason },
        },
      });

      return event;
    });

    return NextResponse.json({ ok: true, event: created }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
