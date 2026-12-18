/**
 * Pride Connect: verified-adult dating.
 *
 * Off unless CONNECT_ENABLED=1. While the flag is 0, every Connect page and
 * API route returns 404 and no link shows in the app.
 *
 * Access needs all of these, checked on the server:
 * 1. A signed-in account, not suspended or deleted.
 * 2. A passed identity and age check (User.ageVerifiedAt).
 * 3. Active Pride+ time (User.pridePlusUntil). Pride Connect is part of Pride+.
 *    There is no payment here and no paid visibility.
 * 4. An open, separate `dating` consent.
 *
 * Areas come from a fixed list. No coordinates, no GPS, no distance, no age
 * number and no "last active" are stored or shown.
 */

import type { Prisma } from "@prisma/client";
import { ADULT_ONLY_MESSAGE, AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const CONNECT_NAME = "Pride Connect";

export function connectEnabled(): boolean {
  return process.env.CONNECT_ENABLED === "1";
}

export const CONNECT_PLUS_MESSAGE =
  "Pride Connect is part of Pride+. Your Pride+ membership is not active.";
export const CONNECT_CONSENT_MESSAGE =
  "Give dating consent in Pride Connect before you go further.";
export const CONNECT_CLOSED_MESSAGE = "This chat is closed.";
export const CONNECT_PENDING_MESSAGE =
  "Your adult check is waiting for an admin. The chat opens only after an admin approves it.";

export const CONNECT_AREAS = [
  "Cape Town",
  "Johannesburg",
  "Durban",
  "Pretoria",
  "Gaborone",
  "Windhoek",
  "Maputo",
  "Harare",
  "Lusaka",
  "Nairobi",
  "Kampala",
  "Kigali",
  "Lagos",
  "Accra",
  "Abidjan",
  "Dakar",
  "Cairo",
  "Casablanca",
  "London",
  "Manchester",
  "Birmingham",
  "Glasgow",
  "Dublin",
  "Paris",
  "Brussels",
  "Amsterdam",
  "Berlin",
  "Hamburg",
  "Munich",
  "Zurich",
  "Vienna",
  "Madrid",
  "Barcelona",
  "Lisbon",
  "Rome",
  "Milan",
  "Athens",
  "Istanbul",
  "Warsaw",
  "Prague",
  "Budapest",
  "Stockholm",
  "Oslo",
  "Copenhagen",
  "Helsinki",
  "Tel Aviv",
  "Dubai",
  "Abu Dhabi",
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Bangkok",
  "Singapore",
  "Kuala Lumpur",
  "Jakarta",
  "Manila",
  "Hong Kong",
  "Taipei",
  "Seoul",
  "Tokyo",
  "Osaka",
  "Sydney",
  "Melbourne",
  "Brisbane",
  "Perth",
  "Auckland",
  "Wellington",
  "New York",
  "Los Angeles",
  "San Francisco",
  "Chicago",
  "Austin",
  "Miami",
  "Toronto",
  "Vancouver",
  "Montreal",
  "Mexico City",
  "São Paulo",
  "Rio de Janeiro",
  "Buenos Aires",
  "Santiago",
  "Bogotá",
  "Lima",
  "Elsewhere",
] as const;

export const CONNECT_TAGS = [
  "Coffee",
  "Night out",
  "Dancing",
  "Live music",
  "Art and museums",
  "Movies",
  "Foodie",
  "Gym and fitness",
  "Hiking and outdoors",
  "Beach",
  "Gaming",
  "Books",
  "Travel",
  "Pets",
  "Pride events",
  "Volunteering",
  "Quiet nights in",
  "Chatting first",
] as const;

export const CONNECT_RELATIONSHIP_STYLES = [
  "Monogamous",
  "Open relationship",
  "Polyamorous",
  "Figuring it out",
  "Prefer not to say",
] as const;

export const CONNECT_PROMPTS = [
  "A perfect first date is…",
  "Ask me about…",
] as const;

export const CONNECT_LIMITS = {
  nameMin: 2,
  nameMax: 30,
  bioMax: 280,
  promptMax: 140,
  tagsMax: 6,
  photosMax: 3,
  photoBytes: 5 * 1024 * 1024,
  messageMax: 1000,
  interestPerHour: 10,
  interestPerDay: 50,
  freeMessagesPerMatch: 5,
  slowModeSeconds: 30,
  messagesPerMinute: 20,
  messagesPerDay: 200,
  editsPerDay: 10,
  pridePlusDays: 30,
} as const;

export function isConnectArea(value: unknown): value is string {
  return typeof value === "string" && (CONNECT_AREAS as readonly string[]).includes(value);
}

export function isConnectTag(value: unknown): value is string {
  return typeof value === "string" && (CONNECT_TAGS as readonly string[]).includes(value);
}

export function isConnectStyle(value: unknown): value is string {
  return (
    typeof value === "string" &&
    (CONNECT_RELATIONSHIP_STYLES as readonly string[]).includes(value)
  );
}

/** True when a user row meets every condition to show in Discover or chat. */
export function activeMemberWhere(now = new Date()): Prisma.UserWhereInput {
  return {
    status: "active",
    deletedAt: null,
    ageVerifiedAt: { not: null },
    pridePlusUntil: { gt: now },
    consents: {
      some: { kind: "dating", grantedAt: { not: null }, revokedAt: null },
    },
  };
}

/** The one condition for a profile to show in Discover. */
export function visibleProfileWhere(now = new Date()): Prisma.ConnectProfileWhereInput {
  return {
    isVisible: true,
    closedAt: null,
    hiddenByAdmin: false,
    photos: { some: {} },
    user: activeMemberWhere(now),
  };
}

/** Address of the open dating consent row, or null. */
export async function datingConsentId(userId: string): Promise<string | null> {
  const row = await prisma.consent.findFirst({
    where: { userId, kind: "dating", grantedAt: { not: null }, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return row?.id ?? null;
}

/** True when the other person still meets every condition to hold a chat. */
export async function isActiveConnectMember(userId: string, now = new Date()): Promise<boolean> {
  const row = await prisma.user.findFirst({
    where: { id: userId, ...activeMemberWhere(now) },
    select: { id: true },
  });
  return Boolean(row);
}

export type ConnectUser = { id: string; role: string };

export type ConnectAccess =
  | { state: "anon" }
  | { state: "age" }
  | { state: "pending" }
  | { state: "plus" }
  | { state: "consent" }
  | { state: "ok"; user: ConnectUser };

/**
 * Where a viewer stands on the Pride Connect gate. Runs on the server.
 *
 * Nobody starts with access, not even a registered account: the only way in is
 * an age check that an admin approved. A check that is still waiting shows the
 * pending step, so the member knows an admin has not decided yet.
 */
export async function getConnectAccess(): Promise<ConnectAccess> {
  const session = await getSessionUser();
  if (!session) return { state: "anon" };
  if (!session.ageVerifiedAt) {
    const waiting = await prisma.ageCheck.count({
      where: { userId: session.id, state: "PENDING", files: { some: {} } },
    });
    return { state: waiting > 0 ? "pending" : "age" };
  }

  const row = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      role: true,
      pridePlusUntil: true,
      consents: {
        where: { kind: "dating", grantedAt: { not: null }, revokedAt: null },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!row) return { state: "anon" };
  if (!row.pridePlusUntil || row.pridePlusUntil <= new Date()) return { state: "plus" };
  if (row.consents.length === 0) return { state: "consent" };
  return { state: "ok", user: { id: session.id, role: row.role } };
}

/** The single server guard for Connect API routes. Throws AuthError otherwise. */
export async function requireConnectUser(): Promise<ConnectUser> {
  const access = await getConnectAccess();
  if (access.state === "ok") return access.user;
  if (access.state === "anon") throw new AuthError(401, "Sign in first.");
  if (access.state === "age") throw new AuthError(403, ADULT_ONLY_MESSAGE);
  if (access.state === "pending") throw new AuthError(403, CONNECT_PENDING_MESSAGE);
  if (access.state === "plus") throw new AuthError(403, CONNECT_PLUS_MESSAGE);
  throw new AuthError(403, CONNECT_CONSENT_MESSAGE);
}

/** Sorted pair for ConnectMatch, so the same two people map to one row. */
export function sortedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

/** Audit actions that count toward the 10-per-day profile edit limit. */
export const CONNECT_EDIT_ACTIONS = [
  "connect.profile_saved",
  "connect.photo_added",
  "connect.photo_removed",
];

/** True when the user reached 10 profile or photo changes in the last 24 hours. */
export async function connectEditLimitReached(userId: string): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const count = await prisma.auditLog.count({
    where: { actorId: userId, action: { in: CONNECT_EDIT_ACTIONS }, createdAt: { gte: since } },
  });
  return count >= CONNECT_LIMITS.editsPerDay;
}

export const connectProfileCardSelect = {
  id: true,
  userId: true,
  displayName: true,
  area: true,
  tags: true,
  bio: true,
  relationshipStyle: true,
  prompt1: true,
  prompt2: true,
  isVisible: true,
  hiddenByAdmin: true,
  closedAt: true,
  createdAt: true,
  updatedAt: true,
  photos: { orderBy: { sortOrder: "asc" as const }, select: { id: true, sortOrder: true } },
} as const;
