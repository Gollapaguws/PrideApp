/**
 * Daily retention purge, as described in docs/popia/retention-schedule.md.
 *
 * 1. Stale pending identity checks: files and rows, after 24 hours.
 * 2. Expired sign-in sessions.
 * 3. Deleted accounts older than 30 days: remaining rows tied to the account
 *    go. The anonymised User shell and the append-only Consent rows stay; room
 *    messages stay until their own 24-month limit (the author shows as
 *    "Member").
 * 4. Reports, moderation records and audit records older than 36 months.
 * 5. Room messages older than 24 months, except messages named in a report or
 *    a moderation record that is still kept.
 *
 * Each run writes one audit row with the counts, so the Information Officer
 * can see that the job ran. Nothing here sends mail or touches public content
 * other than by removing expired rows.
 */

import { deleteAgeCheckFile } from "@/lib/age-check-media";
import { deleteConnectFile } from "@/lib/connect-media";
import { prisma } from "@/lib/prisma";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const RETENTION_LIMITS = {
  pendingAgeCheckHours: 24,
  deletedAccountDays: 30,
  messageMonths: 24,
  recordMonths: 36,
} as const;

function monthsAgo(now: Date, months: number): Date {
  const date = new Date(now.getTime());
  date.setUTCMonth(date.getUTCMonth() - months);
  return date;
}

export type PurgeSummary = {
  ranAt: string;
  stalePendingAgeChecks: number;
  expiredSessions: number;
  deletedAccounts: number;
  deletedAccountRsvps: number;
  deletedAccountRelationships: number;
  deletedAccountRoomMembers: number;
  deletedAccountAgeChecks: number;
  deletedAccountOtherRows: number;
  expiredReports: number;
  expiredModerationRecords: number;
  expiredMessages: number;
  expiredConnectMessages: number;
  expiredAuditRecords: number;
};

export async function runRetentionPurge(now = new Date()): Promise<PurgeSummary> {
  const pendingCutoff = new Date(
    now.getTime() - RETENTION_LIMITS.pendingAgeCheckHours * HOUR,
  );
  const deletedCutoff = new Date(
    now.getTime() - RETENTION_LIMITS.deletedAccountDays * DAY,
  );
  const messageCutoff = monthsAgo(now, RETENTION_LIMITS.messageMonths);
  const recordCutoff = monthsAgo(now, RETENTION_LIMITS.recordMonths);

  // 1. A pending identity check that was never finished leaves no files or rows.
  const staleChecks = await prisma.ageCheck.findMany({
    where: { state: "PENDING", createdAt: { lt: pendingCutoff } },
    select: { id: true, files: { select: { path: true } } },
    take: 200,
  });
  let stalePendingAgeChecks = 0;
  for (const check of staleChecks) {
    for (const file of check.files) {
      await deleteAgeCheckFile(file.path);
    }
    const removed = await prisma.ageCheck.deleteMany({
      where: { id: check.id, state: "PENDING" },
    });
    stalePendingAgeChecks += removed.count;
  }

  // 2. Expired sign-in sessions.
  const sessions = await prisma.session.deleteMany({
    where: { expiresAt: { lt: now } },
  });

  // 3. Deleted accounts: clear rows tied to the account after 30 days. A
  // shell that has nothing left to clear is skipped, so it is not counted on
  // every later run.
  const deletedUsers = await prisma.user.findMany({
    where: {
      deletedAt: { not: null, lt: deletedCutoff },
      OR: [
        { phone: { not: null } },
        { homeCountry: { not: null } },
        { ageVerifiedAt: { not: null } },
        { mutedUntil: { not: null } },
        { rsvps: { some: {} } },
        { outRelationships: { some: {} } },
        { inRelationships: { some: {} } },
        { roomMemberships: { some: {} } },
        { ageChecks: { some: {} } },
        { groupMembers: { some: {} } },
        { tickets: { some: {} } },
        { bookings: { some: {} } },
        { trustedContacts: { some: {} } },
        { pushSubscriptions: { some: {} } },
        { sessions: { some: {} } },
        { connectProfile: { isNot: null } },
        { connectInterestsSent: { some: {} } },
        { connectInterestsReceived: { some: {} } },
        { connectMatchesA: { some: {} } },
        { connectMatchesB: { some: {} } },
        { connectMessages: { some: {} } },
      ],
    },
    select: { id: true },
    take: 500,
  });
  const deletedIds = deletedUsers.map((user) => user.id);

  let deletedAccountRsvps = 0;
  let deletedAccountRelationships = 0;
  let deletedAccountRoomMembers = 0;
  let deletedAccountAgeChecks = 0;
  let deletedAccountOtherRows = 0;

  if (deletedIds.length > 0) {
    // Any media still on disk for these accounts goes first.
    const checks = await prisma.ageCheck.findMany({
      where: { userId: { in: deletedIds } },
      select: { id: true, files: { select: { path: true } } },
    });
    for (const check of checks) {
      for (const file of check.files) {
        await deleteAgeCheckFile(file.path);
      }
    }

    const connectPhotos = await prisma.connectPhoto.findMany({
      where: { profile: { userId: { in: deletedIds } } },
      select: { path: true },
    });
    for (const photo of connectPhotos) {
      await deleteConnectFile(photo.path);
    }

    const results = await prisma.$transaction([
      prisma.rsvp.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.relationship.deleteMany({
        where: {
          OR: [
            { fromUserId: { in: deletedIds } },
            { toUserId: { in: deletedIds } },
          ],
        },
      }),
      prisma.roomMember.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.ageCheck.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.groupMember.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.eventTicket.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.booking.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.profile.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.trustedContact.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.pushSubscription.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.session.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.connectMessage.deleteMany({ where: { senderId: { in: deletedIds } } }),
      prisma.connectMatch.deleteMany({
        where: { OR: [{ userAId: { in: deletedIds } }, { userBId: { in: deletedIds } }] },
      }),
      prisma.connectInterest.deleteMany({
        where: { OR: [{ fromUserId: { in: deletedIds } }, { toUserId: { in: deletedIds } }] },
      }),
      prisma.connectProfile.deleteMany({ where: { userId: { in: deletedIds } } }),
      prisma.user.updateMany({
        where: { id: { in: deletedIds } },
        data: {
          phone: null,
          homeCountry: null,
          ageVerifiedAt: null,
          mutedUntil: null,
        },
      }),
    ]);

    deletedAccountRsvps = results[0].count;
    deletedAccountRelationships = results[1].count;
    deletedAccountRoomMembers = results[2].count;
    deletedAccountAgeChecks = results[3].count;
    deletedAccountOtherRows =
      results[4].count +
      results[5].count +
      results[6].count +
      results[7].count +
      results[8].count +
      results[9].count +
      results[10].count +
      results[11].count +
      results[12].count +
      results[13].count +
      results[14].count;
  }

  // 4. Reports and moderation records older than 36 months.
  const reports = await prisma.report.deleteMany({
    where: { createdAt: { lt: recordCutoff } },
  });
  const moderationRecords = await prisma.moderationLog.deleteMany({
    where: { createdAt: { lt: recordCutoff } },
  });

  // 5. Messages older than 24 months, except those named in a report or a
  // moderation record that is still kept. Reported messages therefore stay
  // until their report ages out and is removed by the step above.
  const protectedReportTargets = await prisma.report.findMany({
    where: { targetType: "message" },
    select: { targetId: true },
  });
  const protectedModerationTargets = await prisma.moderationLog.findMany({
    where: { targetType: "Message" },
    select: { targetId: true },
  });
  const protectedIds = [
    ...new Set([
      ...protectedReportTargets.map((row) => row.targetId),
      ...protectedModerationTargets.map((row) => row.targetId),
    ]),
  ];
  const messages = await prisma.message.deleteMany({
    where: {
      createdAt: { lt: messageCutoff },
      ...(protectedIds.length > 0 ? { id: { notIn: protectedIds } } : {}),
    },
  });

  // The same 24-month rule for Pride Connect chats. A message named in a kept
  // Connect report or a Connect moderation record stays until that ages out.
  const protectedConnectReports = await prisma.report.findMany({
    where: { targetType: "connect_message" },
    select: { targetId: true },
  });
  const protectedConnectModeration = await prisma.moderationLog.findMany({
    where: { targetType: "ConnectMessage" },
    select: { targetId: true },
  });
  const protectedConnectIds = [
    ...new Set([
      ...protectedConnectReports.map((row) => row.targetId),
      ...protectedConnectModeration.map((row) => row.targetId),
    ]),
  ];
  const connectMessages = await prisma.connectMessage.deleteMany({
    where: {
      createdAt: { lt: messageCutoff },
      ...(protectedConnectIds.length > 0 ? { id: { notIn: protectedConnectIds } } : {}),
    },
  });

  // 6. Audit records older than 36 months, then record this run.
  const auditRecords = await prisma.auditLog.deleteMany({
    where: { createdAt: { lt: recordCutoff } },
  });

  const summary: PurgeSummary = {
    ranAt: now.toISOString(),
    stalePendingAgeChecks,
    expiredSessions: sessions.count,
    deletedAccounts: deletedIds.length,
    deletedAccountRsvps,
    deletedAccountRelationships,
    deletedAccountRoomMembers,
    deletedAccountAgeChecks,
    deletedAccountOtherRows,
    expiredReports: reports.count,
    expiredModerationRecords: moderationRecords.count,
    expiredMessages: messages.count,
    expiredConnectMessages: connectMessages.count,
    expiredAuditRecords: auditRecords.count,
  };

  await prisma.auditLog.create({
    data: {
      actorId: null,
      action: "system.retention_purge",
      entity: "System",
      entityId: "retention",
      after: summary,
    },
  });

  return summary;
}
