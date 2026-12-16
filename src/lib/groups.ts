/**
 * Country groups.
 *
 * A group is a country room with no talk. A person can join or leave a group,
 * and sees only the total member count. There is no member list, no attendance
 * list and no group chat in the pilot.
 *
 * To join a group a person must be signed in and must have said they are 18+
 * at signup. That is the same check as rooms: an attestation, not an ID check.
 */

import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export type GroupViewer = { state: "anon" } | { state: "attest" } | { state: "ok"; userId: string };

export async function getGroupViewer(): Promise<GroupViewer> {
  const user = await getSessionUser();
  if (!user) return { state: "anon" };

  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { is18Plus: true },
  });
  if (!row?.is18Plus) return { state: "attest" };

  return { state: "ok", userId: user.id };
}
