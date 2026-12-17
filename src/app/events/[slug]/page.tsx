import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import { dayLabel, timeLabel } from "@/lib/dates";
import RsvpButtons from "./rsvp-buttons";
import ReportTarget from "@/components/report-target";
import ShareButton from "@/components/share-button";

export const dynamic = "force-dynamic";

const TAG_LABELS: Record<string, string> = {
  free: "Free",
  accessible: "Accessible",
  sober: "Sober",
  trans_led: "Trans-led",
  women_only: "Women only",
  family: "Family",
  "18_plus": "18+",
};

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      description: true,
      organiserName: true,
      organiserUrl: true,
      ticketUrl: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      venueArea: true,
      category: true,
      tags: true,
      accessibilityNotes: true,
      priceNote: true,
      status: true,
      isSample: true,
    },
  });

  if (!event || event.status !== "published") notFound();

  const user = await getSessionUser();

  const [counts, mine] = await Promise.all([
    prisma.rsvp.groupBy({
      by: ["status"],
      where: { eventId: event.id },
      _count: { _all: true },
    }),
    user
      ? prisma.rsvp.findUnique({
          where: { userId_eventId: { userId: user.id, eventId: event.id } },
          select: { status: true, visibility: true },
        })
      : Promise.resolve(null),
  ]);

  const going = counts.find((row) => row.status === "GOING")?._count._all ?? 0;
  const interested = counts.find((row) => row.status === "INTERESTED")?._count._all ?? 0;

  const mapQuery = [event.venue, event.venueArea].filter(Boolean).join(", ");
  const mapUrl = mapQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
    : null;

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <nav className="pg-crumb">
            <Link href="/events">What&apos;s on</Link>
            {event.category ? ` / ${event.category}` : ""}
          </nav>
          <p className="pg-eyebrow">
            {dayLabel(event.startsAt)} · {timeLabel(event.startsAt)}
            {event.endsAt ? `–${timeLabel(event.endsAt)}` : ""}
          </p>
          <h1>{event.title}</h1>
          <p className="pg-lead">{event.summary}</p>
          {event.tags.length > 0 ? (
            <div className="pg-tags">
              {event.tags.map((tag) => (
                <span key={tag} className="pg-tag">
                  {TAG_LABELS[tag] ?? tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          {event.isSample ? (
            <p className="pg-notice" style={{ marginBottom: 20 }}>
              Sample data. This event is invented for testing and is not a real event.
            </p>
          ) : null}

          {event.description ? (
            <p style={{ maxWidth: 680, color: "var(--pg-dark-muted)", marginBottom: 24 }}>
              {event.description}
            </p>
          ) : null}

          <dl className="pg-info-grid">
            <div className="pg-info">
              <dt>Venue</dt>
              <dd>
                {event.venue ?? "Not given"}
                {event.venueArea ? `, ${event.venueArea}` : ""}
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
              <dt>Price</dt>
              <dd>{event.priceNote ?? "Not given"}</dd>
            </div>
            <div className="pg-info">
              <dt>Accessibility</dt>
              <dd>{event.accessibilityNotes ?? "Not assessed yet"}</dd>
            </div>
            <div className="pg-info">
              <dt>Organiser</dt>
              <dd>
                {event.organiserUrl ? (
                  <a href={event.organiserUrl} rel="noopener noreferrer nofollow" target="_blank">
                    {event.organiserName ?? "Organiser page"}
                  </a>
                ) : (
                  event.organiserName ?? "Not given"
                )}
              </dd>
            </div>
          </dl>

          <section className="pg-section">
            <h2 className="pg-section-title">Who is going</h2>
            <p style={{ color: "var(--pg-dark-muted)", marginBottom: 14 }}>
              {going} going · {interested} interested. Totals only: the app never shows who is going.
            </p>
            {user ? (
              <RsvpButtons slug={event.slug} current={mine?.status ?? null} />
            ) : (
              <p className="pg-cta-row">
                <span>Sign in to RSVP.</span>
                <Link href="/signin" className="pg-btn pg-btn--magenta">
                  Sign in
                </Link>
              </p>
            )}
          </section>

          <div className="pg-actions">
            {event.ticketUrl ? (
              <a
                className="pg-btn pg-btn--magenta"
                href={event.ticketUrl}
                rel="noopener noreferrer nofollow"
                target="_blank"
              >
                Tickets at the organiser
              </a>
            ) : null}
            <a
              className="pg-btn pg-btn--ghost"
              href={`/api/events/${event.slug}/ics`}
              download={`${event.slug}.ics`}
            >
              Add to calendar
            </a>
            <ShareButton title={event.title} />
            <Link href="/events" className="pg-btn pg-btn--ghost">
              Back to the calendar
            </Link>
          </div>

          <p className="pg-note">
            The app does not sell tickets and does not take payment. Ticketing links go to the organiser.
            Emergency help is never paywalled.
          </p>

          <div style={{ marginTop: 20 }}>
            <ReportTarget targetType="event" targetId={event.id} />
          </div>
        </div>
      </section>
    </div>
  );
}
