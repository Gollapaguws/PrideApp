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
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Events · Cape Town Pride · 5–28 February 2027</p>
          <div className="pg-head-row">
            <div>
              <h1>What&apos;s on</h1>
              <p className="pg-lead">
                A curated calendar. Every listing names the organiser and links to their own ticket
                page. The app does not sell tickets.
              </p>
            </div>
            <div className="pg-aside">
              Hosting something?
              <br />
              <Link href="/events/submit">Suggest an event &rarr;</Link>
            </div>
          </div>

          <p className="pg-filter-label">Type</p>
          <nav className="pg-pills pg-pills--band" aria-label="Filter by type">
            <Link
              href={href({ category: undefined, tag: undefined })}
              className="pg-pill"
              aria-current={!category && !tag ? true : undefined}
            >
              All
            </Link>
            {CATEGORIES.map(([value, label]) => (
              <Link
                key={value}
                href={href({ category: value })}
                className="pg-pill"
                aria-current={category === value ? true : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>

          <p className="pg-filter-label">Access</p>
          <nav className="pg-pills pg-pills--band" aria-label="Filter by access">
            {TAGS.map(([value, label]) => (
              <Link
                key={value}
                href={tag === value ? href({ tag: undefined }) : href({ tag: value })}
                className="pg-pill"
                aria-current={tag === value ? true : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          <p className="pg-meta" style={{ marginBottom: 20 }}>
            {events.length} {events.length === 1 ? "event" : "events"}
            {category ? ` · ${CATEGORIES.find(([value]) => value === category)?.[1] ?? category}` : ""}
            {tag ? ` · ${TAGS.find(([value]) => value === tag)?.[1] ?? tag}` : ""}
          </p>

          {events.length === 0 ? (
            <p className="pg-empty">Nothing matches these filters. Clear one and try again.</p>
          ) : (
            <div className="pg-stack" style={{ gap: 32 }}>
              {[...groups.entries()].map(([key, group]) => (
                <section key={key}>
                  <h2 className="pg-section-title">{dayLabel(group[0].startsAt)}</h2>
                  <ul className="pg-stack">
                    {group.map((event) => (
                      <li key={event.slug}>
                        <Link href={`/events/${event.slug}`} className="pg-card">
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "baseline",
                              gap: "4px 12px",
                            }}
                          >
                            <span className="pg-kicker-sm">
                              {timeLabel(event.startsAt)}
                              {event.endsAt ? `–${timeLabel(event.endsAt)}` : ""}
                            </span>
                            <span className="pg-card-title" style={{ marginBottom: 0 }}>
                              {event.title}
                            </span>
                            {event.isSample ? <span className="pg-chip pg-chip--warn">Sample</span> : null}
                          </div>
                          <p className="pg-card-sub" style={{ marginTop: 6 }}>
                            {event.summary}
                          </p>
                          <p className="pg-meta" style={{ marginTop: 8 }}>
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

          <p className="pg-note">
            Attendance counts are totals only. The app never shows who is going to an event.
          </p>
        </div>
      </section>
    </div>
  );
}
