/**
 * Reports and blocks.
 *
 * A block is a private choice: it hides the other person's messages from you
 * and your messages from them. It never tells the other person.
 * A report goes to the moderator queue only. No one else sees it.
 */

import { prisma } from "@/lib/prisma";

export const REPORT_REASONS = {
  harassment: "Harassment or threats",
  hate: "Hate speech",
  spam: "Spam or selling",
  safety: "Safety risk or doxxing",
  under_18: "Someone appears to be under 18",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export const REPORT_TARGET_TYPES = [
  "message",
  "user",
  "listing",
  "event",
  "connect_profile",
  "connect_message",
] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const MAX_REPORT_DETAIL = 500;

/** Reports that need same-day review. */
export function isUrgentReport(reason: string): boolean {
  return reason === "under_18";
}

/** Report targets that belong to Pride Connect. */
export function isConnectReportTarget(targetType: string): boolean {
  return targetType === "connect_profile" || targetType === "connect_message";
}

/** User ids blocked in either direction, so each side stops seeing the other. */
export async function getBlockedIds(userId: string): Promise<string[]> {
  const rows = await prisma.relationship.findMany({
    where: {
      kind: "BLOCK",
      state: "active",
      OR: [{ fromUserId: userId }, { toUserId: userId }],
    },
    select: { fromUserId: true, toUserId: true },
  });
  const ids = new Set<string>();
  for (const row of rows) {
    ids.add(row.fromUserId === userId ? row.toUserId : row.fromUserId);
  }
  return [...ids];
}

export const MUTE_HOURS = [1, 24, 168] as const;

export function isMuted(mutedUntil: Date | null | undefined, now = new Date()): boolean {
  return Boolean(mutedUntil && mutedUntil > now);
}

export function muteLabel(mutedUntil: Date | null | undefined): string {
  if (!mutedUntil) return "";
  const text = new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Johannesburg",
  }).format(mutedUntil);
  return `${text} SAST`;
}
