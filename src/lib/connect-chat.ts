/**
 * Shared plumbing for a Pride Connect chat thread.
 *
 * A message is text, a photo or a voice note, and only ever lives inside a
 * match. Photos and voice files go to the private Connect volume and are served
 * only through an authorised route. Nothing here stores a location.
 */

import type { Prisma } from "@prisma/client";
import { CONNECT_CLOSED_MESSAGE, CONNECT_LIMITS } from "@/lib/connect";
import { getBlockedIds } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

export const CHAT_LIMITS = {
  photoBytes: CONNECT_LIMITS.photoBytes,
  voiceBytes: 2 * 1024 * 1024,
  voiceSeconds: 60,
  // A typing row older than this is ignored.
  typingFreshMs: 6000,
  // How often the live stream checks for new messages.
  tickMs: 1200,
} as const;

export type ChatMessageKind = "text" | "photo" | "voice";

export type ChatMessage = {
  id: string;
  kind: ChatMessageKind;
  body: string;
  mine: boolean;
  createdAt: string;
  removed: boolean;
  media: { url: string; mime: string; durationMs: number | null } | null;
  read: boolean;
};

export const chatMessageSelect = {
  id: true,
  matchId: true,
  senderId: true,
  kind: true,
  body: true,
  mediaPath: true,
  mediaMime: true,
  durationMs: true,
  readAt: true,
  createdAt: true,
  removedAt: true,
} satisfies Prisma.ConnectMessageSelect;

type ChatMessageRow = Prisma.ConnectMessageGetPayload<{ select: typeof chatMessageSelect }>;

export function serialiseChatMessage(row: ChatMessageRow, me: string): ChatMessage {
  const removed = Boolean(row.removedAt);
  const kind = (removed ? "text" : row.kind) as ChatMessageKind;
  return {
    id: row.id,
    kind,
    body: removed ? "[removed]" : row.body,
    mine: row.senderId === me,
    createdAt: row.createdAt.toISOString(),
    removed,
    media:
      !removed && row.mediaPath && kind !== "text"
        ? {
            url: `/api/connect/matches/${encodeURIComponent(row.matchId)}/media/${encodeURIComponent(row.id)}`,
            mime: row.mediaMime ?? "application/octet-stream",
            durationMs: row.durationMs ?? null,
          }
        : null,
    read: Boolean(row.readAt),
  };
}

export function partnerOf(match: { userAId: string; userBId: string }, me: string) {
  return match.userAId === me ? match.userBId : match.userAId;
}

type ChatError = { error: string; status: number };

/**
 * The guard every chat route shares: my match, still open, and the other
 * person not blocked in either direction.
 */
export async function openChat(
  matchId: string,
  userId: string,
): Promise<{ match: { id: string; userAId: string; userBId: string }; partnerId: string } | ChatError> {
  const match = await prisma.connectMatch.findUnique({
    where: { id: matchId },
    select: { id: true, userAId: true, userBId: true, closedAt: true },
  });
  if (!match) return { error: "No such chat.", status: 404 };
  if (match.userAId !== userId && match.userBId !== userId) {
    return { error: "No such chat.", status: 404 };
  }
  if (match.closedAt) return { error: CONNECT_CLOSED_MESSAGE, status: 403 };

  const partnerId = partnerOf(match, userId);
  const blockedIds = await getBlockedIds(userId);
  if (blockedIds.includes(partnerId)) return { error: "No such chat.", status: 404 };

  return { match, partnerId };
}

/**
 * Slow mode and the daily caps, counted over text, photos and voice notes
 * together. Returns null when the send may go ahead.
 */
export async function sendLimitError(
  matchId: string,
  userId: string,
): Promise<(ChatError & { retryAfter?: number }) | null> {
  const now = Date.now();
  const minuteAgo = new Date(now - 60 * 1000);
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);

  const [sentInMatch, lastInMatch, lastMinute, lastDay] = await Promise.all([
    prisma.connectMessage.count({ where: { matchId, senderId: userId } }),
    prisma.connectMessage.findFirst({
      where: { matchId, senderId: userId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.connectMessage.count({ where: { senderId: userId, createdAt: { gte: minuteAgo } } }),
    prisma.connectMessage.count({ where: { senderId: userId, createdAt: { gte: dayAgo } } }),
  ]);

  if (sentInMatch >= CONNECT_LIMITS.freeMessagesPerMatch && lastInMatch) {
    const waitMs = lastInMatch.createdAt.getTime() + CONNECT_LIMITS.slowModeSeconds * 1000 - now;
    if (waitMs > 0) {
      const wait = Math.ceil(waitMs / 1000);
      return {
        error: `Slow mode: wait ${wait} more ${wait === 1 ? "second" : "seconds"}.`,
        status: 429,
        retryAfter: wait,
      };
    }
  }

  if (lastMinute >= CONNECT_LIMITS.messagesPerMinute) {
    return {
      error: `You reached the limit of ${CONNECT_LIMITS.messagesPerMinute} messages a minute.`,
      status: 429,
    };
  }
  if (lastDay >= CONNECT_LIMITS.messagesPerDay) {
    return {
      error: `You reached the limit of ${CONNECT_LIMITS.messagesPerDay} messages a day.`,
      status: 429,
    };
  }
  return null;
}

/** The other person's messages are marked read while my chat is open. */
export async function markChatRead(matchId: string, partnerId: string): Promise<void> {
  await prisma.connectMessage.updateMany({
    where: { matchId, senderId: partnerId, readAt: null },
    data: { readAt: new Date() },
  });
}

/** When the other person last read one of my messages, or null. */
export async function myReadUpTo(matchId: string, me: string): Promise<string | null> {
  const row = await prisma.connectMessage.findFirst({
    where: { matchId, senderId: me, readAt: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return row?.createdAt.toISOString() ?? null;
}

/** True while the other person is typing in this chat. */
export async function isPartnerTyping(matchId: string, partnerId: string): Promise<boolean> {
  const row = await prisma.connectTyping.findUnique({
    where: { matchId_userId: { matchId, userId: partnerId } },
    select: { updatedAt: true },
  });
  return Boolean(row && row.updatedAt.getTime() > Date.now() - CHAT_LIMITS.typingFreshMs);
}

/**
 * Voice notes arrive as Ogg, WebM or MP4/M4A depending on the browser. The
 * container is read from the first bytes; the declared type is not trusted.
 */
export function sniffAudio(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes.length < 12) return null;
  // Ogg: "OggS"
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
    return { mime: "audio/ogg", ext: "ogg" };
  }
  // WebM / Matroska: EBML header
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { mime: "audio/webm", ext: "webm" };
  }
  // MP4 family: "ftyp" box, audio brands only
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (["M4A ", "mp42", "isom", "iso5", "dash"].includes(brand)) {
      return { mime: "audio/mp4", ext: "m4a" };
    }
  }
  return null;
}
