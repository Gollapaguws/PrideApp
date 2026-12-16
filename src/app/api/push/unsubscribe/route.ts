import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Remove one device's push subscription for the signed-in user.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
    if (!endpoint) {
      return NextResponse.json({ error: "Send the push endpoint to remove." }, { status: 400 });
    }

    await prisma.pushSubscription.deleteMany({
      where: { userId: user.id, endpoint },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
