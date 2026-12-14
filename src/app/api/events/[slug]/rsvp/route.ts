import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const STATUSES = ["GOING", "INTERESTED", "CANCELLED"] as const;
type Status = (typeof STATUSES)[number];

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// A user writes only their own row. Counts are aggregate only; the attendee list is never exposed.
export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const { slug } = await context.params;
    const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
    const status = body?.status as Status;
    if (!STATUSES.includes(status)) {
      return NextResponse.json({ error: "Send status GOING, INTERESTED or CANCELLED." }, { status: 400 });
    }

    const event = await prisma.event.findUnique({
      where: { slug },
      select: { id: true, status: true, capacity: true },
    });
    if (!event || event.status !== "published") {
      return NextResponse.json({ error: "No such event." }, { status: 404 });
    }

    if (status === "GOING") {
      const [going, existing] = await Promise.all([
        prisma.rsvp.count({ where: { eventId: event.id, status: "GOING" } }),
        prisma.rsvp.findUnique({
          where: { userId_eventId: { userId: user.id, eventId: event.id } },
          select: { status: true },
        }),
      ]);
      if (event.capacity !== null && going >= event.capacity && existing?.status !== "GOING") {
        return NextResponse.json({ error: "This event is full." }, { status: 409 });
      }
    }

    const saved = await prisma.rsvp.upsert({
      where: { userId_eventId: { userId: user.id, eventId: event.id } },
      update: { status },
      create: { userId: user.id, eventId: event.id, status },
      select: { status: true, visibility: true },
    });

    return NextResponse.json({ ok: true, ...saved });
  } catch (error) {
    return fail(error);
  }
}
