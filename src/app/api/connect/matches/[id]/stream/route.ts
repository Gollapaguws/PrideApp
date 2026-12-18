import { NextResponse } from "next/server";
import { AuthError } from "@/lib/age-gate";
import { connectEnabled, requireConnectUser } from "@/lib/connect";
import {
  CHAT_LIMITS,
  chatMessageSelect,
  isPartnerTyping,
  markChatRead,
  myReadUpTo,
  openChat,
  serialiseChatMessage,
} from "@/lib/connect-chat";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const SNAPSHOT = 200;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The live chat feed. One server-sent-events stream per open chat: new messages,
// the other person typing and read marks arrive without a refresh. The stream
// ends when the match closes or the tab goes away.
export async function GET(request: Request, context: Context) {
  if (!connectEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let me: string;
  let matchId: string;
  let partnerId: string;
  try {
    const user = await requireConnectUser();
    me = user.id;
    const { id } = await context.params;
    matchId = id;
    const chat = await openChat(id, user.id);
    if ("error" in chat) {
      return NextResponse.json({ error: chat.error }, { status: chat.status });
    }
    partnerId = chat.partnerId;
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }

  const encoder = new TextEncoder();
  const sent = new Set<string>();
  let stopped = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const push = (payload: Record<string, unknown>) => {
        if (stopped) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          stopped = true;
        }
      };
      const stop = () => {
        stopped = true;
      };
      request.signal.addEventListener("abort", stop);

      try {
        const snapshot = await prisma.connectMessage.findMany({
          where: { matchId },
          orderBy: { createdAt: "asc" },
          take: SNAPSHOT,
          select: chatMessageSelect,
        });
        for (const row of snapshot) sent.add(row.id);
        push({
          messages: snapshot.map((row) => serialiseChatMessage(row, me)),
          typing: await isPartnerTyping(matchId, partnerId),
          readUpTo: await myReadUpTo(matchId, me),
        });
        await markChatRead(matchId, partnerId);

        let lastTyping: boolean | null = null;
        let lastRead: string | null = null;
        let ticks = 0;

        while (!stopped) {
          await sleep(CHAT_LIMITS.tickMs);
          if (stopped) break;
          ticks += 1;

          const match = await prisma.connectMatch.findUnique({
            where: { id: matchId },
            select: { closedAt: true },
          });
          if (!match || match.closedAt) {
            push({ messages: [], closed: true });
            break;
          }

          const recent = await prisma.connectMessage.findMany({
            where: { matchId },
            orderBy: { createdAt: "desc" },
            take: 100,
            select: chatMessageSelect,
          });
          const fresh = recent.filter((row) => !sent.has(row.id)).reverse();
          if (fresh.length > 0) {
            for (const row of fresh) sent.add(row.id);
            push({ messages: fresh.map((row) => serialiseChatMessage(row, me)) });
            await markChatRead(matchId, partnerId);
          }

          const typing = await isPartnerTyping(matchId, partnerId);
          if (typing !== lastTyping) {
            lastTyping = typing;
            push({ messages: [], typing });
          }

          const readUpTo = await myReadUpTo(matchId, me);
          if (readUpTo !== lastRead) {
            lastRead = readUpTo;
            push({ messages: [], readUpTo });
          }

          if (ticks % 10 === 0) controller.enqueue(encoder.encode(": ping\n\n"));
        }
      } catch (error) {
        if (!stopped) console.error("[connect] chat stream failed", error);
      } finally {
        request.signal.removeEventListener("abort", stop);
        stopped = true;
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      }
    },
    cancel() {
      stopped = true;
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
