import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { connectEnabled, requireConnectUser } from "@/lib/connect";
import { openChat } from "@/lib/connect-chat";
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

// "I am typing" for the other person in this chat. The row goes stale on its own
// after a few seconds, and sending a message clears it.
export async function POST(_request: Request, context: Context) {
  try {
    if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const user = await requireConnectUser();
    const { id } = await context.params;

    const chat = await openChat(id, user.id);
    if ("error" in chat) {
      return NextResponse.json({ error: chat.error }, { status: chat.status });
    }

    await prisma.connectTyping.upsert({
      where: { matchId_userId: { matchId: chat.match.id, userId: user.id } },
      update: { updatedAt: new Date() },
      create: { matchId: chat.match.id, userId: user.id },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
