import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const KINDS = ["OWNERSHIP", "CONDUCT", "LICENCE", "IDENTITY", "EMERGENCY_NUMBER"] as const;
const OUTCOMES = ["PENDING", "PASSED", "FAILED"] as const;

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Record a check on a listing. Rows are append-only: a correction is a new row.
// Nothing here can be bought - only an admin records the result of real work.
export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const { slug } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | {
          kind?: unknown;
          outcome?: unknown;
          reference?: unknown;
          notes?: unknown;
          validUntil?: unknown;
        }
      | null;

    const kind = body?.kind as (typeof KINDS)[number];
    if (!KINDS.includes(kind)) {
      return NextResponse.json({ error: "Pick a check type." }, { status: 400 });
    }

    const outcome = body?.outcome as (typeof OUTCOMES)[number];
    if (!OUTCOMES.includes(outcome)) {
      return NextResponse.json({ error: "Pick an outcome." }, { status: 400 });
    }

    const reference =
      typeof body?.reference === "string" && body.reference.trim()
        ? body.reference.trim().slice(0, 200)
        : null;
    const notes =
      typeof body?.notes === "string" && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null;

    // A passed or failed check needs a reference, so a later audit can find the evidence.
    if (outcome !== "PENDING" && !reference) {
      return NextResponse.json(
        { error: "Give a reference for a passed or failed check." },
        { status: 400 },
      );
    }

    // Optional end date for the check. Past checks expire and the label drops.
    let validUntil: Date | null = null;
    if (body?.validUntil !== undefined && body?.validUntil !== null && body?.validUntil !== "") {
      if (typeof body.validUntil !== "string") {
        return NextResponse.json({ error: "Send validUntil as a date." }, { status: 400 });
      }
      const parsed = new Date(body.validUntil);
      const now = Date.now();
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json({ error: "That valid-until date is not valid." }, { status: 400 });
      }
      if (parsed.getTime() <= now) {
        return NextResponse.json({ error: "The valid-until date must be in the future." }, { status: 400 });
      }
      if (parsed.getTime() > now + 5 * 365 * 24 * 60 * 60 * 1000) {
        return NextResponse.json({ error: "Keep the valid-until date within 5 years." }, { status: 400 });
      }
      validUntil = parsed;
    }

    const listing = await prisma.listing.findUnique({
      where: { slug },
      select: { id: true, name: true, deletedAt: true },
    });
    if (!listing || listing.deletedAt) {
      return NextResponse.json({ error: "No such listing." }, { status: 404 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const verification = await tx.verification.create({
        data: {
          listingId: listing.id,
          kind,
          outcome,
          reference,
          notes,
          validUntil: outcome === "PENDING" ? null : validUntil,
          checkedById: admin.id,
          checkedAt: outcome === "PENDING" ? null : new Date(),
        },
        select: { id: true, kind: true, outcome: true, reference: true, checkedAt: true, validUntil: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "listing.verification_recorded",
          entity: "Verification",
          entityId: verification.id,
          after: {
            listingId: listing.id,
            listingName: listing.name,
            kind,
            outcome,
            reference,
            validUntil: validUntil ? validUntil.toISOString() : null,
          },
        },
      });

      return verification;
    });

    return NextResponse.json(created);
  } catch (error) {
    return fail(error);
  }
}
