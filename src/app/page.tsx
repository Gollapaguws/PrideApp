import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let categories: { slug: string; name: string; group: string }[] = [];
  let plans: { code: string; name: string; priceZar: number; description: string | null }[] = [];
  let listingCount = 0;
  let dbError: string | null = null;

  try {
    [categories, plans, listingCount] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { slug: true, name: true, group: true },
      }),
      prisma.plan.findMany({
        where: { isActive: true },
        orderBy: { priceZar: "asc" },
        select: { code: true, name: true, priceZar: true, description: true },
      }),
      prisma.listing.count(),
    ]);
  } catch {
    dbError = "The database is not reachable yet. Start it, then run the schema push and the seed.";
  }

  return (
    <div className="space-y-12">
      <section className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">One Community. One Journey. One App.</h1>
        <p className="max-w-2xl text-black/70">
          Arrive connected. Explore confidently. Spend with purpose. GlimmerTrail starts with a
          Cape Town flagship launch for WorldPride 2028, and stays useful all year.
        </p>
        <p className="text-sm text-black/50">
          {listingCount} listings in the database. {categories.length} of 13 categories loaded.
        </p>
      </section>

      {dbError ? (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">No data yet.</p>
          <p>{dbError}</p>
          <pre className="mt-2 overflow-x-auto text-xs">npm run db:push &amp;&amp; npm run db:seed</pre>
        </section>
      ) : null}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-black/50">Directory</h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <li key={category.slug} className="rounded-lg border border-black/10 bg-white p-3">
              <p className="text-xs uppercase tracking-wide text-black/40">{category.group}</p>
              <p className="font-medium">{category.name}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-black/50">Plans</h2>
        <ul className="divide-y divide-black/10 rounded-lg border border-black/10 bg-white">
          {plans.map((plan) => (
            <li key={plan.code} className="flex items-start justify-between gap-4 p-3">
              <div>
                <p className="font-medium">{plan.name}</p>
                <p className="text-sm text-black/60">{plan.description}</p>
              </div>
              <p className="whitespace-nowrap font-medium">
                {plan.priceZar === 0 ? "Free" : `R${plan.priceZar}/yr`}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-black/50">
          A verification label can never be bought. Emergency help is never paywalled.
        </p>
      </section>
    </div>
  );
}
