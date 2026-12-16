/**
 * Rooms.
 *
 * Rooms are the only place where people talk in the pilot. There are no DMs:
 * every message row needs a roomId.
 *
 * To enter a room a person must be signed in and must have said they are 18+
 * at signup. That is an attestation, not an ID check.
 */

import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_MESSAGES_PER_HOUR = 60;
export const PAGE_SIZE = 50;

export const ROOM_RULES = [
  "Be kind. No harassment, hate speech or threats.",
  "No phone numbers, home addresses or ID numbers. Keep it to your handle.",
  "No selling, no adverts and no fundraising.",
  "Messages stay in the room. Do not copy them out.",
];

export type Viewer =
  | { state: "anon" }
  | { state: "attest" }
  | { state: "ok"; user: { id: string; role: string; mutedUntil: Date | null }; displayName: string };

export async function getRoomViewer(): Promise<Viewer> {
  const user = await getSessionUser();
  if (!user) return { state: "anon" };

  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { is18Plus: true, mutedUntil: true, profile: { select: { displayName: true } } },
  });
  if (!row?.is18Plus) return { state: "attest" };

  return {
    state: "ok",
    user: { id: user.id, role: user.role, mutedUntil: row.mutedUntil },
    displayName: row.profile?.displayName?.trim() || "Member",
  };
}

export type PublicMessage = {
  id: string;
  body: string;
  createdAt: string;
  deleted: boolean;
  mine: boolean;
  author: string;
  authorId: string;
};

export const messageSelect = {
  id: true,
  body: true,
  createdAt: true,
  deletedAt: true,
  userId: true,
  user: { select: { profile: { select: { displayName: true } } } },
} as const;

type MessageRow = {
  id: string;
  body: string;
  createdAt: Date;
  deletedAt: Date | null;
  userId: string;
  user: { profile: { displayName: string } | null } | null;
};

export function toPublicMessage(row: MessageRow, viewerId: string): PublicMessage {
  const deleted = row.deletedAt !== null;
  return {
    id: row.id,
    body: deleted ? "[removed]" : row.body,
    createdAt: row.createdAt.toISOString(),
    deleted,
    mine: row.userId === viewerId,
    author: row.user?.profile?.displayName?.trim() || "Member",
    authorId: row.userId,
  };
}
