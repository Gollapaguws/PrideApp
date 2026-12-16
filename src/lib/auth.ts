import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { hashToken, SESSION_COOKIE } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

/**
 * Passwordless sign-in.
 *
 * 1. The user gives an email. The app makes a one-time token, valid for 15 minutes.
 * 2. The user opens the link with the token. The same row becomes the session,
 *    valid for 30 days, and the cookie is set.
 *
 * No password is ever stored. A token works once: it is replaced when used.
 *
 * Email delivery is not built yet. The token is written to the server log, and the
 * API also returns the link while this is a demo build (see DEMO_SIGNIN_LINKS).
 */

export const SIGNIN_TTL_MINUTES = 15;
export const SESSION_TTL_DAYS = 30;

// Simple rate limit on link requests. It counts Session rows (one is written
// for each link request) in the last window, by email and by IP address.
// No extra table or service is needed.
export const SIGNIN_RATE_LIMIT = {
  windowMinutes: 15,
  perEmail: 5,
  perIp: 20,
} as const;

export const DEMO_SIGNIN_LINKS =
  process.env.NODE_ENV !== "production" || process.env.DEMO_SIGNIN_LINKS === "1";

export function newToken() {
  return randomBytes(32).toString("hex");
}

export function normaliseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 200 || !email.includes("@")) return null;
  return email;
}

/** True when the email or the IP asked for too many links in the window. */
export async function signInRateLimited(email: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - SIGNIN_RATE_LIMIT.windowMinutes * 60 * 1000);
  const [byEmail, byIp] = await Promise.all([
    prisma.session.count({ where: { createdAt: { gte: since }, user: { email } } }),
    ip ? prisma.session.count({ where: { createdAt: { gte: since }, ip } }) : Promise.resolve(0),
  ]);
  return byEmail >= SIGNIN_RATE_LIMIT.perEmail || (ip !== null && byIp >= SIGNIN_RATE_LIMIT.perIp);
}

export async function createSignInToken(email: string, meta: { ip?: string; userAgent?: string }) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SIGNIN_TTL_MINUTES * 60 * 1000);

  // Create the account on first sign-in. There is nothing to confirm yet beyond the link itself.
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email },
    select: { id: true, email: true, role: true },
  });

  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    },
  });

  return { token, expiresAt, user };
}

export async function consumeSignInToken(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      user: { select: { id: true, email: true, status: true, deletedAt: true } },
    },
  });

  if (!session) return null;
  if (session.expiresAt <= new Date()) return null;
  if (session.user.status !== "active" || session.user.deletedAt) return null;

  // The token is replaced on use, so the emailed link works once.
  const freshToken = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.update({
    where: { id: session.id },
    data: { tokenHash: hashToken(freshToken), expiresAt },
  });

  return { token: freshToken, expiresAt, user: session.user };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
