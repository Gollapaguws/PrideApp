import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { deleteConnectFile, readConnectFile } from "@/lib/connect-media";
import {
  CONNECT_LIMITS,
  connectEditLimitReached,
  connectEnabled,
  requireConnectUser,
  visibleProfileWhere,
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

type Context = { params: Promise<{ id: string }> };

// Serve one Connect photo to a signed-in member who passed the Connect gate.
// My own photo is served to me even while my profile is hidden, so I can manage
// it. Someone else's photo is served only while their profile can show in
// Discover. No public URL exists and nothing is cached.
export async function GET(_request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id } = await context.params;

    const photo = await prisma.connectPhoto.findFirst({
      where: {
        id,
        OR: [{ profile: { userId: user.id } }, { profile: visibleProfileWhere() }],
      },
      select: { path: true, mime: true },
    });
    if (!photo) {
      return NextResponse.json({ error: "No such photo." }, { status: 404 });
    }

    let data: Buffer;
    try {
      data = await readConnectFile(photo.path);
    } catch {
      return NextResponse.json({ error: "The file is gone." }, { status: 404 });
    }

    return new NextResponse(new Blob([new Uint8Array(data)], { type: photo.mime }), {
      status: 200,
      headers: {
        "content-type": photo.mime,
        "content-length": String(data.byteLength),
        "cache-control": "no-store, private",
        "x-content-type-options": "nosniff",
        "content-disposition": "inline",
      },
    });
  } catch (error) {
    return fail(error);
  }
}

// Remove one of my own photos. The file and the row go at once.
export async function DELETE(_request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id } = await context.params;

    const photo = await prisma.connectPhoto.findFirst({
      where: { id, profile: { userId: user.id } },
      select: { id: true, path: true, profileId: true },
    });
    if (!photo) {
      return NextResponse.json({ error: "No such photo." }, { status: 404 });
    }
    if (await connectEditLimitReached(user.id)) {
      return NextResponse.json(
        { error: `You reached the limit of ${CONNECT_LIMITS.editsPerDay} profile changes a day. Try again tomorrow.` },
        { status: 429 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.connectPhoto.delete({ where: { id: photo.id } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "connect.photo_removed",
          entity: "ConnectProfile",
          entityId: photo.profileId,
          after: { photoId: photo.id },
        },
      });
    });
    await deleteConnectFile(photo.path);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
