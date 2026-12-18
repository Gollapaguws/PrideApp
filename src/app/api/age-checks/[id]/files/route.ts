import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { AGE_CHECK_LIMITS, deleteCheckFiles, hasAgeCheckConsent } from "@/lib/age-check";
import {
  MAX_MEDIA_BYTES,
  MAX_SELFIE_FRAMES,
  MIN_MEDIA_BYTES,
  deleteAgeCheckFile,
  saveAgeCheckFile,
  sniffImage,
} from "@/lib/age-check-media";
import { AuthError, getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import { notifyAdminsOfAgeCheck } from "@/lib/push";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

type PendingFile = { kind: "SELFIE" | "ID_FRONT" | "ID_BACK"; bytes: Uint8Array; ext: string; mime: string };

async function readUpload(value: FormDataEntryValue | null, label: string) {
  if (!(value instanceof File)) return { ok: false as const, error: `Send a photo for ${label}.` };
  if (value.size < MIN_MEDIA_BYTES) {
    return { ok: false as const, error: `The photo for ${label} is empty. Take it again.` };
  }
  if (value.size > MAX_MEDIA_BYTES) {
    return { ok: false as const, error: `The photo for ${label} is larger than 5 MB.` };
  }
  const bytes = new Uint8Array(await value.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) {
    return { ok: false as const, error: `The file for ${label} is not a JPEG, PNG or WebP image.` };
  }
  return { ok: true as const, value: { bytes, ext: type.ext, mime: type.mime } };
}

/**
 * Attach photos to a pending check: selfie frames plus the ID document.
 * Every upload replaces earlier files on the same pending check. The files are
 * written to the private media folder; the ID number is never read or stored.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const written: string[] = [];
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");
    const { id } = await context.params;

    const check = await prisma.ageCheck.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        state: true,
        createdAt: true,
        files: { select: { id: true, path: true } },
      },
    });
    if (!check || check.userId !== user.id) {
      return NextResponse.json({ error: "No such check." }, { status: 404 });
    }
    if (check.state !== "PENDING") {
      return NextResponse.json({ error: "This check was already decided." }, { status: 409 });
    }
    const ageMs = Date.now() - check.createdAt.getTime();
    if (ageMs > AGE_CHECK_LIMITS.pendingHours * 60 * 60 * 1000) {
      await deleteCheckFiles(check.files);
      await prisma.ageCheck.delete({ where: { id: check.id } });
      return NextResponse.json(
        { error: "This check expired. Start the check again." },
        { status: 409 },
      );
    }
    if (!(await hasAgeCheckConsent(user.id))) {
      return NextResponse.json(
        { error: "Tick the consent box first. Nothing is ticked for you." },
        { status: 400 },
      );
    }

    const form = await request.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ error: "Send the photos as a form." }, { status: 400 });
    }

    const uploads: PendingFile[] = [];

    const selfies = form.getAll("selfie");
    if (selfies.length < 1 || selfies.length > MAX_SELFIE_FRAMES) {
      return NextResponse.json(
        { error: `Send 1 to ${MAX_SELFIE_FRAMES} live selfie frames.` },
        { status: 400 },
      );
    }
    for (const entry of selfies) {
      const read = await readUpload(entry, "the live selfie");
      if (!read.ok) return NextResponse.json({ error: read.error }, { status: 400 });
      uploads.push({ kind: "SELFIE", ...read.value });
    }

    const idFront = await readUpload(form.get("idFront"), "the front of your ID");
    if (!idFront.ok) return NextResponse.json({ error: idFront.error }, { status: 400 });
    uploads.push({ kind: "ID_FRONT", ...idFront.value });

    const backEntry = form.get("idBack");
    if (backEntry !== null && (typeof backEntry !== "string" || backEntry.length > 0)) {
      const idBack = await readUpload(backEntry, "the back of your ID");
      if (!idBack.ok) return NextResponse.json({ error: idBack.error }, { status: 400 });
      uploads.push({ kind: "ID_BACK", ...idBack.value });
    }

    // Replace any earlier files on this pending check before writing the new set.
    await deleteCheckFiles(check.files);
    await prisma.ageCheckFile.deleteMany({ where: { checkId: check.id } });

    const rows: { checkId: string; kind: string; path: string; mime: string; size: number }[] = [];
    for (const item of uploads) {
      const relativePath = `${check.id}/${randomUUID()}.${item.ext}`;
      await saveAgeCheckFile(relativePath, item.bytes);
      written.push(relativePath);
      rows.push({
        checkId: check.id,
        kind: item.kind,
        path: relativePath,
        mime: item.mime,
        size: item.bytes.byteLength,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.ageCheckFile.createMany({ data: rows });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "age_check.submitted",
          entity: "AgeCheck",
          entityId: check.id,
          after: { kinds: rows.map((row) => row.kind) },
        },
      });
    });

    // Tell admins who turned on push notifications. A push failure never blocks
    // the upload: the check is already saved in the review queue.
    try {
      await notifyAdminsOfAgeCheck();
    } catch (error) {
      console.error("Age check push failed:", error);
    }

    return NextResponse.json({ ok: true, files: rows.length }, { status: 201 });
  } catch (error) {
    await Promise.all(written.map((item) => deleteAgeCheckFile(item)));
    return fail(error);
  }
}
