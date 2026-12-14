import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PUBLIC_TRUST_STATUSES, TrustBadge } from "@/components/trust-badge";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;

type SearchParams = { category?: string; page?: string };

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { category, page } = await searchParams;
  const currentPage = Math.max(1, Number(page) || 1);

  const [categories, total] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true, _count: { select: { listings: true } } },
    }),
    prisma.listing.count({
      where: {
        deletedAt: null,
        trustStatus: { in: [...PUBLIC_TRUST_STATUSES] },
        ...(category ? { category: { slug: category } } : {}),
      },
    }),
  ]);

  const listings = await prisma.listing.findMany({
    where: {
      deletedAt: null,
      trustStatus: { in: [...PUBLIC_TRUST_STATUSES] },
      ...(category ? { category: { slug: category } } : {}),
    },
    orderBy: [{ name: "asc" }],
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      slug: true,
      name: true,
      address: true,
      priceBand: true,
      trustStatus: true,
      category: { select: { name: true, slug: true } },
    },
  });

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeCategory = categories.find((c) => c.slug === category);

  function pageHref(next: number) {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (next > 1) params.set("page", String(next));
    const query = params.toString();
    return query ? `/directory?${query}` : "/directory";
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          {activeCategory ? activeCategory.name : "Directory"}
        </h1>
        <p className="text-black/60">
          {total} listed places. Every listing shows how it was checked.
        </p>
      </header>

      <nav className="flex flex-wrap gap-2">
        <Link
          href="/directory"
          className={`rounded-full border px-3 py-1 text-sm ${
            category ? "border-black/10 bg-white" : "border-black/30 bg-black text-white"
          }`}
        >
          All
        </Link>
        {categories.map((item) => (
          <Link
            key={item.slug}
            href={`/directory?category=${item.slug}`}
            className={`rounded-full border px-3 py-1 text-sm ${
              item.slug === category ? "border-black/30 bg-black text-white" : "border-black/10 bg-white"
            }`}
          >
            {item.name}
            <span className="ml-1 text-xs opacity-60">{item._count.listings}</span>
          </Link>
        ))}
      </nav>

      {listings.length === 0 ? (
        <p className="rounded-lg border border-black/10 bg-white p-6 text-black/60">
          Nothing listed here yet.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <li key={listing.slug} className="rounded-lg border border-black/10 bg-white p-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <Link href={`/directory/${listing.slug}`} className="font-medium underline-offset-4 hover:underline">
                  {listing.name}
                </Link>
                <span className="whitespace-nowrap text-xs text-black/40">{listing.priceBand}</span>
              </div>
              <p className="mb-3 text-xs text-black/50">{listing.address}</p>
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
          <span className="text-black/50">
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

      <p className="text-xs text-black/50">
        Sample data. These places are invented for testing and are not real businesses.
      </p>
    </div>
  );
}
