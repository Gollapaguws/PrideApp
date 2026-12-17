/**
 * Identity and age check.
 *
 * A user sends a live selfie (three frames taken after a random prompt) and a
 * photo of an ID document. An admin compares the ID photo with the selfie,
 * reads the date of birth and records a decision. The images are private and
 * are deleted as soon as the decision is saved. The ID number and the date of
 * birth are never stored.
 *
 * A passed check sets User.ageVerifiedAt. That is what canEnterRoom() reads for
 * age-restricted rooms.
 */

import { randomInt } from "node:crypto";
import { deleteAgeCheckFile } from "@/lib/age-check-media";
import { CONSENT_TEXT, POLICY_VERSION } from "@/lib/consent";
import { prisma } from "@/lib/prisma";

export const AGE_CHECK_CHALLENGES = [
  "Turn your head slowly to the left, then to the right.",
  "Blink twice, then smile at the camera.",
  "Turn your head slowly to the right, then look at the camera.",
  "Touch your chin with one hand, then look at the camera.",
] as const;

export const AGE_CHECK_FILE_KINDS = ["SELFIE", "ID_FRONT", "ID_BACK"] as const;
export type AgeCheckFileKind = (typeof AGE_CHECK_FILE_KINDS)[number];

export const AGE_CHECK_LIMITS = {
  triesPerDay: 3,
  pendingHours: 24,
  partialPendingHours: 2,
  reasonMin: 5,
} as const;

export const AGE_CHECK_TEXT =
  "I agree that PrideApp.Site may take three live selfie photos and a photo of my ID document, and that an admin may look at them to confirm my identity and that I am 18 or older. The photos are deleted after the decision. My ID number and date of birth are not stored.";

export const AGE_RESTRICTED_MESSAGE =
  "This room is only for adults who passed the identity and age check. Pass the check in More to enter.";

export function pickChallenge(): string {
  return AGE_CHECK_CHALLENGES[randomInt(AGE_CHECK_CHALLENGES.length)];
}

/** True when the user gave the separate age-check consent. */
export async function hasAgeCheckConsent(userId: string): Promise<boolean> {
  const row = await prisma.consent.findFirst({
    where: { userId, kind: "age_check", grantedAt: { not: null }, revokedAt: null },
    select: { id: true },
  });
  return Boolean(row);
}

/** Record the separate age-check consent once, at the moment of upload. */
export async function ensureAgeCheckConsent(userId: string, source: string): Promise<void> {
  if (await hasAgeCheckConsent(userId)) return;
  await prisma.consent.create({
    data: {
      userId,
      kind: "age_check",
      version: POLICY_VERSION,
      grantedAt: new Date(),
      source,
    },
  });
}

/** Delete media files from disk. Used after a decision and when a pending check goes stale. */
export async function deleteCheckFiles(files: { path: string }[]): Promise<void> {
  await Promise.all(files.map((file) => deleteAgeCheckFile(file.path)));
}

export const AGE_CHECK_CONSENT_TEXT = CONSENT_TEXT.age_check;
