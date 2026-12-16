import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { parseNewGroup } from "@/lib/group-admin";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Make a new country group.
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);

    const parsed = parseNewGroup(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const fields = parsed.value;

    const existing = await prisma.group.findUnique({
      where: { slug: fields.slug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: "That slug is already used by another group." }, { status: 409 });
    }

    const country = await prisma.country.findUnique({
      where: { code: fields.countryCode },
      select: { code: true, isActive: true },
    });
    if (!country || !country.isActive) {
      return NextResponse.json({ error: "No active country has that code." }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const group = await tx.group.create({
        data: fields,
        select: {
          id: true,
          countryCode: true,
          slug: true,
          name: true,
          description: true,
          moderationState: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "group.create",
          entity: "Group",
          entityId: group.id,
          after: { ...group, reason },
        },
      });

      return group;
    });

    return NextResponse.json({ ok: true, group: created }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
