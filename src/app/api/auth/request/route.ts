import { NextResponse } from "next/server";
import {
  DEMO_SIGNIN_LINKS,
  SIGNIN_TTL_MINUTES,
  createSignInToken,
  normaliseEmail,
} from "@/lib/auth";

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
    const { token } = await createSignInToken(email, {
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    // No email service is connected yet, so the link goes to the server log.
    console.log(`[auth] sign-in link for ${email}: /signin?token=${token}`);

    return NextResponse.json({
      ok: true,
      message: `If that address works, a sign-in link is on its way. It lasts ${SIGNIN_TTL_MINUTES} minutes.`,
      ...(DEMO_SIGNIN_LINKS ? { demoToken: token } : {}),
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
