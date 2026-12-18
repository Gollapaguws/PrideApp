import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connectEnabled, getConnectAccess } from "@/lib/connect";
import { getBlockedIds } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pride Connect matches | PrideApp.Site",
  robots: { index: false, follow: false },
};

export default async function ConnectMatchesPage() {
  if (!connectEnabled()) notFound();

  const access = await getConnectAccess();
  if (access.state !== "ok") redirect("/connect");

  const me = access.user.id;
  const blockedIds = await getBlockedIds(me);

  const matches = await prisma.connectMatch.findMany({
    where: {
      closedAt: null,
      OR: [{ userAId: me }, { userBId: me }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      userAId: true,
      userBId: true,
      createdAt: true,
      userA: {
        select: {
          id: true,
          connectProfile: {
            select: {
              displayName: true,
              photos: { orderBy: { sortOrder: "asc" }, take: 1, select: { id: true } },
            },
          },
        },
      },
      userB: {
        select: {
          id: true,
          connectProfile: {
            select: {
              displayName: true,
              photos: { orderBy: { sortOrder: "asc" }, take: 1, select: { id: true } },
            },
          },
        },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, kind: true, senderId: true, removedAt: true },
      },
    },
  });

  const rows = matches
    .filter((match) => {
      const partnerId = match.userAId === me ? match.userBId : match.userAId;
      return !blockedIds.includes(partnerId);
    })
    .map((match) => {
      const partner = match.userAId === me ? match.userB : match.userA;
      const photo = partner.connectProfile?.photos[0];
      const last = match.messages[0];
      return {
        id: match.id,
        partnerName: partner.connectProfile?.displayName ?? "Member",
        photoId: photo?.id ?? null,
        preview: last
          ? `${last.senderId === me ? "You: " : ""}${
              last.removedAt
                ? "[removed]"
                : last.body ||
                  (last.kind === "photo"
                    ? "Sent a photo"
                    : last.kind === "voice"
                      ? "Sent a voice note"
                      : "")
            }`
          : "You matched. Say hello.",
      };
    });

  return (
    <div className="pg pg-matches-page">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/connect">Pride Connect</Link> / Matches
          </nav>
          <p className="pg-eyebrow">Both of you tapped Interested</p>
          <h1>Matches</h1>
          <p className="pg-lead">
            A chat opens only when two people tap Interested. Send text, a photo or a voice note.
            Unmatch hides the chat for both people at once.
          </p>
          <div className="pg-actions">
            <Link href="/connect/discover" className="pg-btn pg-btn--ghost">
              Discover
            </Link>
            <Link href="/connect/profile" className="pg-btn pg-btn--ghost">
              My profile
            </Link>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          {rows.length === 0 ? (
            <p className="pg-empty">
              No matches yet. Tap Interested on a profile in{" "}
              <Link href="/connect/discover">Discover</Link>. If they tap back, the chat opens here.
            </p>
          ) : (
            <ul className="pg-stack" style={{ gap: 10 }}>
              {rows.map((row) => (
                <li key={row.id}>
                  <Link
                    href={`/connect/matches/${encodeURIComponent(row.id)}`}
                    className="pg-card pg-card--plain flex items-center gap-4"
                    style={{ padding: "14px 16px" }}
                  >
                    {row.photoId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/connect/photos/${encodeURIComponent(row.photoId)}`}
                        alt=""
                        className="pg-photo-thumb"
                        style={{ width: 64, height: 80 }}
                      />
                    ) : (
                      <span className="pg-photo-thumb" style={{ width: 64, height: 80 }} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="pg-card-title" style={{ display: "block", marginBottom: 2 }}>
                        {row.partnerName}
                      </span>
                      <span className="pg-meta" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {row.preview}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="pg-note">
            <Link href="/sos">SOS</Link> · Block and report are always free.
          </p>
        </div>
      </section>
    </div>
  );
}
