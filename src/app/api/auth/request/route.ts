import { NextResponse } from "next/server";
import {
  DEMO_SIGNIN_LINKS,
  SIGNIN_TTL_MINUTES,
  createSignInToken,
  normaliseEmail,
  signInRateLimited,
} from "@/lib/auth";
import { isMailConfigured, sendMail, signInMail, siteUrl } from "@/lib/mail";

export const dynamic = "force-dynamic";

// Ask for a sign-in link. The answer is the same for every email, so the route
// cannot be used to find out who has an account.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = normaliseEmail(body?.email);

  if (!email) {
    return NextResponse.json({ error: "Enter an email address." }, { status: 400 });
  }

  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;

    if (await signInRateLimited(email, ip)) {
      return NextResponse.json(
        {
          error: `Too many sign-in requests. Wait ${SIGNIN_TTL_MINUTES} minutes and try again.`,
        },
        { status: 429 },
      );
    }

    const { token } = await createSignInToken(email, {
      ip: ip ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    const link = `${siteUrl()}/signin?token=${token}`;

    if (isMailConfigured()) {
      try {
        await sendMail({ to: email, ...signInMail(link, SIGNIN_TTL_MINUTES) });
        console.log(`[auth] sign-in link sent to ${email}`);
        return NextResponse.json({
          ok: true,
          message: `If that address works, a sign-in link is on its way. It lasts ${SIGNIN_TTL_MINUTES} minutes.`,
        });
      } catch (error) {
        // The token stays valid, so asking again is safe: the old link just expires.
        console.error("[auth] mail send failed", error);
        return NextResponse.json(
          { error: "The email could not be sent. Try again in a moment." },
          { status: 503 },
        );
      }
    }

    // No email service is connected yet, so the link goes to the server log.
    console.log(`[auth] sign-in link for ${email}: /signin?token=${token}`);

    return NextResponse.json({
      ok: true,
      message: `Email delivery is not connected. The link shows below. It lasts ${SIGNIN_TTL_MINUTES} minutes.`,
      ...(DEMO_SIGNIN_LINKS ? { demoToken: token } : {}),
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
