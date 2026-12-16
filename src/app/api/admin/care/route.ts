import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { careAuditSnapshot, parseNewCareResource } from "@/lib/content-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Make a new care resource. Every entry must name its source and the date it
// was last checked. A new entry is never a sample entry.
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);

    const parsed = parseNewCareResource(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const fields = parsed.value;

    const created = await prisma.$transaction(async (tx) => {
      const resource = await tx.careResource.create({
        data: { ...fields, isSample: false },
        select: { id: true, name: true, kind: true, status: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "care.create",
          entity: "CareResource",
          entityId: resource.id,
          after: { ...careAuditSnapshot(fields), reason },
        },
      });

      return resource;
    });

    return NextResponse.json({ ok: true, resource: created }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
