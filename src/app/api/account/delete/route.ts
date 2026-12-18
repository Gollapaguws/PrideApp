import { NextResponse } from "next/server";
import { AuthError, getSessionUser, SESSION_COOKIE } from "@/lib/age-gate";
import { deleteConnectFile } from "@/lib/connect-media";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fail(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

// Self-service deletion.
//
// The account leaves every public surface at once: the profile is cleared, RSVPs
// are cancelled, sessions end, and the row is marked deleted. The row stays, with
// no personal detail, so audit rows still make sense. Full purge follows.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");

    const body = (await request.json().catch(() => null)) as { confirm?: unknown } | null;
    if (body?.confirm !== "DELETE") {
      return NextResponse.json({ error: "Type DELETE to confirm." }, { status: 400 });
    }

    const now = new Date();
    const anonEmail = `deleted-${user.id}@deleted.invalid`;

    // Connect photos go from disk at once. The profile row goes too, so the
    // person leaves Discover straight away. Matches close for both people.
    const connectPhotos = await prisma.connectPhoto.findMany({
      where: { profile: { userId: user.id } },
      select: { path: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.profile.deleteMany({ where: { userId: user.id } });
      await tx.connectProfile.deleteMany({ where: { userId: user.id } });
      await tx.connectMatch.updateMany({
        where: {
          OR: [{ userAId: user.id }, { userBId: user.id }],
          closedAt: null,
        },
        data: { closedAt: now, closedByUserId: user.id },
      });
      await tx.rsvp.updateMany({
        where: { userId: user.id },
        data: { status: "CANCELLED" },
      });
      await tx.trustedContact.deleteMany({ where: { userId: user.id } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.pushSubscription.deleteMany({ where: { userId: user.id } });
      await tx.user.update({
        where: { id: user.id },
        data: {
          email: anonEmail,
          phone: null,
          status: "deleted",
          deletedAt: now,
          is18Plus: false,
          ageVerifiedAt: null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "user.self_deleted",
          entity: "User",
          entityId: user.id,
          after: { deletedAt: now },
        },
      });
    });

    for (const photo of connectPhotos) {
      await deleteConnectFile(photo.path);
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    return fail(error);
  }
}
