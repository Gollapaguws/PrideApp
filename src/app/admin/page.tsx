import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import { TrustBadge } from "@/components/trust-badge";
import { AgeForm, TrustForm, VerificationForm } from "./admin-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin | GlimmerTrail",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 25;

type SearchParams = { tab?: string; q?: string; page?: string };

function formatDate(value: Date | null) {
  if (!value) return "—";
  return value.toISOString().slice(0, 10);
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getSessionUser();

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="max-w-lg space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
        <p className="rounded-lg border border-black/10 bg-white p-4 text-sm">
          Only an admin may open this page.{" "}
          <Link href="/signin" className="underline">
            Sign in
          </Link>{" "}
          with an admin email.
        </p>
      </div>
    );
  }

  const { tab, q, page } = await searchParams;
  const view = tab === "users" ? "users" : "listings";
  const query = (q ?? "").trim();
  const currentPage = Math.max(1, Number(page) || 1);

  const [listingCount, userCount] = await Promise.all([
    prisma.listing.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null } }),
  ]);

  const listingWhere = {
    deletedAt: null,
    ...(query
      ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { address: { contains: query, mode: "insensitive" as const } }] }
      : {}),
  };
  const userWhere = {
    deletedAt: null,
    ...(query ? { email: { contains: query, mode: "insensitive" as const } } : {}),
  };

  const total = view === "users" ? await prisma.user.count({ where: userWhere }) : await prisma.listing.count({ where: listingWhere });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const listings =
    view === "listings"
      ? await prisma.listing.findMany({
          where: listingWhere,
          orderBy: { name: "asc" },
          skip: (currentPage - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          select: {
            slug: true,
            name: true,
            address: true,
            trustStatus: true,
            category: { select: { name: true } },
            verifications: {
              where: { outcome: "PASSED" },
              orderBy: { createdAt: "desc" },
              select: { kind: true },
            },
          },
        })
      : [];

  const users =
    view === "users"
      ? await prisma.user.findMany({
          where: userWhere,
          orderBy: { createdAt: "desc" },
          skip: (currentPage - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          select: { id: true, email: true, role: true, ageVerifiedAt: true, createdAt: true },
        })
      : [];

  function href(next: { tab?: string; page?: number }) {
    const params = new URLSearchParams();
    const nextTab = next.tab ?? view;
    if (nextTab === "users") params.set("tab", "users");
    if (query) params.set("q", query);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin?${qs}` : "/admin";
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
        <p className="text-black/60">
          Every change here runs the same server checks as the API, and writes an audit row. A
          reason is required. Verification cannot be bought.
        </p>
      </header>

      <nav className="flex gap-2 text-sm">
        <Link
          href={href({ tab: "listings", page: 1 })}
          className={`rounded-full border px-3 py-1 ${
            view === "listings" ? "border-black/30 bg-black text-white" : "border-black/10 bg-white"
          }`}
        >
          Listings <span className="text-xs opacity-60">{listingCount}</span>
        </Link>
        <Link
          href={href({ tab: "users", page: 1 })}
          className={`rounded-full border px-3 py-1 ${
            view === "users" ? "border-black/30 bg-black text-white" : "border-black/10 bg-white"
          }`}
        >
          Users <span className="text-xs opacity-60">{userCount}</span>
        </Link>
      </nav>

      <form action="/admin" method="get" className="flex flex-wrap gap-2" role="search">
        {view === "users" ? <input type="hidden" name="tab" value="users" /> : null}
        <label htmlFor="admin-search" className="sr-only">
          {view === "users" ? "Search by email" : "Search by name or area"}
        </label>
        <input
          id="admin-search"
          type="search"
          name="q"
          defaultValue={query}
          placeholder={view === "users" ? "Search by email" : "Search by name or area"}
          className="min-w-0 flex-1 rounded-lg border border-black/15 bg-white px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white">
          Search
        </button>
        {query ? (
          <Link href={href({ page: 1 })} className="self-center text-sm underline">
            Clear
          </Link>
        ) : null}
      </form>

      <p className="text-sm text-black/50">
        {total} {view === "users" ? (total === 1 ? "user" : "users") : total === 1 ? "listing" : "listings"}
        {query ? ` that match "${query}"` : ""}
      </p>

      {view === "listings" ? (
        <ul className="space-y-2">
          {listings.map((listing) => (
            <li
              key={listing.slug}
              className="space-y-2 rounded-lg border border-black/10 bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/directory/${listing.slug}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {listing.name}
                </Link>
                <TrustBadge status={listing.trustStatus} />
                <span className="text-xs text-black/40">
                  {listing.category.name} · {listing.address}
                </span>
              </div>
              <p className="text-xs text-black/50">
                Passed checks:{" "}
                {listing.verifications.length === 0
                  ? "none yet"
                  : [...new Set(listing.verifications.map((item) => item.kind))]
                      .map((kind) => kind.toLowerCase().replace("_", " "))
                      .join(", ")}
              </p>
              <TrustForm slug={listing.slug} current={listing.trustStatus} />
              <VerificationForm slug={listing.slug} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-2">
          {users.map((item) => (
            <li key={item.id} className="space-y-2 rounded-lg border border-black/10 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{item.email}</span>
                <span className="rounded-full bg-black/5 px-2 py-0.5 text-xs text-black/60">
                  {item.role}
                </span>
                <span className="text-xs text-black/50">
                  Adult check: {item.ageVerifiedAt ? `passed on ${formatDate(item.ageVerifiedAt)}` : "not passed"}
                </span>
                <span className="text-xs text-black/40">Joined {formatDate(item.createdAt)}</span>
              </div>
              <AgeForm userId={item.id} verified={Boolean(item.ageVerifiedAt)} />
            </li>
          ))}
        </ul>
      )}

      {total === 0 ? (
        <p className="rounded-lg border border-black/10 bg-white p-6 text-black/60">
          {query ? `Nothing matches "${query}".` : "Nothing here yet."}
        </p>
      ) : null}

      {pageCount > 1 ? (
        <nav className="flex items-center justify-between text-sm">
          {currentPage > 1 ? (
            <Link href={href({ page: currentPage - 1 })} className="underline">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-black/50">
            Page {currentPage} of {pageCount}
          </span>
          {currentPage < pageCount ? (
            <Link href={href({ page: currentPage + 1 })} className="underline">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <p className="text-xs text-black/50">
        A verified label needs a passed check on the listing first. The API returns 409 if the check
        is missing. An admin cannot set their own age check.
      </p>
    </div>
  );
}
