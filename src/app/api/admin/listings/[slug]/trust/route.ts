import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { sendListingDecisionMail } from "@/lib/submission-mail";

export const dynamic = "force-dynamic";

const STATUSES = [
  "UNVERIFIED",
  "PENDING",
  "VERIFIED_OWNED",
  "VERIFIED_FRIENDLY",
  "COMMUNITY_SUPPORTER",
  "REJECTED",
  "SUSPENDED",
] as const;

type TrustStatus = (typeof STATUSES)[number];

// A verified label needs a passed check behind it. A payment can never stand in for one.
const NEEDS_CHECK: Partial<Record<TrustStatus, ("OWNERSHIP" | "CONDUCT" | "LICENCE")[]>> = {
  VERIFIED_OWNED: ["OWNERSHIP"],
  VERIFIED_FRIENDLY: ["CONDUCT", "OWNERSHIP"],
};

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const { slug } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | { status?: unknown; reason?: unknown }
      | null;
    const status = body?.status as TrustStatus;
    if (!STATUSES.includes(status)) {
      return NextResponse.json({ error: "Unknown trust status." }, { status: 400 });
    }
    const reason = requireReason(body?.reason);

    const listing = await prisma.listing.findUnique({
      where: { slug },
      select: { id: true, trustStatus: true, deletedAt: true },
    });
    if (!listing || listing.deletedAt) {
      return NextResponse.json({ error: "No such listing." }, { status: 404 });
    }

    const requiredKinds = NEEDS_CHECK[status];
    if (requiredKinds) {
      const passed = await prisma.verification.count({
        where: { listingId: listing.id, outcome: "PASSED", kind: { in: requiredKinds } },
      });
      if (passed === 0) {
        return NextResponse.json(
          {
            error: `A passed ${requiredKinds.join(" or ")} check is needed before this label. Record the check first.`,
          },
          { status: 409 },
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.listing.update({
        where: { id: listing.id },
        data: { trustStatus: status },
        select: { slug: true, trustStatus: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "listing.trust_status",
          entity: "Listing",
          entityId: listing.id,
          before: { trustStatus: listing.trustStatus },
          after: { trustStatus: status, reason },
        },
      });

      await tx.moderationLog.create({
        data: {
          actorId: admin.id,
          action: "trust.change",
          targetType: "Listing",
          targetId: listing.id,
          reason,
        },
      });

      return next;
    });

    if (listing.trustStatus !== status) {
      await sendListingDecisionMail(listing.id, status);
    }

    return NextResponse.json(updated);
  } catch (error) {
    return fail(error);
  }
}
