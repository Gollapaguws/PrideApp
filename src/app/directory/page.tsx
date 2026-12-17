import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PUBLIC_TRUST_STATUSES, TrustBadge } from "@/components/trust-badge";
import DirectoryMap from "./map";
import "./directory.css";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;

type SearchParams = { category?: string; q?: string; page?: string };

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { category, q, page } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);
  const query = (q ?? "").trim();

  // One filter, used for the count and the page, so the two cannot drift apart.
  const where = {
    deletedAt: null,
    trustStatus: { in: [...PUBLIC_TRUST_STATUSES] },
    ...(category ? { category: { slug: category } } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { address: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [categories, total] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true, _count: { select: { listings: true } } },
    }),
    prisma.listing.count({ where }),
  ]);

  const listings = await prisma.listing.findMany({
    where,
    orderBy: [{ name: "asc" }],
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      slug: true,
      name: true,
      address: true,
      priceBand: true,
      trustStatus: true,
      lat: true,
      lng: true,
      category: { select: { name: true, slug: true } },
    },
  });

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeCategory = categories.find((c) => c.slug === category);

  function pageHref(next: number) {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (query) params.set("q", query);
    if (next > 1) params.set("page", String(next));
    const queryString = params.toString();
    return queryString ? `/directory?${queryString}` : "/directory";
  }

  function chipHref(slug?: string) {
    const params = new URLSearchParams();
    if (slug) params.set("category", slug);
    if (query) params.set("q", query);
    const queryString = params.toString();
    return queryString ? `/directory?${queryString}` : "/directory";
  }

  const mapPoints = listings.flatMap((listing) =>
    listing.lat !== null && listing.lng !== null
      ? [
          {
            slug: listing.slug,
            name: listing.name,
            lat: listing.lat,
            lng: listing.lng,
            trustStatus: listing.trustStatus,
            address: listing.address,
          },
        ]
      : [],
  );

  return (
    <div className="dir-page">
      <section className="dir-band">
        <div className="dir-container">
          <p className="dir-eyebrow">{activeCategory ? activeCategory.name : "Directory"}</p>
          <div className="dir-head-row">
            <div>
              <h1>{activeCategory ? activeCategory.name : "Find safe spaces"}</h1>
              <p className="dir-lead">
                {total} listed {total === 1 ? "place" : "places"}
                {query ? ` that match "${query}"` : ""}. Every listing shows how it was checked.
              </p>
            </div>
            <div className="dir-suggest">
              Know a place that should be here?
              <br />
              <Link href="/directory/submit">Suggest a listing &rarr;</Link>
            </div>
          </div>

          <form action="/directory" method="get" className="dir-search" role="search">
            <div className="dir-search-field">
              <label htmlFor="directory-search" className="sr-only">
                Search by name or area
              </label>
              <input
                id="directory-search"
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Search by name or area, e.g. Sea Point"
              />
            </div>
            <div className="dir-search-field dir-search-select">
              <label htmlFor="directory-category" className="sr-only">
                Category
              </label>
              <select id="directory-category" name="category" defaultValue={category ?? ""}>
                <option value="">Any category</option>
                {categories.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="dir-btn-primary">
              Search
            </button>
          </form>

          <nav className="dir-filters" aria-label="Category">
            <Link href={chipHref()} className="dir-pill" aria-current={category ? undefined : true}>
              All
            </Link>
            {categories.map((item) => (
              <Link
                key={item.slug}
                href={chipHref(item.slug)}
                className="dir-pill"
                aria-current={item.slug === category ? true : undefined}
              >
                {item.name}
                <span className="dir-count">{item._count.listings}</span>
              </Link>
            ))}
          </nav>

          {query ? (
            <p className="dir-clear">
              Showing results for &ldquo;{query}&rdquo;.{" "}
              <Link href={chipHref(category)}>Clear search</Link>
            </p>
          ) : null}
        </div>
      </section>

      <section className="dir-workspace-band" aria-label="Listings and map">
        <div className="dir-container dir-workspace">
          <div className="dir-list">
            <div className="dir-list-head">
              <span className="dir-list-count">
                {total} {total === 1 ? "place" : "places"}{" "}
                <span>
                  · page {currentPage} of {pageCount}
                </span>
              </span>
            </div>

            {listings.length === 0 ? (
              <p className="dir-empty">
                {query ? (
                  <>
                    No listing matches &ldquo;{query}&rdquo; here. Try another word, or pick All.{" "}
                    <Link href={chipHref(category)}>Clear search</Link>
                  </>
                ) : (
                  "Nothing listed here yet."
                )}
              </p>
            ) : (
              <ul className="dir-cards">
                {listings.map((listing) => (
                  <li key={listing.slug}>
                    <Link href={`/directory/${listing.slug}`} className="dir-card">
                      <span className="dir-card-info">
                        <span className="dir-card-name block">{listing.name}</span>
                        <span className="dir-card-meta block">
                          {[listing.address, listing.category.name, listing.priceBand]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <span className="dir-card-badge">
                        <TrustBadge status={listing.trustStatus} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {pageCount > 1 ? (
              <nav className="dir-pager" aria-label="Pages">
                {currentPage > 1 ? (
                  <Link href={pageHref(currentPage - 1)}>Previous</Link>
                ) : (
                  <span />
                )}
                <span>
                  Page {currentPage} of {pageCount}
                </span>
                {currentPage < pageCount ? (
                  <Link href={pageHref(currentPage + 1)}>Next</Link>
                ) : (
                  <span />
                )}
              </nav>
            ) : null}

            <p className="dir-sample">
              Sample data. These places are invented for testing and are not real businesses.
            </p>
          </div>

          <div className="dir-map-col">
            <div className="dir-map-shell">
              {mapPoints.length > 0 ? (
                <DirectoryMap points={mapPoints} />
              ) : (
                <p className="dir-map-empty">No places with a location on this page.</p>
              )}
            </div>
            <p className="dir-map-note">
              Map of the places on this page. Colours match the trust label. Map data from
              OpenStreetMap.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
