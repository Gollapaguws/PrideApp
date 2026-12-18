import { NextResponse } from "next/server";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { connectEnabled } from "@/lib/connect";
import { prisma } from "@/lib/prisma";
import { notifyAdminsOfReport } from "@/lib/push";
import {
  MAX_REPORT_DETAIL,
  REPORT_REASONS,
  REPORT_TARGET_TYPES,
  type ReportReason,
  type ReportTargetType,
} from "@/lib/moderation";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Send a report to the moderator queue. The reported person is never told.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const payload = (await request.json().catch(() => null)) as
      | { targetType?: unknown; targetId?: unknown; reason?: unknown; detail?: unknown }
      | null;

    const targetType = payload?.targetType as ReportTargetType;
    const targetId = typeof payload?.targetId === "string" ? payload.targetId.trim() : "";
    const reason = payload?.reason as ReportReason;
    const detail = typeof payload?.detail === "string" ? payload.detail.trim() : "";

    if (!REPORT_TARGET_TYPES.includes(targetType)) {
      return NextResponse.json({ error: "Unknown report target." }, { status: 400 });
    }
    if (!targetId) {
      return NextResponse.json({ error: "Nothing to report." }, { status: 400 });
    }
    if (!Object.prototype.hasOwnProperty.call(REPORT_REASONS, reason)) {
      return NextResponse.json({ error: "Pick a reason." }, { status: 400 });
    }
    if (detail.length > MAX_REPORT_DETAIL) {
      return NextResponse.json(
        { error: `Keep the detail to ${MAX_REPORT_DETAIL} characters or fewer.` },
        { status: 400 },
      );
    }

    if (targetType === "message") {
      const message = await prisma.message.findUnique({
        where: { id: targetId },
        select: { id: true, userId: true, deletedAt: true },
      });
      if (!message || message.deletedAt) {
        return NextResponse.json({ error: "No such message." }, { status: 404 });
      }
      if (message.userId === user.id) {
        return NextResponse.json({ error: "You cannot report your own message." }, { status: 400 });
      }
      // A report on a message also names its author, so moderators can act on the person.
      const existing = await prisma.report.findFirst({
        where: {
          reporterId: user.id,
          targetType: "message",
          targetId: message.id,
          state: { in: ["OPEN", "REVIEWING"] },
        },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json({ error: "You already reported this message." }, { status: 409 });
      }
    } else if (targetType === "user") {
      if (targetId === user.id) {
        return NextResponse.json({ error: "You cannot report yourself." }, { status: 400 });
      }
      const target = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, deletedAt: true },
      });
      if (!target || target.deletedAt) {
        return NextResponse.json({ error: "No such user." }, { status: 404 });
      }
      const existing = await prisma.report.findFirst({
        where: {
          reporterId: user.id,
          targetType: "user",
          targetId: target.id,
          state: { in: ["OPEN", "REVIEWING"] },
        },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json({ error: "You already reported this person." }, { status: 409 });
      }
    } else if (targetType === "connect_profile" || targetType === "connect_message") {
      // Pride Connect reports. These need the flag on and a passed adult check.
      // Reporting never tells the person. "under_18" reports are urgent.
      if (!connectEnabled()) {
        return NextResponse.json({ error: "Unknown report target." }, { status: 404 });
      }
      if (!user.ageVerifiedAt) {
        return NextResponse.json(
          { error: "Only adults who passed the age check can report a Pride Connect profile or message." },
          { status: 403 },
        );
      }
      if (targetType === "connect_profile") {
        const profile = await prisma.connectProfile.findUnique({
          where: { id: targetId },
          select: { id: true, userId: true },
        });
        if (!profile) {
          return NextResponse.json({ error: "No such profile." }, { status: 404 });
        }
        if (profile.userId === user.id) {
          return NextResponse.json({ error: "You cannot report yourself." }, { status: 400 });
        }
      } else {
        const message = await prisma.connectMessage.findUnique({
          where: { id: targetId },
          select: {
            id: true,
            senderId: true,
            removedAt: true,
            match: { select: { userAId: true, userBId: true } },
          },
        });
        if (
          !message ||
          message.removedAt ||
          (message.match.userAId !== user.id && message.match.userBId !== user.id)
        ) {
          return NextResponse.json({ error: "No such message." }, { status: 404 });
        }
        if (message.senderId === user.id) {
          return NextResponse.json({ error: "You cannot report your own message." }, { status: 400 });
        }
      }
      const existing = await prisma.report.findFirst({
        where: {
          reporterId: user.id,
          targetType,
          targetId,
          state: { in: ["OPEN", "REVIEWING"] },
        },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json(
          {
            error:
              targetType === "connect_profile"
                ? "You already reported this profile."
                : "You already reported this message.",
          },
          { status: 409 },
        );
      }
    } else {
      // Listing and event reports: the target is a public directory entry or
      // calendar event. A removed or missing target is refused.
      const target =
        targetType === "listing"
          ? await prisma.listing.findUnique({
              where: { id: targetId },
              select: { id: true, deletedAt: true },
            })
          : await prisma.event.findUnique({
              where: { id: targetId },
              select: { id: true },
            });
      if (!target || ("deletedAt" in target && target.deletedAt)) {
        return NextResponse.json(
          { error: targetType === "listing" ? "No such listing." : "No such event." },
          { status: 404 },
        );
      }
      const existing = await prisma.report.findFirst({
        where: {
          reporterId: user.id,
          targetType,
          targetId,
          state: { in: ["OPEN", "REVIEWING"] },
        },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json(
          { error: targetType === "listing" ? "You already reported this listing." : "You already reported this event." },
          { status: 409 },
        );
      }
    }

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType,
        targetId,
        reason,
        detail: detail || null,
      },
      select: { id: true, state: true },
    });

    // Tell admins who turned on push notifications. A push failure never
    // blocks the report: the report is already saved in the queue.
    try {
      await notifyAdminsOfReport({ reason, targetType });
    } catch (error) {
      console.error("Report push failed:", error);
    }

    return NextResponse.json({ ok: true, report }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
