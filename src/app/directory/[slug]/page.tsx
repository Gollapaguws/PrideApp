import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isPublicTrustStatus, TrustBadge } from "@/components/trust-badge";
import ReportTarget from "@/components/report-target";
import ShareButton from "@/components/share-button";
import { shortDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const listing = await prisma.listing.findUnique({
    where: { slug },
    select: {
      id: true,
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
  const mapUrl = listing.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(listing.address)}`
    : listing.lat !== null && listing.lng !== null
      ? `https://www.google.com/maps/search/?api=1&query=${listing.lat},${listing.lng}`
      : null;

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <nav className="pg-crumb">
            <Link href="/directory">Directory</Link> /{" "}
            <Link href={`/directory?category=${listing.category.slug}`}>{listing.category.name}</Link>
          </nav>
          <p className="pg-eyebrow">{listing.category.name}</p>
          <h1>{listing.name}</h1>
          <div className="pg-tags" style={{ alignItems: "center" }}>
            <TrustBadge status={listing.trustStatus} />
            {latestCheck?.checkedAt ? (
              <span className="pg-tag">
                Checked {shortDate(latestCheck.checkedAt)}
                {latestCheck.validUntil
                  ? `, valid to ${shortDate(latestCheck.validUntil)}`
                  : ""}
              </span>
            ) : null}
            {listing.sponsorship ? <span className="pg-tag">Sponsored listing</span> : null}
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          {isSample ? (
            <p className="pg-notice" style={{ marginBottom: 20 }}>
              Sample data. This place is invented for testing and is not a real business.
            </p>
          ) : null}

          {listing.description ? (
            <p style={{ maxWidth: 680, color: "var(--pg-dark-muted)", marginBottom: 24 }}>
              {listing.description}
            </p>
          ) : null}

          <dl className="pg-info-grid">
            <div className="pg-info">
              <dt>Address</dt>
              <dd>
                {listing.address ?? "Not given"}
                {mapUrl ? (
                  <>
                    {" · "}
                    <a href={mapUrl} rel="noopener noreferrer" target="_blank">
                      Open in maps
                    </a>
                  </>
                ) : null}
              </dd>
            </div>
            <div className="pg-info">
              <dt>Price band</dt>
              <dd>{listing.priceBand ?? "Not given"}</dd>
            </div>
            <div className="pg-info">
              <dt>Accessibility</dt>
              <dd>{listing.accessibility ?? "Not assessed yet"}</dd>
            </div>
            <div className="pg-info">
              <dt>Languages</dt>
              <dd>{listing.languages.length ? listing.languages.join(", ") : "Not given"}</dd>
            </div>
          </dl>

          <div className="pg-actions">
            {listing.phone ? (
              <a href={`tel:${listing.phone.replace(/\s+/g, "")}`} className="pg-btn pg-btn--magenta">
                Call {listing.phone}
              </a>
            ) : null}
            {listing.website ? (
              <a
                href={listing.website}
                rel="noopener noreferrer nofollow"
                target="_blank"
                className="pg-btn pg-btn--ghost"
              >
                Website
              </a>
            ) : null}
            <ShareButton title={listing.name} />
            <Link href="/directory" className="pg-btn pg-btn--ghost">
              Back to the directory
            </Link>
          </div>

          <p className="pg-note">
            A label can never be bought. It comes from an ownership or conduct check that an admin
            records. Emergency help is never paywalled.
          </p>

          <div style={{ marginTop: 20 }}>
            <ReportTarget targetType="listing" targetId={listing.id} />
          </div>
        </div>
      </section>
    </div>
  );
}
