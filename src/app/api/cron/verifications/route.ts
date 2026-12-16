import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { expireVerifications } from "@/lib/verification-expiry";

export const dynamic = "force-dynamic";

function secretMatches(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Called by the server cron once a day. Drops trust labels whose last passed
// verification check has passed its valid-until date, and emails the owner
// when there is an active owner email. Needs CRON_SECRET.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) {
    return NextResponse.json({ error: "Cron is not set up." }, { status: 503 });
  }

  const given = request.headers.get("x-cron-secret") ?? "";
  if (!secretMatches(given, secret)) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }

  try {
    const summary = await expireVerifications();
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
