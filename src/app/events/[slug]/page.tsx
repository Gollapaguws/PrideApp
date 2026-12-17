import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import { dayLabel, timeLabel } from "@/lib/dates";
import RsvpButtons from "./rsvp-buttons";
import ReportTarget from "@/components/report-target";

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

  return (
    <article className="wrap space-y-6 py-10">
      <nav className="text-sm muted">
        <Link href="/events" className="underline">
          What&apos;s on
        </Link>
        {event.category ? ` / ${event.category}` : ""}
      </nav>

      {event.isSample ? (
        <p className="panel border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Sample data. This event is invented for testing and is not a real event.
        </p>
      ) : null}

      <header className="space-y-2">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">{event.title}</h1>
        <p className="text-[var(--cyan)]">
          {dayLabel(event.startsAt)} · {timeLabel(event.startsAt)}
          {event.endsAt ? `–${timeLabel(event.endsAt)}` : ""}
        </p>
        <p className="muted max-w-2xl">{event.summary}</p>
        <div className="flex flex-wrap gap-2">
          {event.tags.map((tag) => (
            <span key={tag} className="chip py-0.5 text-xs">
              {TAG_LABELS[tag] ?? tag}
            </span>
          ))}
        </div>
      </header>

      <p className="max-w-2xl muted">{event.description}</p>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="panel p-4">
          <dt className="tag mb-1">Venue</dt>
          <dd className="m-0">
            {event.venue ?? "Not given"}
            {event.venueArea ? `, ${event.venueArea}` : ""}
          </dd>
        </div>
        <div className="panel p-4">
          <dt className="tag mb-1">Price</dt>
          <dd className="m-0">{event.priceNote ?? "Not given"}</dd>
        </div>
        <div className="panel p-4">
          <dt className="tag mb-1">Accessibility</dt>
          <dd className="m-0">{event.accessibilityNotes ?? "Not assessed yet"}</dd>
        </div>
        <div className="panel p-4">
          <dt className="tag mb-1">Organiser</dt>
          <dd className="m-0">
            {event.organiserUrl ? (
              <a className="underline" href={event.organiserUrl} rel="noopener noreferrer nofollow" target="_blank">
                {event.organiserName ?? "Organiser page"}
              </a>
            ) : (
              event.organiserName ?? "Not given"
            )}
          </dd>
        </div>
      </dl>

      <section className="space-y-3">
        <h2 className="text-xl">Who is going</h2>
        <p className="muted">
          {going} going · {interested} interested. Totals only: the app never shows who is going.
        </p>
        {user ? (
          <RsvpButtons slug={event.slug} current={mine?.status ?? null} />
        ) : (
          <p className="panel p-4 text-sm">
            <Link href="/signin" className="underline">
              Sign in
            </Link>{" "}
            to RSVP.
          </p>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        {event.ticketUrl ? (
          <a className="btn-solid" href={event.ticketUrl} rel="noopener noreferrer nofollow" target="_blank">
            Tickets at the organiser
          </a>
        ) : null}
        <Link href="/events" className="btn">
          Back to the calendar
        </Link>
      </div>

      <p className="max-w-2xl text-xs faint">
        The app does not sell tickets and does not take payment. Ticketing links go to the organiser.
        Emergency help is never paywalled.
      </p>

      <ReportTarget targetType="event" targetId={event.id} />
    </article>
  );
}
