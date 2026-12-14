import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const VISIBILITY = ["rooms_only", "public"];
const RSVP_VISIBILITY = ["hidden", "public"];

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// A user changes only their own profile. Identity comes from the session cookie.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as
      | {
          displayName?: unknown;
          pronouns?: unknown;
          bio?: unknown;
          suburb?: unknown;
          visibility?: unknown;
          defaultRsvpVisibility?: unknown;
          showSuburb?: unknown;
          allowRoomInvites?: unknown;
        }
      | null;

    const displayName = text(body?.displayName, 40);
    if (displayName.length < 1) {
      return NextResponse.json({ error: "A display name is needed." }, { status: 400 });
    }

    const visibility = VISIBILITY.includes(String(body?.visibility)) ? String(body?.visibility) : "rooms_only";
    const defaultRsvpVisibility = RSVP_VISIBILITY.includes(String(body?.defaultRsvpVisibility))
      ? String(body?.defaultRsvpVisibility)
      : "hidden";

    const profile = await prisma.profile.update({
      where: { userId: user.id },
      data: {
        displayName,
        pronouns: text(body?.pronouns, 20) || null,
        bio: text(body?.bio, 280) || null,
        suburb: text(body?.suburb, 60) || null,
        visibility,
        defaultRsvpVisibility,
        showSuburb: body?.showSuburb === true,
        allowRoomInvites: body?.allowRoomInvites !== false,
      },
      select: { displayName: true, handle: true },
    });

    return NextResponse.json({ ok: true, profile });
  } catch (error) {
    return fail(error);
  }
}
