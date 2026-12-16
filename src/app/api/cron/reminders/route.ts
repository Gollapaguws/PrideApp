import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { pushConfigured, sendRsvpReminders } from "@/lib/push";

export const dynamic = "force-dynamic";

function secretMatches(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Called by the server cron every 15 minutes. Sends one reminder per GOING
// RSVP in the 24 hours before the event starts. Needs the CRON_SECRET header.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) {
    return NextResponse.json({ error: "Cron is not set up." }, { status: 503 });
  }

  const given = request.headers.get("x-cron-secret") ?? "";
  if (!secretMatches(given, secret)) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }

  if (!pushConfigured()) {
    return NextResponse.json({ ok: true, configured: false, checked: 0, sent: 0 });
  }

  try {
    const result = await sendRsvpReminders();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
