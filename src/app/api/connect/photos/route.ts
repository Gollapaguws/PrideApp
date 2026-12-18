import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { sniffImage } from "@/lib/age-check-media";
import { AuthError } from "@/lib/age-gate";
import { CONNECT_MEDIA_MIN_BYTES, deleteConnectFile, saveConnectFile } from "@/lib/connect-media";
import {
  CONNECT_LIMITS,
  connectEditLimitReached,
  connectEnabled,
  requireConnectUser,
} from "@/lib/connect";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Add one Connect photo (JPEG, PNG or WebP, up to 5 MB, 3 per profile).
// The file goes to the private volume. Nothing is served from public/.
export async function POST(request: Request) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();

    const profile = await prisma.connectProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, _count: { select: { photos: true } }, photos: { select: { sortOrder: true } } },
    });
    if (!profile) {
      return NextResponse.json({ error: "Save your profile first, then add photos." }, { status: 400 });
    }
    if (profile._count.photos >= CONNECT_LIMITS.photosMax) {
      return NextResponse.json(
        { error: `You can have up to ${CONNECT_LIMITS.photosMax} photos. Remove one first.` },
        { status: 400 },
      );
    }
    if (await connectEditLimitReached(user.id)) {
      return NextResponse.json(
        { error: `You reached the limit of ${CONNECT_LIMITS.editsPerDay} profile changes a day. Try again tomorrow.` },
        { status: 429 },
      );
    }

    const form = await request.formData().catch(() => null);
    const file = form?.get("photo");
    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ error: "Pick a photo to upload." }, { status: 400 });
    }
    if (file.size < CONNECT_MEDIA_MIN_BYTES || file.size > CONNECT_LIMITS.photoBytes) {
      return NextResponse.json({ error: "The photo must be 5 MB or smaller." }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength < CONNECT_MEDIA_MIN_BYTES || bytes.byteLength > CONNECT_LIMITS.photoBytes) {
      return NextResponse.json({ error: "The photo must be 5 MB or smaller." }, { status: 400 });
    }
    const kind = sniffImage(bytes);
    if (!kind) {
      return NextResponse.json({ error: "Use a JPEG, PNG or WebP photo." }, { status: 400 });
    }

    const relativePath = `${user.id}/${profile.id}-${randomBytes(8).toString("hex")}.${kind.ext}`;
    await saveConnectFile(relativePath, bytes);

    const nextOrder =
      profile.photos.reduce((max, photo) => Math.max(max, photo.sortOrder), -1) + 1;

    let photo;
    try {
      photo = await prisma.$transaction(async (tx) => {
        const created = await tx.connectPhoto.create({
          data: {
            profileId: profile.id,
            sortOrder: nextOrder,
            path: relativePath,
            mime: kind.mime,
            size: bytes.byteLength,
          },
          select: { id: true, sortOrder: true },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "connect.photo_added",
            entity: "ConnectProfile",
            entityId: profile.id,
            after: { photoId: created.id, sortOrder: created.sortOrder },
          },
        });
        return created;
      });
    } catch (error) {
      await deleteConnectFile(relativePath);
      throw error;
    }

    return NextResponse.json({ ok: true, photo }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
