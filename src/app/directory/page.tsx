import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PUBLIC_TRUST_STATUSES, TrustBadge } from "@/components/trust-badge";
import DirectoryMap from "./map";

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

  return (
    <div className="wrap space-y-8 py-10">
      <header className="space-y-2">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">
          {activeCategory ? activeCategory.name : "Directory"}
        </h1>
        <p className="muted">
          {total} listed {total === 1 ? "place" : "places"}
          {query ? ` that match "${query}"` : ""}. Every listing shows how it was checked.
        </p>
        <p className="text-sm">
          Know a place that should be here?{" "}
          <Link href="/directory/submit" className="underline">
            Suggest a listing
          </Link>
          .
        </p>
      </header>

      <form action="/directory" method="get" className="flex flex-wrap gap-2" role="search">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        <label htmlFor="directory-search" className="sr-only">
          Search by name or area
        </label>
        <input
          id="directory-search"
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search by name or area, e.g. Sea Point"
          className="min-w-0 flex-1 field px-3 py-2 text-sm"
        />
        <button type="submit" className="btn-solid">
          Search
        </button>
        {query ? (
          <Link href={chipHref(category)} className="self-center text-sm underline">
            Clear search
          </Link>
        ) : null}
      </form>

      <nav className="flex flex-wrap gap-2">
        <Link href={chipHref()} className="chip" aria-current={category ? undefined : true}>
          All
        </Link>
        {categories.map((item) => (
          <Link
            key={item.slug}
            href={chipHref(item.slug)}
            className="chip"
            aria-current={item.slug === category ? true : undefined}
          >
            {item.name}
            <span className="ml-1 text-xs opacity-60">{item._count.listings}</span>
          </Link>
        ))}
      </nav>

      <section aria-label="Map of these listings" className="space-y-2">
        <DirectoryMap
          points={listings.flatMap((listing) =>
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
          )}
        />
        <p className="text-xs muted">
          Map of the places on this page. Colours match the trust label. Map data from
          OpenStreetMap.
        </p>
      </section>

      {listings.length === 0 ? (
        <p className="panel p-6 muted">
          {query ? (
            <>
              No listing matches "{query}" here. Try another word, or pick All.{" "}
              <Link href={chipHref(category)} className="underline">
                Clear search
              </Link>
            </>
          ) : (
            "Nothing listed here yet."
          )}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <li key={listing.slug} className="panel p-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <Link href={`/directory/${listing.slug}`} className="font-medium underline-offset-4 hover:underline">
                  {listing.name}
                </Link>
                <span className="whitespace-nowrap text-xs faint">{listing.priceBand}</span>
              </div>
              <p className="mb-3 text-xs muted">{listing.address}</p>
              <TrustBadge status={listing.trustStatus} />
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 ? (
        <nav className="flex items-center justify-between text-sm">
          {currentPage > 1 ? (
            <Link href={pageHref(currentPage - 1)} className="underline">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="muted">
            Page {currentPage} of {pageCount}
          </span>
          {currentPage < pageCount ? (
            <Link href={pageHref(currentPage + 1)} className="underline">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <p className="text-xs muted">
        Sample data. These places are invented for testing and are not real businesses.
      </p>
    </div>
  );
}
