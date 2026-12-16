import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { parseGroupPatch } from "@/lib/group-admin";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Edit a group. Setting moderationState to "readonly" stops new joins.
// Setting it to "closed" hides the group from the public list and makes the
// group page return 404. Members and rows stay.
export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const { slug } = await context.params;

    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);
    const parsed = parseGroupPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const patch = parsed.value;

    const group = await prisma.group.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        description: true,
        moderationState: true,
      },
    });
    if (!group) {
      return NextResponse.json({ error: "No such group." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.group.update({
        where: { id: group.id },
        data: patch,
        select: {
          slug: true,
          name: true,
          description: true,
          moderationState: true,
        },
      });

      const before: Record<string, string | null> = {};
      for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
        before[key] = group[key];
      }

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action:
            patch.moderationState === "closed" && group.moderationState !== "closed"
              ? "group.close"
              : "group.update",
          entity: "Group",
          entityId: group.id,
          before,
          after: { ...patch, reason },
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, group: updated });
  } catch (error) {
    return fail(error);
  }
}
