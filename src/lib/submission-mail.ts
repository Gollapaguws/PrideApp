/**
 * Decision emails for suggested listings and events.
 *
 * When an admin publishes or rejects a suggested listing, or publishes or
 * unpublishes a suggested event, the person who suggested it gets one short
 * email. The admin reason is never copied into the email. No email goes out
 * for sample rows, deleted or suspended accounts, or when mail is not set up.
 */

import { isMailConfigured, sendMail, siteUrl } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

const PUBLIC_LABELS = ["VERIFIED_OWNED", "VERIFIED_FRIENDLY", "COMMUNITY_SUPPORTER"];

type Recipient = { email: string; status: string; deletedAt: Date | null } | null | undefined;

function usableEmail(user: Recipient): string | null {
  if (!user) return null;
  if (user.status !== "active" || user.deletedAt) return null;
  if (user.email.endsWith("@deleted.invalid")) return null;
  if (!isMailConfigured()) return null;
  return user.email;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;");
}

async function send(to: string, subject: string, lines: string[], htmlLines: string[]) {
  try {
    await sendMail({
      to,
      subject,
      text: [...lines, "", "Reply to this email if you have questions.", "", "PrideApp.Site is a proposal, not a live service."].join("\n"),
      html:
        htmlLines.map((line) => `<p>${line}</p>`).join("") +
        `<p>Reply to this email if you have questions.</p>` +
        `<p style="color:#555;font-size:12px">PrideApp.Site is a proposal, not a live service.</p>`,
    });
  } catch (error) {
    console.error("[submission-mail] send failed", error);
  }
}

/** Emails the submitter after an admin changes a listing's trust status. */
export async function sendListingDecisionMail(listingId: string, status: string) {
  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        slug: true,
        name: true,
        submittedBy: { select: { email: true, status: true, deletedAt: true } },
      },
    });
    if (!listing) return;
    const to = usableEmail(listing.submittedBy);
    if (!to) return;

    const name = escapeHtml(listing.name);
    const url = `${siteUrl()}/directory/${listing.slug}`;

    if (PUBLIC_LABELS.includes(status)) {
      await send(
        to,
        `Your PrideApp.Site listing "${listing.name}" is now in the directory`,
        [
          "Hello,",
          "",
          `An admin reviewed the listing "${listing.name}" you suggested.`,
          "It is now shown in the public directory.",
          "",
          `Listing: ${url}`,
          "",
          "A label is never bought. It only follows a passed check and can change if a check ends or a report is upheld.",
        ],
        [
          "Hello,",
          `An admin reviewed the listing &ldquo;${name}&rdquo; you suggested. It is now shown in the public directory.`,
          `<a href="${url}">${url}</a>`,
          "A label is never bought. It only follows a passed check and can change if a check ends or a report is upheld.",
        ],
      );
      return;
    }

    if (status === "REJECTED") {
      await send(
        to,
        `Your PrideApp.Site listing "${listing.name}" was not approved`,
        [
          "Hello,",
          "",
          `An admin reviewed the listing "${listing.name}" you suggested.`,
          "It was not approved and is not shown in the public directory.",
        ],
        [
          "Hello,",
          `An admin reviewed the listing &ldquo;${name}&rdquo; you suggested. It was not approved and is not shown in the public directory.`,
        ],
      );
      return;
    }

    if (status === "SUSPENDED") {
      await send(
        to,
        `Your PrideApp.Site listing "${listing.name}" was suspended`,
        [
          "Hello,",
          "",
          `The listing "${listing.name}" you suggested was taken off the public directory by an admin.`,
        ],
        [
          "Hello,",
          `The listing &ldquo;${name}&rdquo; you suggested was taken off the public directory by an admin.`,
        ],
      );
    }
  } catch (error) {
    console.error("[submission-mail] listing lookup failed", error);
  }
}

/** Emails the organiser after an admin publishes or unpublishes a suggested event. */
export async function sendEventDecisionMail(eventId: string, status: string, previousStatus: string) {
  try {
    if (status === previousStatus) return;
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        slug: true,
        title: true,
        isSample: true,
        organiser: { select: { email: true, status: true, deletedAt: true } },
      },
    });
    if (!event || event.isSample) return;
    const to = usableEmail(event.organiser);
    if (!to) return;

    const title = escapeHtml(event.title);
    const url = `${siteUrl()}/events/${event.slug}`;

    if (status === "published" && previousStatus !== "published") {
      await send(
        to,
        `Your PrideApp.Site event "${event.title}" is on the calendar`,
        [
          "Hello,",
          "",
          `An admin reviewed the event "${event.title}" you suggested.`,
          "It is now published on the events calendar.",
          "",
          `Event: ${url}`,
        ],
        [
          "Hello,",
          `An admin reviewed the event &ldquo;${title}&rdquo; you suggested. It is now published on the events calendar.`,
          `<a href="${url}">${url}</a>`,
        ],
      );
      return;
    }

    if (status === "draft" && previousStatus === "published") {
      await send(
        to,
        `Your PrideApp.Site event "${event.title}" was taken off the calendar`,
        [
          "Hello,",
          "",
          `The event "${event.title}" you suggested was taken off the events calendar by an admin.`,
          "It is back in draft until an admin publishes it again.",
        ],
        [
          "Hello,",
          `The event &ldquo;${title}&rdquo; you suggested was taken off the events calendar by an admin. It is back in draft until an admin publishes it again.`,
        ],
      );
    }
  } catch (error) {
    console.error("[submission-mail] event lookup failed", error);
  }
}
