import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

/**
 * Adult-only gate.
 *
 * Dating and matching are for adults only. The check runs on the server, so a
 * client cannot switch it off. Without user.ageVerifiedAt set by an admin or by a
 * passed identity check, dating fields are neither returned nor written.
 */

export const SESSION_COOKIE = "wp_session";
export const ADULT_ONLY_MESSAGE = "Dating is only for adults who passed the age check.";

export class AuthError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export type SessionUser = {
  id: string;
  ageVerifiedAt: Date | null;
  role: string;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      expiresAt: true,
      user: { select: { id: true, ageVerifiedAt: true, role: true, status: true, deletedAt: true } },
    },
  });

  if (!session || session.expiresAt <= new Date()) return null;
  if (session.user.status !== "active" || session.user.deletedAt) return null;

  return { id: session.user.id, ageVerifiedAt: session.user.ageVerifiedAt, role: session.user.role };
}

export function isAdultVerified(user: Pick<SessionUser, "ageVerifiedAt"> | null): boolean {
  return Boolean(user?.ageVerifiedAt);
}

export function assertAdultVerified(user: SessionUser | null): asserts user is SessionUser {
  if (!user) {
    throw new AuthError(401, "Sign in first.");
  }
  if (!user.ageVerifiedAt) {
    throw new AuthError(403, ADULT_ONLY_MESSAGE);
  }
}

export type DatingFields = { datingOptIn: boolean; adultOptIn: boolean };

/** Returns the dating fields, or null when the viewer did not pass the age check. */
export function datingFieldsFor(
  user: SessionUser | null,
  profile: DatingFields | null,
): DatingFields | null {
  if (!isAdultVerified(user) || !profile) return null;
  return { datingOptIn: profile.datingOptIn, adultOptIn: profile.adultOptIn };
}
