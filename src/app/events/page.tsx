import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { dayKey, dayLabel, timeLabel } from "@/lib/dates";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  ["party", "Party"],
  ["march", "March"],
  ["cultural", "Cultural"],
  ["workshop", "Workshop"],
  ["sport", "Sport"],
  ["community", "Community"],
  ["wellness", "Wellness"],
] as const;

const TAGS = [
  ["free", "Free"],
  ["accessible", "Accessible"],
  ["sober", "Sober"],
  ["trans_led", "Trans-led"],
  ["women_only", "Women only"],
  ["family", "Family"],
  ["18_plus", "18+"],
] as const;

type SearchParams = { category?: string; tag?: string };

export default async function EventsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { category, tag } = await searchParams;

  const where = {
    status: "published",
    ...(category ? { category } : {}),
    ...(tag ? { tags: { has: tag } } : {}),
  };

  const events = await prisma.event.findMany({
    where,
    orderBy: [{ startsAt: "asc" }],
    select: {
      slug: true,
      title: true,
      summary: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      venueArea: true,
      category: true,
      tags: true,
      priceNote: true,
      isSample: true,
      _count: { select: { rsvps: { where: { status: "GOING" } } } },
    },
  });

  const groups = new Map<string, typeof events>();
  for (const event of events) {
    const key = dayKey(event.startsAt);
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }

  function href(next: { category?: string; tag?: string }) {
    const params = new URLSearchParams();
    const nextCategory = next.category ?? category;
    const nextTag = next.tag ?? tag;
    if (nextCategory) params.set("category", nextCategory);
    if (nextTag) params.set("tag", nextTag);
    const qs = params.toString();
    return qs ? `/events?${qs}` : "/events";
  }

  return (
    <div className="wrap space-y-8 py-10">
      <header className="space-y-2">
        <p className="kicker">Cape Town Pride · 5–28 February 2027</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">What&apos;s on</h1>
        <p className="muted max-w-2xl">
          A curated calendar. Every listing names the organiser and links to their own ticket page.
          The app does not sell tickets.
        </p>
        <p className="text-sm">
          Hosting something?{" "}
          <Link href="/events/submit" className="underline">
            Suggest an event
          </Link>
          .
        </p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Filter by type">
        <Link href={href({ category: undefined, tag: undefined })} className="chip" aria-current={!category && !tag ? true : undefined}>
          All
        </Link>
        {CATEGORIES.map(([value, label]) => (
          <Link key={value} href={href({ category: value })} className="chip" aria-current={category === value ? true : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      <nav className="flex flex-wrap gap-2" aria-label="Filter by access">
        {TAGS.map(([value, label]) => (
          <Link
            key={value}
            href={tag === value ? href({ tag: undefined }) : href({ tag: value })}
            className="chip"
            aria-current={tag === value ? true : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      <p className="text-sm muted">
        {events.length} {events.length === 1 ? "event" : "events"}
        {category ? ` · ${CATEGORIES.find(([value]) => value === category)?.[1] ?? category}` : ""}
        {tag ? ` · ${TAGS.find(([value]) => value === tag)?.[1] ?? tag}` : ""}
      </p>

      {events.length === 0 ? (
        <p className="panel p-6 muted">Nothing matches these filters. Clear one and try again.</p>
      ) : (
        <div className="space-y-10">
          {[...groups.entries()].map(([key, group]) => (
            <section key={key} className="space-y-3">
              <h2 className="text-xl">{dayLabel(group[0].startsAt)}</h2>
              <ul className="space-y-3">
                {group.map((event) => (
                  <li key={event.slug}>
                    <Link href={`/events/${event.slug}`} className="card block p-5">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="text-sm text-[var(--cyan)]">
                          {timeLabel(event.startsAt)}
                          {event.endsAt ? `–${timeLabel(event.endsAt)}` : ""}
                        </span>
                        <span className="text-lg">{event.title}</span>
                        {event.isSample ? (
                          <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] uppercase tracking-wider faint">
                            Sample
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[14.5px] muted">{event.summary}</p>
                      <p className="mt-2 text-xs faint">
                        {event.venue}
                        {event.venueArea ? ` · ${event.venueArea}` : ""} · {event._count.rsvps} going ·{" "}
                        {event.priceNote ?? "Price not given"}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <p className="text-xs faint">
        Attendance counts are totals only. The app never shows who is going to an event.
      </p>
    </div>
  );
}
