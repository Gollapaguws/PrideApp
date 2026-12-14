import { NextResponse } from "next/server";
import { consumeSignInToken, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";

  if (!token) {
    return NextResponse.json({ error: "Paste the link or the code." }, { status: 400 });
  }

  try {
    const session = await consumeSignInToken(token);
    if (!session) {
      return NextResponse.json({ error: "That link is not valid any more. Ask for a new one." }, { status: 400 });
    }

    await setSessionCookie(session.token, session.expiresAt);
    return NextResponse.json({ ok: true, user: { email: session.user.email } });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
