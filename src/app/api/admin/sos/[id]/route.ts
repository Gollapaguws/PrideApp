import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { parseSosPatch } from "@/lib/sos-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

const SOS_SELECT = {
  id: true,
  label: true,
  number: true,
  kind: true,
  source: true,
  verifiedAt: true,
  verifiedBy: true,
  needsRecheck: true,
  isActive: true,
} as const;

// Edit an emergency contact. Every change needs a reason and writes an audit
// row. markChecked records that an admin phoned the number today: it sets
// verifiedAt and verifiedBy and clears needsRecheck.
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);
    const parsed = parseSosPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { markChecked, ...patch } = parsed.value;

    const contact = await prisma.sosContact.findUnique({
      where: { id },
      select: SOS_SELECT,
    });
    if (!contact) {
      return NextResponse.json({ error: "No such emergency contact." }, { status: 404 });
    }

    const now = new Date();
    const data = {
      ...patch,
      ...(markChecked
        ? { verifiedAt: now, verifiedBy: admin.id, needsRecheck: false }
        : {}),
    };

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.sosContact.update({
        where: { id: contact.id },
        data,
        select: SOS_SELECT,
      });

      const before: Record<string, string | boolean | null> = {};
      for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
        before[key] = contact[key] ?? null;
      }
      if (markChecked) {
        before.verifiedAt = contact.verifiedAt ? contact.verifiedAt.toISOString() : null;
        before.needsRecheck = contact.needsRecheck;
      }

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: markChecked ? "sos.verify" : "sos.update",
          entity: "SosContact",
          entityId: contact.id,
          before,
          after: {
            ...patch,
            ...(markChecked ? { verifiedAt: now.toISOString(), needsRecheck: false } : {}),
            reason,
          },
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, contact: updated });
  } catch (error) {
    return fail(error);
  }
}
