import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import {
  eventSlugBase,
  parseEventSubmission,
  EVENT_SUBMIT_LIMITS,
} from "@/lib/event-submit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

async function uniqueSlug(base: string) {
  for (let n = 1; n <= 50; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const existing = await prisma.event.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// Suggest an event. It is saved as a draft, never a sample, and stays hidden
// from the calendar until an admin reviews and publishes it.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const row = await prisma.user.findUnique({
      where: { id: user.id },
      select: { is18Plus: true, profile: { select: { displayName: true } } },
    });
    if (!row?.is18Plus) {
      throw new AuthError(403, "Confirm you are 18+ before you suggest an event.");
    }

    const body = await request.json().catch(() => null);
    const rawTitle =
      body && typeof (body as { title?: unknown }).title === "string"
        ? ((body as { title: string }).title || "").trim()
        : "";
    if (rawTitle.length < 2) {
      return NextResponse.json({ error: "Give a title of 2 to 140 characters." }, { status: 400 });
    }

    const slug = await uniqueSlug(eventSlugBase(rawTitle));
    const parsed = parseEventSubmission(body, slug);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const fields = parsed.value;

    // Keep submissions small: a daily cap per person.
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await prisma.event.count({
      where: { organiserUserId: user.id, createdAt: { gte: since } },
    });
    if (recent >= EVENT_SUBMIT_LIMITS.perDay) {
      return NextResponse.json(
        { error: "You reached the limit of events you can suggest today. Try again tomorrow." },
        { status: 429 },
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          ...fields,
          status: "draft",
          isSample: false,
          organiserUserId: user.id,
          organiserName: fields.organiserName || row.profile?.displayName?.trim() || null,
        },
        select: { id: true, slug: true, title: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "event.submitted",
          entity: "Event",
          entityId: event.id,
          after: {
            slug: event.slug,
            title: event.title,
            startsAt: fields.startsAt.toISOString(),
            ticketMode: fields.ticketMode,
          },
        },
      });

      return event;
    });

    return NextResponse.json(
      {
        ok: true,
        slug: created.slug,
        message:
          "Thanks. An admin will review this event before it shows on the calendar. The app does not sell tickets.",
      },
      { status: 201 },
    );
  } catch (error) {
    return fail(error);
  }
}
