import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
import { CONNECT_LIMITS, connectEnabled } from "@/lib/connect";
import { deleteConnectFile } from "@/lib/connect-media";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Action =
  | "remove_message"
  | "remove_photo"
  | "hide_profile"
  | "unhide_profile"
  | "grant_plus"
  | "revoke_plus";

const ACTIONS: Action[] = [
  "remove_message",
  "remove_photo",
  "hide_profile",
  "unhide_profile",
  "grant_plus",
  "revoke_plus",
];

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

function day(value: Date) {
  return value.toISOString().slice(0, 10);
}

// Pride Connect moderation actions. Every action needs a reason and writes an
// audit row and a moderation record. Admin only.
export async function POST(request: Request) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const admin = await requireAdmin();

    const body = (await request.json().catch(() => null)) as
      | { action?: unknown; targetId?: unknown; reason?: unknown; email?: unknown }
      | null;
    const action = body?.action as Action;
    if (!ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Unknown Connect action." }, { status: 400 });
    }
    const reason = requireReason(body?.reason);
    const targetId = typeof body?.targetId === "string" ? body.targetId.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (action === "remove_message") {
      const message = await prisma.connectMessage.findUnique({
        where: { id: targetId },
        select: { id: true, senderId: true, matchId: true, removedAt: true },
      });
      if (!message) return NextResponse.json({ error: "No such message." }, { status: 404 });
      if (message.removedAt) return NextResponse.json({ ok: true, message: "Already removed." });

      await prisma.$transaction(async (tx) => {
        await tx.connectMessage.update({
          where: { id: message.id },
          data: { removedAt: new Date(), removedById: admin.id },
        });
        await tx.auditLog.create({
          data: {
            actorId: admin.id,
            action: "connect.message_removed",
            entity: "ConnectMessage",
            entityId: message.id,
            before: { removedAt: null },
            after: { removedAt: new Date(), reason, matchId: message.matchId, senderId: message.senderId },
          },
        });
        await tx.moderationLog.create({
          data: {
            actorId: admin.id,
            action: "connect.message_removed",
            targetType: "ConnectMessage",
            targetId: message.id,
            reason,
          },
        });
      });
      return NextResponse.json({ ok: true, message: "Message removed." });
    }

    if (action === "remove_photo") {
      const photo = await prisma.connectPhoto.findUnique({
        where: { id: targetId },
        select: { id: true, path: true, profileId: true },
      });
      if (!photo) return NextResponse.json({ error: "No such photo." }, { status: 404 });

      await prisma.$transaction(async (tx) => {
        await tx.connectPhoto.delete({ where: { id: photo.id } });
        await tx.auditLog.create({
          data: {
            actorId: admin.id,
            action: "connect.photo_removed_admin",
            entity: "ConnectProfile",
            entityId: photo.profileId,
            after: { photoId: photo.id, reason },
          },
        });
        await tx.moderationLog.create({
          data: {
            actorId: admin.id,
            action: "connect.photo_removed_admin",
            targetType: "ConnectPhoto",
            targetId: photo.id,
            reason,
          },
        });
      });
      await deleteConnectFile(photo.path);
      return NextResponse.json({ ok: true, message: "Photo removed." });
    }

    if (action === "hide_profile" || action === "unhide_profile") {
      const profile = await prisma.connectProfile.findUnique({
        where: { id: targetId },
        select: { id: true, isVisible: true, hiddenByAdmin: true, userId: true },
      });
      if (!profile) return NextResponse.json({ error: "No such profile." }, { status: 404 });

      const hide = action === "hide_profile";
      await prisma.$transaction(async (tx) => {
        await tx.connectProfile.update({
          where: { id: profile.id },
          data: hide ? { hiddenByAdmin: true, isVisible: false } : { hiddenByAdmin: false },
        });
        await tx.auditLog.create({
          data: {
            actorId: admin.id,
            action: hide ? "connect.profile_hidden" : "connect.profile_unhidden",
            entity: "ConnectProfile",
            entityId: profile.id,
            before: { isVisible: profile.isVisible, hiddenByAdmin: profile.hiddenByAdmin },
            after: hide
              ? { isVisible: false, hiddenByAdmin: true, reason, userId: profile.userId }
              : { hiddenByAdmin: false, reason, userId: profile.userId },
          },
        });
        await tx.moderationLog.create({
          data: {
            actorId: admin.id,
            action: hide ? "connect.profile_hidden" : "connect.profile_unhidden",
            targetType: "ConnectProfile",
            targetId: profile.id,
            reason,
          },
        });
      });
      return NextResponse.json({
        ok: true,
        message: hide ? "Profile hidden." : "Profile restored. The owner must turn visibility on again.",
      });
    }

    // grant_plus / revoke_plus: Pride+ time, granted by an admin. No payment.
    const target = email
      ? await prisma.user.findUnique({
          where: { email },
          select: { id: true, email: true, pridePlusUntil: true, deletedAt: true },
        })
      : targetId
        ? await prisma.user.findUnique({
            where: { id: targetId },
            select: { id: true, email: true, pridePlusUntil: true, deletedAt: true },
          })
        : null;
    if (!target || target.deletedAt) {
      return NextResponse.json({ error: "No such account." }, { status: 404 });
    }

    const now = new Date();
    let pridePlusUntil: Date | null = null;
    if (action === "grant_plus") {
      const base =
        target.pridePlusUntil && target.pridePlusUntil > now ? target.pridePlusUntil : now;
      pridePlusUntil = new Date(base.getTime() + CONNECT_LIMITS.pridePlusDays * 24 * 60 * 60 * 1000);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: { pridePlusUntil },
      });
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: action === "grant_plus" ? "user.pride_plus_granted" : "user.pride_plus_revoked",
          entity: "User",
          entityId: target.id,
          before: { pridePlusUntil: target.pridePlusUntil },
          after: { pridePlusUntil, reason, email: target.email },
        },
      });
      if (action === "revoke_plus") {
        await tx.connectMatch.updateMany({
          where: {
            OR: [{ userAId: target.id }, { userBId: target.id }],
            closedAt: null,
          },
          data: { closedAt: now, closedByUserId: admin.id },
        });
      }
    });

    return NextResponse.json({
      ok: true,
      message:
        action === "grant_plus" && pridePlusUntil
          ? `Pride+ active for ${target.email} until ${day(pridePlusUntil)}.`
          : `Pride+ time removed for ${target.email}.`,
    });
  } catch (error) {
    return fail(error);
  }
}
