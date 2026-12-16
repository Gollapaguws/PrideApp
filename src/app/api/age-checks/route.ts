import { NextResponse } from "next/server";
import {
  AGE_CHECK_LIMITS,
  deleteCheckFiles,
  ensureAgeCheckConsent,
  pickChallenge,
} from "@/lib/age-check";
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

/**
 * Start (or resume) an identity and age check.
 *
 * The server picks the liveness prompt and stores it on the pending check, so
 * the client cannot choose a prompt. The consent must be ticked in the request:
 * nothing is ticked for the user.
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as { consent?: unknown } | null;
    if (body?.consent !== true) {
      return NextResponse.json(
        { error: "Tick the consent box first. Nothing is ticked for you." },
        { status: 400 },
      );
    }

    if (user.ageVerifiedAt) {
      return NextResponse.json({ error: "You already passed the adult check." }, { status: 409 });
    }

    const now = Date.now();
    const pending = await prisma.ageCheck.findFirst({
      where: { userId: user.id, state: "PENDING" },
      orderBy: { createdAt: "desc" },
      include: { files: { select: { path: true, kind: true } } },
    });

    if (pending) {
      const hasSelfie = pending.files.some((file) => file.kind === "SELFIE");
      const hasId = pending.files.some((file) => file.kind === "ID_FRONT");
      const ageMs = now - pending.createdAt.getTime();
      const pendingMs = AGE_CHECK_LIMITS.pendingHours * 60 * 60 * 1000;
      const partialMs = AGE_CHECK_LIMITS.partialPendingHours * 60 * 60 * 1000;

      if (hasSelfie && hasId && ageMs < pendingMs) {
        return NextResponse.json(
          { error: "Your last check is waiting for an admin to review it." },
          { status: 409 },
        );
      }

      if (ageMs < partialMs) {
        // A check that never got its photos can be used again. Clear any partial files.
        await deleteCheckFiles(pending.files);
        await prisma.ageCheckFile.deleteMany({ where: { checkId: pending.id } });
        await ensureAgeCheckConsent(user.id, "age_check");
        return NextResponse.json({
          ok: true,
          checkId: pending.id,
          challenge: pending.challenge,
        });
      }

      // A pending check older than the window has gone stale. Remove it and its media.
      await deleteCheckFiles(pending.files);
      await prisma.ageCheck.delete({ where: { id: pending.id } });
    }

    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const tries = await prisma.ageCheck.count({
      where: { userId: user.id, createdAt: { gte: dayAgo } },
    });
    if (tries >= AGE_CHECK_LIMITS.triesPerDay) {
      return NextResponse.json(
        {
          error:
            "You tried 3 times today. Try again tomorrow, or ask the curator for an in-person check at an event.",
        },
        { status: 429 },
      );
    }

    await ensureAgeCheckConsent(user.id, "age_check");

    const created = await prisma.ageCheck.create({
      data: { userId: user.id, challenge: pickChallenge() },
      select: { id: true, challenge: true },
    });

    return NextResponse.json(
      { ok: true, checkId: created.id, challenge: created.challenge },
      { status: 201 },
    );
  } catch (error) {
    return fail(error);
  }
}
