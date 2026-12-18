import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Self-service copy of my data.
//
// Returns the signed-in user's own rows as a JSON file. It never includes
// password or session tokens, push keys, other people's rows, or ID photos
// (those are deleted after the decision and never stored as data).
export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const [
      account,
      profile,
      consents,
      trustedContacts,
      rsvps,
      groupMembers,
      roomMembers,
      messages,
      blocks,
      reports,
      ageChecks,
      pushSubscriptions,
      connectProfile,
      connectInterests,
      connectMatches,
      connectOwnMessages,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: {
          email: true,
          phone: true,
          locale: true,
          homeCountry: true,
          is18Plus: true,
          ageVerifiedAt: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.profile.findUnique({
        where: { userId: user.id },
        select: {
          handle: true,
          displayName: true,
          pronouns: true,
          bio: true,
          suburb: true,
          avatarUrl: true,
          visibility: true,
          defaultRsvpVisibility: true,
          allowRoomInvites: true,
          showSuburb: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.consent.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: { kind: true, version: true, grantedAt: true, revokedAt: true, source: true, createdAt: true },
      }),
      prisma.trustedContact.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: { name: true, phone: true, email: true, notifyScope: true, createdAt: true },
      }),
      prisma.rsvp.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: {
          status: true,
          visibility: true,
          createdAt: true,
          updatedAt: true,
          event: { select: { slug: true, title: true, startsAt: true } },
        },
      }),
      prisma.groupMember.findMany({
        where: { userId: user.id },
        orderBy: { joinedAt: "asc" },
        select: { role: true, joinedAt: true, group: { select: { slug: true, name: true } } },
      }),
      prisma.roomMember.findMany({
        where: { userId: user.id },
        orderBy: { joinedAt: "asc" },
        select: { role: true, joinedAt: true, room: { select: { slug: true, name: true } } },
      }),
      prisma.message.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: {
          body: true,
          createdAt: true,
          deletedAt: true,
          room: { select: { slug: true, name: true } },
        },
      }),
      prisma.relationship.findMany({
        where: { fromUserId: user.id, kind: "BLOCK" },
        orderBy: { createdAt: "asc" },
        select: {
          state: true,
          createdAt: true,
          to: { select: { profile: { select: { handle: true } } } },
        },
      }),
      prisma.report.findMany({
        where: { reporterId: user.id },
        orderBy: { createdAt: "asc" },
        select: {
          targetType: true,
          reason: true,
          detail: true,
          state: true,
          resolution: true,
          createdAt: true,
          handledAt: true,
        },
      }),
      prisma.ageCheck.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: {
          state: true,
          livenessConfirmed: true,
          photoMatched: true,
          dobConfirmed: true,
          documentValid: true,
          reason: true,
          createdAt: true,
          reviewedAt: true,
        },
      }),
      prisma.pushSubscription.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: { endpoint: true, userAgent: true, createdAt: true },
      }),
      prisma.connectProfile.findUnique({
        where: { userId: user.id },
        select: {
          displayName: true,
          bio: true,
          area: true,
          tags: true,
          relationshipStyle: true,
          prompt1: true,
          prompt2: true,
          isVisible: true,
          hiddenByAdmin: true,
          createdAt: true,
          updatedAt: true,
          photos: {
            orderBy: { sortOrder: "asc" },
            select: { sortOrder: true, createdAt: true },
          },
        },
      }),
      prisma.connectInterest.findMany({
        where: { fromUserId: user.id },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
      prisma.connectMatch.findMany({
        where: { OR: [{ userAId: user.id }, { userBId: user.id }] },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          createdAt: true,
          closedAt: true,
          userAId: true,
          userA: { select: { connectProfile: { select: { displayName: true } } } },
          userB: { select: { connectProfile: { select: { displayName: true } } } },
        },
      }),
      prisma.connectMessage.findMany({
        where: { senderId: user.id },
        orderBy: { createdAt: "asc" },
        select: { matchId: true, kind: true, body: true, createdAt: true, removedAt: true },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "user.data_export",
        entity: "User",
        entityId: user.id,
      },
    });

    const now = new Date();
    const payload = {
      about:
        "This file is a copy of the personal data PrideApp.Site holds about your account. Session tokens, push keys and ID photos are not included.",
      exportedAt: now.toISOString(),
      account,
      profile,
      consents,
      trustedContacts,
      rsvps: rsvps.map((row) => ({
        eventSlug: row.event.slug,
        eventTitle: row.event.title,
        eventStartsAt: row.event.startsAt,
        status: row.status,
        visibility: row.visibility,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })),
      groups: groupMembers.map((row) => ({
        slug: row.group.slug,
        name: row.group.name,
        role: row.role,
        joinedAt: row.joinedAt,
      })),
      rooms: roomMembers.map((row) => ({
        slug: row.room.slug,
        name: row.room.name,
        role: row.role,
        joinedAt: row.joinedAt,
      })),
      roomMessages: messages.map((row) => ({
        roomSlug: row.room.slug,
        roomName: row.room.name,
        body: row.deletedAt ? "[removed]" : row.body,
        createdAt: row.createdAt,
        removedAt: row.deletedAt,
      })),
      blocks: blocks.map((row) => ({
        handle: row.to.profile?.handle ?? null,
        state: row.state,
        createdAt: row.createdAt,
      })),
      reportsFiled: reports,
      ageChecks,
      pushSubscriptions,
      connect: {
        profile: connectProfile,
        interestsSent: connectInterests.map((row) => ({ sentAt: row.createdAt })),
        matches: connectMatches.map((row) => ({
          matchedAt: row.createdAt,
          closedAt: row.closedAt,
          with:
            (row.userAId === user.id ? row.userB : row.userA).connectProfile?.displayName ??
            "Member",
        })),
        myMessages: connectOwnMessages.map((row) => {
          const match = connectMatches.find((item) => item.id === row.matchId);
          const partner = match
            ? match.userAId === user.id
              ? match.userB
              : match.userA
            : null;
          return {
            with: partner?.connectProfile?.displayName ?? "Member",
            body: row.removedAt ? "[removed]" : row.body,
            createdAt: row.createdAt,
            removedAt: row.removedAt,
          };
        }),
      },
    };

    const filename = `prideapp-my-data-${now.toISOString().slice(0, 10)}.json`;
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
