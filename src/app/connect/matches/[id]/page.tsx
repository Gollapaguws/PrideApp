import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CONNECT_CLOSED_MESSAGE, connectEnabled, getConnectAccess } from "@/lib/connect";
import { chatMessageSelect, serialiseChatMessage, type ChatMessage } from "@/lib/connect-chat";
import { getBlockedIds } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import ConnectChat from "./connect-chat";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pride Connect chat | PrideApp.Site",
  robots: { index: false, follow: false },
};

export default async function ConnectChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!connectEnabled()) notFound();

  const access = await getConnectAccess();
  if (access.state !== "ok") redirect("/connect");

  const me = access.user.id;
  const { id } = await params;

  const match = await prisma.connectMatch.findUnique({
    where: { id },
    select: {
      id: true,
      userAId: true,
      userBId: true,
      closedAt: true,
      userA: {
        select: {
          id: true,
          connectProfile: { select: { displayName: true } },
        },
      },
      userB: {
        select: {
          id: true,
          connectProfile: { select: { displayName: true } },
        },
      },
    },
  });
  if (!match || (match.userAId !== me && match.userBId !== me)) notFound();

  const partner = match.userAId === me ? match.userB : match.userA;
  const partnerName = partner.connectProfile?.displayName ?? "Member";

  const closed = Boolean(match.closedAt);
  let blocked = false;
  let messages: ChatMessage[] = [];

  if (!closed) {
    const blockedIds = await getBlockedIds(me);
    blocked = blockedIds.includes(partner.id);
  }
  if (!closed && !blocked) {
    const rows = await prisma.connectMessage.findMany({
      where: { matchId: match.id },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: chatMessageSelect,
    });
    messages = rows.map((row) => serialiseChatMessage(row, me));
  }

  return (
    <div className="pg pg-chat-page">
      <section className="pg-band pg-band--dark">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/connect/matches">Matches</Link> / Chat
          </nav>
          <div className="pg-head-row">
            <div>
              <p className="pg-eyebrow">Pride Connect chat</p>
              <h1>{partnerName}</h1>
              <div className="pg-tags">
                <span className="pg-tag">Verified adult</span>
                <span className="pg-tag">Photos &amp; voice</span>
                <span className="pg-tag">Live</span>
                <span className="pg-tag">No paid features</span>
              </div>
            </div>
            <div className="pg-actions" style={{ marginTop: 0 }}>
              <Link href="/sos" className="pg-btn pg-btn--ghost">
                SOS
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          {closed || blocked ? (
            <div className="pg-stack" style={{ gap: 14 }}>
              <p className="pg-notice">{CONNECT_CLOSED_MESSAGE} Go back to your matches or Discover.</p>
              <div className="pg-actions" style={{ marginTop: 0 }}>
                <Link href="/connect/matches" className="pg-btn pg-btn--ghost">
                  Matches
                </Link>
                <Link href="/connect/discover" className="pg-btn pg-btn--ghost">
                  Discover
                </Link>
              </div>
            </div>
          ) : (
            <ConnectChat
              matchId={match.id}
              partnerName={partnerName}
              partnerUserId={partner.id}
              initialMessages={messages}
            />
          )}
        </div>
      </section>
    </div>
  );
}
