import { NextResponse } from "next/server";
import { deleteCheckFiles } from "@/lib/age-check";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin, requireReason } from "@/lib/admin";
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
 * Decide an identity and age check.
 *
 * A pass needs all four: the admin saw a live person in the selfie, the ID
 * photo matches that person, the ID shows a date of birth of 18 or older, and
 * the ID looks genuine and is not expired.
 * The photos and their rows are deleted in the same request. Only the decision
 * stays. An admin may not review their own check.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as
      | {
          action?: unknown;
          livenessConfirmed?: unknown;
          photoMatched?: unknown;
          dobConfirmed?: unknown;
          documentValid?: unknown;
          reason?: unknown;
        }
      | null;

    const action = body?.action;
    if (action !== "pass" && action !== "reject") {
      return NextResponse.json({ error: "Send action: pass or reject." }, { status: 400 });
    }
    const reason = requireReason(body?.reason);
    const livenessConfirmed = body?.livenessConfirmed;
    const photoMatched = body?.photoMatched;
    const dobConfirmed = body?.dobConfirmed;
    const documentValid = body?.documentValid;
    if (
      typeof livenessConfirmed !== "boolean" ||
      typeof photoMatched !== "boolean" ||
      typeof dobConfirmed !== "boolean" ||
      typeof documentValid !== "boolean"
    ) {
      return NextResponse.json(
        { error: "Send the four tick results as true or false." },
        { status: 400 },
      );
    }
    if (
      action === "pass" &&
      !(livenessConfirmed && photoMatched && dobConfirmed && documentValid)
    ) {
      return NextResponse.json(
        {
          error:
            "To pass, tick all four: live selfie, ID photo matches, date of birth 18 or older, and ID valid.",
        },
        { status: 400 },
      );
    }

    const check = await prisma.ageCheck.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        state: true,
        files: { select: { id: true, path: true, kind: true } },
        user: { select: { ageVerifiedAt: true } },
      },
    });
    if (!check) {
      return NextResponse.json({ error: "No such check." }, { status: 404 });
    }
    if (check.state !== "PENDING") {
      return NextResponse.json({ error: "This check was already decided." }, { status: 409 });
    }
    if (check.userId === admin.id) {
      return NextResponse.json(
        { error: "Ask another admin to review your own check." },
        { status: 403 },
      );
    }
    const hasSelfie = check.files.some((file) => file.kind === "SELFIE");
    const hasId = check.files.some((file) => file.kind === "ID_FRONT");
    if (!hasSelfie || !hasId) {
      return NextResponse.json(
        { error: "This check has no selfie or no ID photo yet." },
        { status: 409 },
      );
    }

    const passed = action === "pass";
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.ageCheck.update({
        where: { id: check.id },
        data: {
          state: passed ? "PASSED" : "FAILED",
          livenessConfirmed,
          photoMatched,
          dobConfirmed,
          documentValid,
          reviewedById: admin.id,
          reviewedAt: now,
          reason,
        },
      });

      if (passed) {
        await tx.user.update({
          where: { id: check.userId },
          data: { ageVerifiedAt: now },
        });
      }

      // The media rows go now. The files on disk go right after this transaction.
      await tx.ageCheckFile.deleteMany({ where: { checkId: check.id } });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: passed ? "age_check.passed" : "age_check.failed",
          entity: "AgeCheck",
          entityId: check.id,
          before: { state: "PENDING" },
          after: {
            state: passed ? "PASSED" : "FAILED",
            userId: check.userId,
            livenessConfirmed,
            photoMatched,
            dobConfirmed,
            documentValid,
            fileCount: check.files.length,
            reason,
          },
        },
      });

      await tx.moderationLog.create({
        data: {
          actorId: admin.id,
          action: passed ? "age.check_pass" : "age.check_fail",
          targetType: "User",
          targetId: check.userId,
          reason,
        },
      });
    });

    await deleteCheckFiles(check.files);

    return NextResponse.json({ ok: true, state: passed ? "PASSED" : "FAILED" });
  } catch (error) {
    return fail(error);
  }
}
