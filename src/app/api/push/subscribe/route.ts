import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import { hasActivePushConsent } from "@/lib/push";

export const dynamic = "force-dynamic";

const MAX_SUBSCRIPTIONS_PER_USER = 10;

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type IncomingSubscription = {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown } | null;
} | null;

// Save the browser's push subscription for the signed-in user. The user must
// already have the push consent; the consent screen saves it first.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as
      | { subscription?: IncomingSubscription }
      | null;
    const subscription = body?.subscription;
    const endpoint =
      typeof subscription?.endpoint === "string" ? subscription.endpoint.trim() : "";
    const p256dh =
      typeof subscription?.keys?.p256dh === "string" ? subscription.keys.p256dh.trim() : "";
    const auth =
      typeof subscription?.keys?.auth === "string" ? subscription.keys.auth.trim() : "";

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Send the push subscription from the browser." },
        { status: 400 },
      );
    }

    let url: URL;
    try {
      url = new URL(endpoint);
    } catch {
      return NextResponse.json({ error: "The push endpoint is not a valid URL." }, { status: 400 });
    }
    if (url.protocol !== "https:") {
      return NextResponse.json({ error: "The push endpoint must use https." }, { status: 400 });
    }
    if (endpoint.length > 1000 || p256dh.length > 200 || auth.length > 100) {
      return NextResponse.json({ error: "The push subscription is too large." }, { status: 400 });
    }

    if (!(await hasActivePushConsent(user.id))) {
      return NextResponse.json(
        { error: "Turn on push notifications first, so the consent is recorded." },
        { status: 409 },
      );
    }

    const existing = await prisma.pushSubscription.findUnique({
      where: { endpoint },
      select: { id: true },
    });
    const count = await prisma.pushSubscription.count({ where: { userId: user.id } });
    if (!existing && count >= MAX_SUBSCRIPTIONS_PER_USER) {
      return NextResponse.json(
        {
          error: `You can use push on up to ${MAX_SUBSCRIPTIONS_PER_USER} devices. Turn one off first.`,
        },
        { status: 409 },
      );
    }

    const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 300) || null;

    if (existing) {
      await prisma.pushSubscription.update({
        where: { id: existing.id },
        data: { userId: user.id, p256dh, auth, userAgent },
      });
    } else {
      await prisma.pushSubscription.create({
        data: { userId: user.id, endpoint, p256dh, auth, userAgent },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
