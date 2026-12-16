import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import {
  EVENT_LIMITS,
  eventAuditSnapshot,
  parseNewEvent,
  type EventFields,
} from "@/lib/event-admin";
import { parseImportText } from "@/lib/event-import";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type RowError = { row: number; error: string };

const EXISTING_SELECT = {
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
} as const;

// Bulk import of events from a CSV or JSON file. Each row gets the same checks
// as the create form. A bad row is skipped with its row number and line, and
// the good rows still import. A sample event is never overwritten.
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = (await request.json().catch(() => null)) as {
      format?: unknown;
      data?: unknown;
      reason?: unknown;
    } | null;
    const reason = requireReason(body?.reason);

    const format =
      body?.format === "json" ? "json" : body?.format === "csv" ? "csv" : null;
    if (!format) {
      return NextResponse.json({ error: "Choose CSV or JSON." }, { status: 400 });
    }
    const data = typeof body?.data === "string" ? body.data : "";
    if (!data.trim()) {
      return NextResponse.json(
        { error: "Paste the rows or choose a file first." },
        { status: 400 },
      );
    }

    const parsed = parseImportText(format, data);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    if (parsed.items.length > EVENT_LIMITS.importRowsMax) {
      return NextResponse.json(
        {
          error: `Import ${EVENT_LIMITS.importRowsMax} rows at a time or fewer. Split the file and try again.`,
        },
        { status: 400 },
      );
    }

    const errors: RowError[] = [];
    const valid: { row: number; value: EventFields }[] = [];

    for (const item of parsed.items) {
      if ("error" in item) {
        errors.push({ row: item.row, error: item.error });
        continue;
      }
      const check = parseNewEvent(item.data);
      if (!check.ok) {
        errors.push({ row: item.row, error: check.error });
        continue;
      }
      valid.push({ row: item.row, value: check.value });
    }

    const slugs = [...new Set(valid.map((item) => item.value.slug))];
    const existing =
      slugs.length > 0
        ? await prisma.event.findMany({
            where: { slug: { in: slugs } },
            select: EXISTING_SELECT,
          })
        : [];
    const existingBySlug = new Map(existing.map((event) => [event.slug, event]));

    const seen = new Set<string>();
    const toCreate: EventFields[] = [];
    const toUpdate: { event: (typeof existing)[number]; value: EventFields }[] = [];

    for (const item of valid) {
      const { row, value } = item;
      if (seen.has(value.slug)) {
        errors.push({
          row,
          error: `The slug "${value.slug}" appears more than once in this file. Keep one row per slug.`,
        });
        continue;
      }
      seen.add(value.slug);

      const found = existingBySlug.get(value.slug);
      if (found?.isSample) {
        errors.push({
          row,
          error: `The slug "${value.slug}" belongs to a sample event. Use another slug.`,
        });
        continue;
      }
      if (found) toUpdate.push({ event: found, value });
      else toCreate.push(value);
    }

    if (toCreate.length + toUpdate.length === 0) {
      return NextResponse.json(
        { error: "No rows could be imported. Fix the errors and try again.", errors },
        { status: 400 },
      );
    }

    errors.sort((a, b) => a.row - b.row);

    await prisma.$transaction(async (tx) => {
      for (const value of toCreate) {
        const event = await tx.event.create({
          data: { ...value, isSample: false },
          select: { id: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: admin.id,
            action: "event.create",
            entity: "Event",
            entityId: event.id,
            after: { ...eventAuditSnapshot(value), via: "import", reason },
          },
        });
      }

      for (const { event, value } of toUpdate) {
        const next = await tx.event.update({
          where: { id: event.id },
          data: value,
          select: { id: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: admin.id,
            action: "event.update",
            entity: "Event",
            entityId: next.id,
            before: eventAuditSnapshot(event),
            after: { ...eventAuditSnapshot(value), via: "import", reason },
          },
        });
      }
    });

    const skipped = errors.length;
    return NextResponse.json({
      ok: true,
      message: `Imported: ${toCreate.length} new, ${toUpdate.length} updated, ${skipped} skipped.`,
      created: toCreate.length,
      updated: toUpdate.length,
      skipped,
      errors,
    });
  } catch (error) {
    return fail(error);
  }
}
