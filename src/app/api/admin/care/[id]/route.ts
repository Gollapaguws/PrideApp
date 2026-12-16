import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import {
  careAuditSnapshot,
  checkCareContact,
  parseCarePatch,
} from "@/lib/content-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

const CARE_SELECT = {
  id: true,
  name: true,
  kind: true,
  description: true,
  phone: true,
  url: true,
  address: true,
  sourceName: true,
  sourceUrl: true,
  lastVerifiedAt: true,
  status: true,
  sortOrder: true,
  isSample: true,
} as const;

// Edit a care resource. Every change needs a reason and writes an audit row.
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);
    const parsed = parseCarePatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    const resource = await prisma.careResource.findUnique({
      where: { id },
      select: CARE_SELECT,
    });
    if (!resource) {
      return NextResponse.json({ error: "No such care resource." }, { status: 404 });
    }

    // At least one way to reach the service must remain after the edit.
    const contactError = checkCareContact({
      phone: "phone" in patch ? (patch.phone ?? null) : resource.phone,
      url: "url" in patch ? (patch.url ?? null) : resource.url,
      address: "address" in patch ? (patch.address ?? null) : resource.address,
    });
    if (contactError) {
      return NextResponse.json({ error: contactError }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.careResource.update({
        where: { id: resource.id },
        data: patch,
        select: { id: true, name: true, status: true },
      });

      const after = { ...resource, ...patch };

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "care.update",
          entity: "CareResource",
          entityId: resource.id,
          before: careAuditSnapshot(resource),
          after: { ...careAuditSnapshot(after), reason },
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, resource: updated });
  } catch (error) {
    return fail(error);
  }
}
