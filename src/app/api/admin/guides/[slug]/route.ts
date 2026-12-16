import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { guideAuditSnapshot, parseGuidePatch } from "@/lib/content-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

const GUIDE_SELECT = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  body: true,
  sourceName: true,
  sourceUrl: true,
  status: true,
  sortOrder: true,
  isSample: true,
} as const;

// Edit a guide. The slug stays fixed after create. Every change needs a reason
// and writes an audit row with the fields before and after.
export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const { slug } = await context.params;

    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);
    const parsed = parseGuidePatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    const guide = await prisma.guide.findUnique({
      where: { slug },
      select: GUIDE_SELECT,
    });
    if (!guide) {
      return NextResponse.json({ error: "No such guide." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.guide.update({
        where: { id: guide.id },
        data: patch,
        select: { slug: true, title: true, status: true },
      });

      const after = { ...guide, ...patch };

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "guide.update",
          entity: "Guide",
          entityId: guide.id,
          before: guideAuditSnapshot(guide),
          after: { ...guideAuditSnapshot(after), reason },
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, guide: updated });
  } catch (error) {
    return fail(error);
  }
}
