import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// One line about each of the 13 categories, from the proposal deck.
const BLURBS: Record<string, string> = {
  "travel-transport": "Airport runs, shuttles and car hire that know the route.",
  accommodation: "Guest houses, hotels and apartments that welcome you as you are.",
  "health-wellness": "Friendly doctors, pharmacies and gender-affirming care.",
  "events-entertainment": "Clubs, drag, parties and quiet nights out.",
  "tours-experiences": "Local guides who show you the city, not the brochure.",
  "food-drink": "Cafés, bars and kitchens that fly the flag all year.",
  "shopping-business": "Spend where it counts. Owned by us, for us.",
  "connect-dating": "Groups, meet-ups and people to walk the trail with.",
  "safety-legal": "Who to call, where to go, what to say.",
  "organisations-advocacy": "The people who fight for the city we live in.",
  "vendors-suppliers": "The people who build the party behind the scenes.",
  "bookings-wallet": "One place to pay, show and prove.",
  "verification-trust": "A label you can trust, because it can never be bought.",
};

export default async function HomePage() {
  let categories: {
    slug: string;
    name: string;
    group: string;
    _count: { listings: number };
  }[] = [];
  let plans: { code: string; name: string; priceZar: number; description: string | null }[] = [];
  let listingCount = 0;
  let dbError: string | null = null;

  try {
    [categories, plans, listingCount] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { slug: true, name: true, group: true, _count: { select: { listings: true } } },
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
    <div>
      <section className="relative overflow-hidden pb-10 pt-20 sm:pt-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-1/4 -top-1/3 h-[600px]"
          style={{
            background:
              "radial-gradient(50% 50% at 30% 30%, rgba(255,77,141,.22), transparent 70%), radial-gradient(45% 45% at 80% 10%, rgba(111,227,214,.14), transparent 70%)",
          }}
        />
        <div className="wrap relative">
          <p className="kicker">Cape Town · WorldPride 2028</p>
          <h1 className="mb-6 max-w-[15ch] text-[clamp(38px,6.2vw,74px)] leading-[1.03] tracking-[-0.02em]">
            One Community.
            <br />
            One Journey.
            <br />
            <span className="text-[var(--pink)]">One App.</span>
          </h1>
          <p className="mb-8 max-w-[56ch] text-[19px] text-[var(--cream-dim)]">
            Arrive connected. Explore confidently. Spend with purpose. PrideApp.Site starts with a
            Cape Town flagship launch for WorldPride 2028, and stays useful all year.
          </p>
          <div className="flex flex-wrap items-center gap-3.5">
            <Link href="/directory" className="btn-solid">
              Open the directory
            </Link>
            <Link href="#plans" className="btn">
              See the plans
            </Link>
          </div>
          <p className="mt-11 text-sm text-[var(--cream-dim)]">
            {listingCount} listings in the database · {categories.length} of 13 categories loaded
          </p>
        </div>
      </section>

      {dbError ? (
        <section className="wrap">
          <div className="panel border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <p className="font-medium">No data yet.</p>
            <p className="muted">{dbError}</p>
            <pre className="mt-2 overflow-x-auto text-xs">npm run db:push &amp;&amp; npm run db:seed</pre>
          </div>
        </section>
      ) : null}

      <section id="directory" className="scroll-mt-24 py-16">
        <div className="wrap">
          <div className="mb-7 flex flex-wrap items-baseline justify-between gap-5">
            <h2 className="text-[clamp(26px,3.2vw,38px)]">
              Directory<span className="dot">.</span>
            </h2>
            <Link href="/directory" className="text-[15px] text-[var(--cream-dim)] hover:text-[var(--cream)]">
              All {listingCount} listings →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <Link key={category.slug} href={`/directory?category=${category.slug}`} className="card">
                <span className="tag">{category.group}</span>
                <h3 className="mb-2 text-[22px] leading-tight">{category.name}</h3>
                <p className="m-0 text-[14.5px] text-[var(--cream-dim)]">
                  {BLURBS[category.slug] ?? "Places checked and listed on the trail."}
                </p>
                <p className="mt-3 text-xs text-[var(--cream-dim)] opacity-70">
                  {category._count.listings} listed
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 text-center">
        <div className="wrap">
          <p className="serif mx-auto max-w-[24ch] text-[clamp(22px,3vw,34px)] leading-[1.35]">
            A verification label can never be bought. Emergency help is never paywalled.
          </p>
          <small className="mt-6 block text-[13px] uppercase tracking-[0.16em] text-[var(--cyan)]">
            The PrideApp.Site promise
          </small>
        </div>
      </section>

      <section id="plans" className="scroll-mt-24 py-16">
        <div className="wrap">
          <div className="mb-7">
            <h2 className="text-[clamp(26px,3.2vw,38px)]">
              Plans<span className="dot">.</span>
            </h2>
          </div>
          <div className="border-t border-[var(--line)]">
            {plans.map((plan) => (
              <div
                key={plan.code}
                className="flex flex-col items-baseline justify-between gap-6 border-b border-[var(--line)] py-6 sm:flex-row"
              >
                <div>
                  <h3 className="mb-1 text-xl">{plan.name}</h3>
                  <p className="m-0 text-[14.5px] text-[var(--cream-dim)]">{plan.description}</p>
                </div>
                <p className="serif whitespace-nowrap text-[22px] text-[var(--pink)]">
                  {plan.priceZar === 0 ? "Free" : `R${plan.priceZar}/yr`}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs text-[var(--cream-dim)]">
            A verification label can never be bought. Emergency help is never paywalled. Pride+ is
            capped at R200 a year. The Pride Pass lasts 14 days, needs no card and does not convert.
          </p>
        </div>
      </section>
    </div>
  );
}
