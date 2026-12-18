import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin } from "@/lib/admin";
import { connectEnabled } from "@/lib/connect";
import { readConnectFile } from "@/lib/connect-media";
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
 * Admin-only view of a Pride Connect photo, for the moderation queue. The
 * folder is private and no public URL exists. Each view writes an audit row.
 * Nothing is cached.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const admin = await requireAdmin();
    const { id } = await context.params;

    const photo = await prisma.connectPhoto.findUnique({
      where: { id },
      select: {
        id: true,
        path: true,
        mime: true,
        profileId: true,
        profile: { select: { userId: true } },
      },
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

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "connect.media_view",
        entity: "ConnectProfile",
        entityId: photo.profileId,
        after: { photoId: photo.id, userId: photo.profile.userId },
      },
    });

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
