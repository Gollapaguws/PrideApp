/**
 * Verification expiry.
 *
 * A passed check can carry a valid-until date. When the last valid passed
 * check on a labelled listing runs out, the label drops to UNVERIFIED, an
 * audit row and a moderation row are written (no admin actor), and the owner
 * gets an email asking for a fresh check when an active owner email exists.
 *
 * Labels with no passed check on file (for example a manual community
 * supporter label) are left alone.
 */

import { isMailConfigured, sendMail, siteUrl } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

type TrustLabel = "VERIFIED_OWNED" | "VERIFIED_FRIENDLY" | "COMMUNITY_SUPPORTER";
const EXPIRING_LABELS: TrustLabel[] = ["VERIFIED_OWNED", "VERIFIED_FRIENDLY", "COMMUNITY_SUPPORTER"];

export type ExpirySummary = {
  expired: number;
  emailsSent: number;
  expiredListings: string[];
};

export async function expireVerifications(now = new Date()): Promise<ExpirySummary> {
  const labelled = await prisma.listing.findMany({
    where: { deletedAt: null, trustStatus: { in: EXPIRING_LABELS } },
    select: {
      id: true,
      slug: true,
      name: true,
      trustStatus: true,
      owner: { select: { email: true, status: true, deletedAt: true } },
      verifications: {
        where: { outcome: "PASSED" },
        select: { id: true, validUntil: true, checkedAt: true },
      },
    },
  });

  let expired = 0;
  let emailsSent = 0;
  const expiredListings: string[] = [];

  for (const listing of labelled) {
    if (listing.verifications.length === 0) continue;

    const hasValid = listing.verifications.some(
      (check) => check.validUntil === null || check.validUntil > now,
    );
    if (hasValid) continue;

    const newest = [...listing.verifications].sort(
      (a, b) => (b.checkedAt?.getTime() ?? 0) - (a.checkedAt?.getTime() ?? 0),
    )[0];

    await prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listing.id },
        data: { trustStatus: "UNVERIFIED" },
      });

      await tx.auditLog.create({
        data: {
          actorId: null,
          action: "listing.verification_expired",
          entity: "Listing",
          entityId: listing.id,
          before: {
            trustStatus: listing.trustStatus,
            verificationId: newest.id,
            validUntil: newest.validUntil ? newest.validUntil.toISOString() : null,
          },
          after: { trustStatus: "UNVERIFIED" },
        },
      });

      await tx.moderationLog.create({
        data: {
          actorId: null,
          action: "trust.expired",
          targetType: "Listing",
          targetId: listing.id,
          reason: "The last passed verification check passed its valid-until date.",
        },
      });
    });

    expired += 1;
    expiredListings.push(listing.slug);

    const owner = listing.owner;
    const canMail =
      Boolean(owner) &&
      owner!.status === "active" &&
      !owner!.deletedAt &&
      !owner!.email.endsWith("@deleted.invalid") &&
      isMailConfigured();
    if (canMail && owner) {
      const listingUrl = `${siteUrl()}/directory/${listing.slug}`;
      try {
        await sendMail({
          to: owner.email,
          subject: "Your PrideApp.Site listing check has ended",
          text: [
            `Hello,`,
            "",
            `The verification check on your listing "${listing.name}" passed its end date.`,
            "The trust label was removed until a new check is done.",
            "",
            `Listing: ${listingUrl}`,
            "",
            "Reply to this email or contact the PrideApp.Site team to arrange a new check.",
            "A label is never bought. It only follows a passed check.",
          ].join("\n"),
          html:
            `<p>Hello,</p>` +
            `<p>The verification check on your listing &ldquo;${escapeHtml(listing.name)}&rdquo; passed its end date. ` +
            `The trust label was removed until a new check is done.</p>` +
            `<p><a href="${listingUrl}">${listingUrl}</a></p>` +
            `<p>Reply to this email or contact the PrideApp.Site team to arrange a new check. ` +
            `A label is never bought. It only follows a passed check.</p>`,
        });
        emailsSent += 1;
      } catch (error) {
        console.error("[verifications] re-check email failed", error);
      }
    }
  }

  if (expired > 0) {
    console.log(`[verifications] expired ${expired} listing label(s), emails sent: ${emailsSent}`);
  }

  return { expired, emailsSent, expiredListings };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
