import { NextResponse } from "next/server";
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

type Context = { params: Promise<{ userId: string }> };

// Block a person. This is private: their messages are hidden from you and yours
// from them, and they are not told. Only the blocker can see or undo the row.
export async function POST(_request: Request, context: Context) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");
    const { userId } = await context.params;

    if (userId === user.id) {
      return NextResponse.json({ error: "You cannot block yourself." }, { status: 400 });
    }
    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, deletedAt: true },
    });
    if (!target || target.deletedAt) {
      return NextResponse.json({ error: "No such user." }, { status: 404 });
    }

    await prisma.relationship.upsert({
      where: {
        fromUserId_toUserId_kind: { fromUserId: user.id, toUserId: userId, kind: "BLOCK" },
      },
      update: { state: "active" },
      create: { fromUserId: user.id, toUserId: userId, kind: "BLOCK" },
    });

    // A block also closes any open Pride Connect chat between the two people.
    const [userAId, userBId] = user.id < userId ? [user.id, userId] : [userId, user.id];
    await prisma.connectMatch.updateMany({
      where: { userAId, userBId, closedAt: null },
      data: { closedAt: new Date(), closedByUserId: user.id },
    });

    return NextResponse.json({ ok: true, blocked: true }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError(401, "Sign in first.");
    const { userId } = await context.params;

    await prisma.relationship.deleteMany({
      where: { fromUserId: user.id, toUserId: userId, kind: "BLOCK" },
    });

    return NextResponse.json({ ok: true, blocked: false });
  } catch (error) {
    return fail(error);
  }
}
