import { NextResponse } from "next/server";
import { readAgeCheckFile } from "@/lib/age-check-media";
import { AuthError } from "@/lib/age-gate";
import { requireAdmin } from "@/lib/admin";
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
 * Admin-only media view for a pending check. The folder is private and no
 * public URL exists. Each view writes an audit row. Nothing is cached.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> },
) {
  try {
    const admin = await requireAdmin();
    const { id, fileId } = await context.params;

    const file = await prisma.ageCheckFile.findFirst({
      where: { id: fileId, checkId: id },
      select: {
        id: true,
        path: true,
        mime: true,
        kind: true,
        check: { select: { userId: true, state: true } },
      },
    });
    if (!file) {
      return NextResponse.json({ error: "No such file." }, { status: 404 });
    }
    if (file.check.state !== "PENDING") {
      return NextResponse.json({ error: "The photos were deleted after the decision." }, { status: 404 });
    }

    let data: Buffer;
    try {
      data = await readAgeCheckFile(file.path);
    } catch {
      return NextResponse.json({ error: "The file is gone." }, { status: 404 });
    }

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "age_check.media_view",
        entity: "AgeCheck",
        entityId: id,
        after: { fileId: file.id, kind: file.kind, userId: file.check.userId },
      },
    });

    return new NextResponse(new Blob([new Uint8Array(data)], { type: file.mime }), {
      status: 200,
      headers: {
        "content-type": file.mime,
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
