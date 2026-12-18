import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { connectEnabled, requireConnectUser } from "@/lib/connect";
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

// Unmatch. The chat hides at once for both people. The row and its messages
// stay for moderators only.
export async function DELETE(_request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id } = await context.params;

    const match = await prisma.connectMatch.findUnique({
      where: { id },
      select: { id: true, userAId: true, userBId: true, closedAt: true },
    });
    if (!match || (match.userAId !== user.id && match.userBId !== user.id)) {
      return NextResponse.json({ error: "No such chat." }, { status: 404 });
    }
    if (match.closedAt) {
      return NextResponse.json({ ok: true });
    }

    await prisma.$transaction(async (tx) => {
      await tx.connectMatch.update({
        where: { id: match.id },
        data: { closedAt: new Date(), closedByUserId: user.id },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "connect.match_closed",
          entity: "ConnectMatch",
          entityId: match.id,
          after: { closedByUserId: user.id },
        },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
