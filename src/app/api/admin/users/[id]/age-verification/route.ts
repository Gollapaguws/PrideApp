import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Set or clear a user's adult check. Dating fields open only after this is set.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | { verified?: unknown; reason?: unknown }
      | null;
    if (typeof body?.verified !== "boolean") {
      return NextResponse.json({ error: "Send verified: true or false." }, { status: 400 });
    }
    const reason = requireReason(body?.reason);
    const verified = body.verified;

    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, ageVerifiedAt: true, deletedAt: true },
    });
    if (!user || user.deletedAt) {
      return NextResponse.json({ error: "No such user." }, { status: 404 });
    }

    // An admin may not verify their own account, so the log always has a second person.
    if (user.id === admin.id) {
      return NextResponse.json({ error: "Ask another admin to check your own age." }, { status: 403 });
    }

    const ageVerifiedAt = verified ? new Date() : null;

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id },
        data: { ageVerifiedAt },
        select: { id: true, ageVerifiedAt: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: verified ? "user.age_verified" : "user.age_unverified",
          entity: "User",
          entityId: user.id,
          before: { ageVerifiedAt: user.ageVerifiedAt },
          after: { ageVerifiedAt, reason },
        },
      });

      await tx.moderationLog.create({
        data: {
          actorId: admin.id,
          action: verified ? "age.verify" : "age.unverify",
          targetType: "User",
          targetId: user.id,
          reason,
        },
      });

      return next;
    });

    return NextResponse.json(updated);
  } catch (error) {
    return fail(error);
  }
}
