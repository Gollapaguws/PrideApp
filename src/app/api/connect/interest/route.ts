import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import {
  CONNECT_LIMITS,
  connectEnabled,
  requireConnectUser,
  sortedPair,
  visibleProfileWhere,
} from "@/lib/connect";
import { getBlockedIds } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Tap "Interested" on a profile.
//
// The other person never sees a one-way tap. When they already tapped back, a
// match is created (or re-opened if it was closed) and a chat can start.
// Over the daily or hourly cap the answer is the same "sent" answer, with no
// row written: the sender sees no error and cannot use taps to probe limits.
export async function POST(request: Request) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();

    const body = (await request.json().catch(() => null)) as { profileId?: unknown } | null;
    const profileId = typeof body?.profileId === "string" ? body.profileId.trim() : "";
    if (!profileId) {
      return NextResponse.json({ error: "Nothing to send." }, { status: 400 });
    }

    const target = await prisma.connectProfile.findFirst({
      where: { id: profileId, ...visibleProfileWhere() },
      select: { id: true, userId: true },
    });
    if (!target || target.userId === user.id) {
      return NextResponse.json({ error: "No such profile." }, { status: 404 });
    }

    const blockedIds = await getBlockedIds(user.id);
    if (blockedIds.includes(target.userId)) {
      return NextResponse.json({ error: "No such profile." }, { status: 404 });
    }

    const existing = await prisma.connectInterest.findUnique({
      where: { fromUserId_toUserId: { fromUserId: user.id, toUserId: target.userId } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ ok: true, sent: true });
    }

    const now = Date.now();
    const hourAgo = new Date(now - 60 * 60 * 1000);
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const [lastHour, lastDay] = await Promise.all([
      prisma.connectInterest.count({ where: { fromUserId: user.id, createdAt: { gte: hourAgo } } }),
      prisma.connectInterest.count({ where: { fromUserId: user.id, createdAt: { gte: dayAgo } } }),
    ]);
    if (lastHour >= CONNECT_LIMITS.interestPerHour || lastDay >= CONNECT_LIMITS.interestPerDay) {
      return NextResponse.json({ ok: true, sent: true });
    }

    try {
      await prisma.connectInterest.create({
        data: { fromUserId: user.id, toUserId: target.userId },
      });
    } catch (error) {
      // Two taps at once: the unique row already exists, so treat it as sent.
      if ((error as { code?: string }).code !== "P2002") throw error;
    }

    const back = await prisma.connectInterest.findUnique({
      where: { fromUserId_toUserId: { fromUserId: target.userId, toUserId: user.id } },
      select: { id: true },
    });
    if (!back) {
      return NextResponse.json({ ok: true, sent: true });
    }

    const [userAId, userBId] = sortedPair(user.id, target.userId);
    const match = await prisma.$transaction(async (tx) => {
      const row = await tx.connectMatch.upsert({
        where: { userAId_userBId: { userAId, userBId } },
        update: { closedAt: null, closedByUserId: null },
        create: { userAId, userBId },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "connect.matched",
          entity: "ConnectMatch",
          entityId: row.id,
          after: { userAId, userBId },
        },
      });
      return row;
    });

    return NextResponse.json({ ok: true, sent: true, matched: true, matchId: match.id });
  } catch (error) {
    return fail(error);
  }
}
