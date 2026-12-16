import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { parseListingPatch } from "@/lib/listing-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Edit a listing (for example one sent by a vendor). Trust status is not set
// here: it has its own route and needs a passed check. Every change needs a
// reason and writes an audit row.
export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const { slug } = await context.params;

    const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
    const reason = requireReason(body?.reason);
    const parsed = parseListingPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { categorySlug, ...patch } = parsed.value;

    const listing = await prisma.listing.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        address: true,
        phone: true,
        website: true,
        categoryId: true,
        deletedAt: true,
        category: { select: { slug: true, name: true } },
      },
    });
    if (!listing || listing.deletedAt) {
      return NextResponse.json({ error: "No such listing." }, { status: 404 });
    }

    let categoryId: string | undefined;
    if (categorySlug) {
      const category = await prisma.category.findUnique({
        where: { slug: categorySlug },
        select: { id: true, isActive: true },
      });
      if (!category || !category.isActive) {
        return NextResponse.json({ error: "Pick a category from the list." }, { status: 400 });
      }
      categoryId = category.id;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.listing.update({
        where: { id: listing.id },
        data: { ...patch, ...(categoryId ? { categoryId } : {}) },
        select: {
          slug: true,
          name: true,
          description: true,
          address: true,
          phone: true,
          website: true,
          category: { select: { slug: true, name: true } },
        },
      });

      const before: Record<string, string | null> = {};
      for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
        before[key] = listing[key] ?? null;
      }
      if (categorySlug) before.categorySlug = listing.category.slug;

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "listing.update",
          entity: "Listing",
          entityId: listing.id,
          before,
          after: { ...patch, ...(categorySlug ? { categorySlug } : {}), reason },
        },
      });

      return next;
    });

    return NextResponse.json({ ok: true, listing: updated });
  } catch (error) {
    return fail(error);
  }
}
