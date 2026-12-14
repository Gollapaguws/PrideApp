import { AuthError, getSessionUser, type SessionUser } from "@/lib/age-gate";

/**
 * Admin guard. Only a signed-in ADMIN may change a trust label or an age check.
 * The check runs on the server for every request.
 */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError(401, "Sign in first.");
  if (user.role !== "ADMIN") throw new AuthError(403, "Only an admin may do this.");
  return user;
}

export function requireReason(value: unknown, minimum = 5): string {
  const reason = typeof value === "string" ? value.trim() : "";
  if (reason.length < minimum) {
    throw new AuthError(400, `Give a reason of at least ${minimum} characters.`);
  }
  return reason;
}
