import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isPublicTrustStatus, TrustBadge } from "@/components/trust-badge";

export const dynamic = "force-dynamic";

export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const listing = await prisma.listing.findUnique({
    where: { slug },
    select: {
      slug: true,
      name: true,
      description: true,
      address: true,
      lat: true,
      lng: true,
      phone: true,
      website: true,
      priceBand: true,
      accessibility: true,
      languages: true,
      trustStatus: true,
      sponsorship: true,
      category: { select: { name: true, slug: true } },
      verifications: {
        where: { outcome: "PASSED" },
        orderBy: { checkedAt: "desc" },
        take: 1,
        select: { kind: true, checkedAt: true, validUntil: true },
      },
    },
  });

  if (!listing || !isPublicTrustStatus(listing.trustStatus)) notFound();

  const latestCheck = listing.verifications[0];
  const isSample = listing.slug.startsWith("sample-");

  return (
    <article className="space-y-6">
      <nav className="text-sm text-black/50">
        <Link href="/directory" className="underline">
          Directory
        </Link>
        {" / "}
        <Link href={`/directory?category=${listing.category.slug}`} className="underline">
          {listing.category.name}
        </Link>
      </nav>

      {isSample ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Sample data. This place is invented for testing and is not a real business.
        </p>
      ) : null}

      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{listing.name}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <TrustBadge status={listing.trustStatus} />
          {latestCheck?.checkedAt ? (
            <span className="text-xs text-black/50">
              Checked {latestCheck.checkedAt.toISOString().slice(0, 10)}
              {latestCheck.validUntil
                ? `, valid to ${latestCheck.validUntil.toISOString().slice(0, 10)}`
                : ""}
            </span>
          ) : null}
          {listing.sponsorship ? (
            <span className="text-xs text-amber-800">Sponsored listing</span>
          ) : null}
        </div>
      </header>

      <p className="max-w-2xl text-black/70">{listing.description}</p>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-black/10 bg-white p-3">
          <dt className="text-xs uppercase tracking-wide text-black/40">Address</dt>
          <dd>{listing.address ?? "Not given"}</dd>
        </div>
        <div className="rounded-lg border border-black/10 bg-white p-3">
          <dt className="text-xs uppercase tracking-wide text-black/40">Price band</dt>
          <dd>{listing.priceBand ?? "Not given"}</dd>
        </div>
        <div className="rounded-lg border border-black/10 bg-white p-3">
          <dt className="text-xs uppercase tracking-wide text-black/40">Accessibility</dt>
          <dd>{listing.accessibility ?? "Not assessed yet"}</dd>
        </div>
        <div className="rounded-lg border border-black/10 bg-white p-3">
          <dt className="text-xs uppercase tracking-wide text-black/40">Languages</dt>
          <dd>{listing.languages.length ? listing.languages.join(", ") : "Not given"}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-3">
        {listing.phone ? (
          <a
            href={`tel:${listing.phone.replace(/\s+/g, "")}`}
            className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white"
          >
            Call {listing.phone}
          </a>
        ) : null}
        {listing.website ? (
          <a
            href={listing.website}
            rel="noopener noreferrer nofollow"
            target="_blank"
            className="rounded-lg border border-black/20 bg-white px-4 py-2 text-sm font-medium"
          >
            Website
          </a>
        ) : null}
      </div>

      <p className="max-w-2xl text-xs text-black/50">
        A label can never be bought. It comes from an ownership or conduct check that an admin
        records. Emergency help is never paywalled.
      </p>
    </article>
  );
}
