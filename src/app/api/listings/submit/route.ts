import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { parseListingSubmission, slugFromName, LISTING_SUBMIT_LIMITS } from "@/lib/listing-submit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

async function uniqueSlug(base: string) {
  for (let n = 1; n <= 50; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const existing = await prisma.listing.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// Suggest a listing. The listing is never a sample, starts UNVERIFIED, and is
// hidden from the public directory until an admin gives it a public label.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const row = await prisma.user.findUnique({
      where: { id: user.id },
      select: { is18Plus: true },
    });
    if (!row?.is18Plus) {
      throw new AuthError(403, "Confirm you are 18+ before you suggest a listing.");
    }

    const body = await request.json().catch(() => null);
    const parsed = parseListingSubmission(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const fields = parsed.value;

    const category = await prisma.category.findUnique({
      where: { slug: fields.categorySlug },
      select: { id: true, isActive: true },
    });
    if (!category || !category.isActive) {
      return NextResponse.json({ error: "Pick a category from the list." }, { status: 400 });
    }

    // Keep submissions small: a daily cap per person.
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await prisma.listing.count({
      where: { submittedById: user.id, createdAt: { gte: since } },
    });
    if (recent >= LISTING_SUBMIT_LIMITS.perDay) {
      return NextResponse.json(
        { error: "You reached the limit of listings you can suggest today. Try again tomorrow." },
        { status: 429 },
      );
    }

    const slug = await uniqueSlug(slugFromName(fields.name));

    const created = await prisma.$transaction(async (tx) => {
      const listing = await tx.listing.create({
        data: {
          slug,
          name: fields.name,
          categoryId: category.id,
          description: fields.description,
          address: fields.address,
          phone: fields.phone,
          website: fields.website,
          submittedById: user.id,
          trustStatus: "UNVERIFIED",
        },
        select: { id: true, slug: true, name: true },
      });

      if (fields.claim !== "") {
        await tx.verification.create({
          data: {
            listingId: listing.id,
            kind: fields.claim,
            outcome: "PENDING",
            evidenceUrl: fields.evidenceUrl,
            notes: fields.evidenceText,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "listing.submitted",
          entity: "Listing",
          entityId: listing.id,
          after: {
            slug: listing.slug,
            name: listing.name,
            category: fields.categorySlug,
            claim: fields.claim || null,
            hasEvidence: Boolean(fields.evidenceUrl || fields.evidenceText),
          },
        },
      });

      return listing;
    });

    return NextResponse.json(
      {
        ok: true,
        slug: created.slug,
        message:
          "Thanks. A person will review this listing before it shows in the public directory. No label is given without a real check.",
      },
      { status: 201 },
    );
  } catch (error) {
    return fail(error);
  }
}
