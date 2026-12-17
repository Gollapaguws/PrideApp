import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const SITE = "https://prideapp.site";

/** Escape text for an iCalendar TEXT value (RFC 5545). */
function icsText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** UTC timestamp in iCalendar form: 20261218T170000Z */
function icsDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

/** Download a calendar file for one published event. Free; no ticket or payment. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      venueArea: true,
      status: true,
    },
  });

  if (!event || event.status !== "published") {
    return new Response("Not found", { status: 404 });
  }

  const end = event.endsAt ?? new Date(event.startsAt.getTime() + 60 * 60 * 1000);
  const location = [event.venue, event.venueArea].filter(Boolean).join(", ");
  const url = `${SITE}/events/${event.slug}`;
  const description = [event.summary, `Details: ${url}`].filter(Boolean).join("\n\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PrideApp.Site//Events//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${event.id}@prideapp.site`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(event.startsAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(event.title)}`,
    location ? `LOCATION:${icsText(location)}` : null,
    description ? `DESCRIPTION:${icsText(description)}` : null,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((line): line is string => line !== null);

  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
