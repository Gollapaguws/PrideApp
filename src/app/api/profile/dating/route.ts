import { NextResponse } from "next/server";
import { AuthError, assertAdultVerified, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Read the dating flags. Adults only: the check is here, on the server.
export async function GET() {
  try {
    const user = await getSessionUser();
    assertAdultVerified(user);

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { datingOptIn: true, adultOptIn: true },
    });

    return NextResponse.json({
      datingOptIn: profile?.datingOptIn ?? false,
      adultOptIn: profile?.adultOptIn ?? false,
    });
  } catch (error) {
    return fail(error);
  }
}

// Write the dating flags. Adults only, same check.
export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    assertAdultVerified(user);

    const body = (await request.json().catch(() => null)) as
      | { datingOptIn?: unknown; adultOptIn?: unknown }
      | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
    }

    const data: { datingOptIn?: boolean; adultOptIn?: boolean } = {};
    if (typeof body.datingOptIn === "boolean") data.datingOptIn = body.datingOptIn;
    if (typeof body.adultOptIn === "boolean") data.adultOptIn = body.adultOptIn;
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Nothing to change." }, { status: 400 });
    }

    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      update: data,
      create: {
        userId: user.id,
        displayName: "New member",
        datingOptIn: data.datingOptIn ?? false,
        adultOptIn: data.adultOptIn ?? false,
      },
      select: { datingOptIn: true, adultOptIn: true },
    });

    return NextResponse.json(profile);
  } catch (error) {
    return fail(error);
  }
}
