/**
 * Web Push notifications.
 *
 * Push is on only when the user turned it on: the `push` consent is active and
 * the browser has a subscription stored. A push service can reject a device
 * (for example after the browser clears it), so gone endpoints are removed.
 */

import * as webpush from "web-push";
import { dayLabel, timeLabel } from "@/lib/dates";
import { REPORT_REASONS } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

export type PushMessage = {
  title: string;
  body: string;
  url: string;
  tag?: string;
};

export const RSVP_REMINDER_WINDOW_HOURS = 24;

export function pushConfigured(): boolean {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY &&
      process.env.VAPID_SUBJECT,
  );
}

let vapidReady = false;

function configureVapid() {
  if (vapidReady) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? "",
    process.env.VAPID_PUBLIC_KEY ?? "",
    process.env.VAPID_PRIVATE_KEY ?? "",
  );
  vapidReady = true;
}

export async function hasActivePushConsent(userId: string): Promise<boolean> {
  const row = await prisma.consent.findFirst({
    where: { userId, kind: "push", grantedAt: { not: null }, revokedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return Boolean(row);
}

/**
 * Send one message to every device of one user. Does nothing when push is not
 * configured, when the user has not consented, or when there is no device.
 * Returns the number of devices the push service accepted.
 */
export async function sendPushToUser(userId: string, message: PushMessage): Promise<number> {
  if (!pushConfigured()) return 0;
  if (!(await hasActivePushConsent(userId))) return 0;

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  if (subscriptions.length === 0) return 0;

  configureVapid();
  const payload = JSON.stringify(message);
  const gone: string[] = [];
  let delivered = 0;

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          payload,
          { TTL: 3600 },
        );
        delivered += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          gone.push(subscription.id);
        } else {
          console.error("Push send failed:", status ?? (error as Error).message);
        }
      }
    }),
  );

  if (gone.length > 0) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } });
  }
  return delivered;
}

/**
 * Send one reminder for each GOING RSVP in the 24 hours before the event
 * starts. The RSVP row remembers that the reminder was handled, so a second
 * run does not send it again.
 */
export async function sendRsvpReminders(now = new Date()) {
  if (!pushConfigured()) return { configured: false, checked: 0, sent: 0 };

  const until = new Date(now.getTime() + RSVP_REMINDER_WINDOW_HOURS * 60 * 60 * 1000);
  const due = await prisma.rsvp.findMany({
    where: {
      status: "GOING",
      reminderSentAt: null,
      event: { status: "published", startsAt: { gt: now, lte: until } },
    },
    orderBy: { event: { startsAt: "asc" } },
    take: 500,
    select: {
      id: true,
      userId: true,
      event: { select: { slug: true, title: true, startsAt: true, venue: true } },
    },
  });

  let sent = 0;
  for (const rsvp of due) {
    const event = rsvp.event;
    const when = `${dayLabel(event.startsAt)} at ${timeLabel(event.startsAt)}`;
    sent += await sendPushToUser(rsvp.userId, {
      title: `Going to ${event.title}?`,
      body: `${when}${event.venue ? ` · ${event.venue}` : ""}. Tap for the details.`,
      url: `/events/${event.slug}`,
      tag: `rsvp-${event.slug}`,
    });
    await prisma.rsvp.update({
      where: { id: rsvp.id },
      data: { reminderSentAt: now },
    });
  }

  return { configured: true, checked: due.length, sent };
}

/**
 * Tell admins who turned on push notifications that a new report is waiting.
 * The reported person is never told. A push failure never blocks the report.
 */
export async function notifyAdminsOfReport(report: {
  reason: string;
  targetType: string;
}): Promise<number> {
  if (!pushConfigured()) return 0;

  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", status: "active", deletedAt: null },
    select: { id: true },
  });
  if (admins.length === 0) return 0;

  const reasonLabel =
    REPORT_REASONS[report.reason as keyof typeof REPORT_REASONS] ?? report.reason;
  const message: PushMessage = {
    title: "New report in the queue",
    body: `${reasonLabel} · ${report.targetType} report. Open the moderation queue.`,
    url: report.targetType.startsWith("connect_") ? "/admin?tab=connect" : "/admin?tab=reports",
    tag: "admin-reports",
  };

  let sent = 0;
  for (const admin of admins) {
    sent += await sendPushToUser(admin.id, message);
  }
  return sent;
}

/**
 * Tell admins who turned on push notifications that an identity and age check
 * is waiting for a decision. The member is never told. A push failure never
 * blocks the upload: the check is already in the admin queue.
 */
export async function notifyAdminsOfAgeCheck(): Promise<number> {
  if (!pushConfigured()) return 0;

  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", status: "active", deletedAt: null },
    select: { id: true },
  });
  if (admins.length === 0) return 0;

  const message: PushMessage = {
    title: "Adult check waiting",
    body: "A live selfie and ID photo are in the queue. Allow or deny access.",
    url: "/admin?tab=age-checks",
    tag: "admin-age-checks",
  };

  let sent = 0;
  for (const admin of admins) {
    sent += await sendPushToUser(admin.id, message);
  }
  return sent;
}
