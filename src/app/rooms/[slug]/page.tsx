import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlockedIds } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { AGE_RESTRICTED_MESSAGE } from "@/lib/age-check";
import {
  PAGE_SIZE,
  ROOM_RULES,
  canEnterRoom,
  getRoomViewer,
  messageSelect,
  roomGate,
  toPublicMessage,
} from "@/lib/rooms";
import RoomChat from "./room-chat";

export const dynamic = "force-dynamic";

export default async function RoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const room = await prisma.room.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      topic: true,
      status: true,
      maxMembers: true,
      slowModeSeconds: true,
      ageRestricted: true,
      isSample: true,
    },
  });
  if (!room || room.status === "CLOSED") notFound();

  const viewer = await getRoomViewer();
  const gate = roomGate(viewer, room);
  const allowed = canEnterRoom(viewer, room);
  const blockedIds = viewer.state === "ok" && allowed ? await getBlockedIds(viewer.user.id) : [];

  const [memberCount, membership, rows] = await Promise.all([
    prisma.roomMember.count({ where: { roomId: room.id } }),
    allowed && viewer.state === "ok"
      ? prisma.roomMember.findUnique({
          where: { roomId_userId: { userId: viewer.user.id, roomId: room.id } },
          select: { id: true },
        })
      : Promise.resolve(null),
    allowed && viewer.state === "ok"
      ? prisma.message.findMany({
          where: {
            roomId: room.id,
            ...(blockedIds.length > 0 ? { userId: { notIn: blockedIds } } : {}),
          },
          orderBy: { createdAt: "desc" },
          take: PAGE_SIZE,
          select: messageSelect,
        })
      : Promise.resolve([]),
  ]);

  const messages =
    allowed && viewer.state === "ok"
      ? rows
          .reverse()
          .map((row) => toPublicMessage(row, viewer.user.id))
      : [];

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <nav className="pg-crumb">
            <Link href="/rooms">Rooms</Link>
            {room.topic ? ` / ${room.topic}` : ""}
          </nav>
          <p className="pg-eyebrow">{room.topic ?? "Room"}</p>
          <h1>{room.name}</h1>
          {room.description ? <p className="pg-lead">{room.description}</p> : null}
          <div className="pg-tags">
            <span className="pg-tag">No DMs</span>
            <span className="pg-tag">{slowModeLabel(room.slowModeSeconds)} slow mode</span>
            {room.ageRestricted ? <span className="pg-tag">Adults with an ID check</span> : null}
            {room.status === "READ_ONLY" ? <span className="pg-tag">Read only</span> : null}
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <div className="pg-stack" style={{ gap: 20 }}>
            {room.isSample ? (
              <p className="pg-notice">
                Sample room. This room is invented for testing. Real messages are written by people who join.
              </p>
            ) : null}

            {viewer.state === "anon" ? (
              <div className="pg-cta-row">
                <span>Sign in and confirm you are 18+ to read and post in this room.</span>
                <Link href="/signin" className="pg-btn pg-btn--magenta">
                  Sign in
                </Link>
              </div>
            ) : null}

            {viewer.state === "attest" ? (
              <div className="pg-cta-row">
                <span>Confirm you are 18+ before you enter this room.</span>
                <Link href="/welcome" className="pg-btn pg-btn--magenta">
                  Confirm 18+
                </Link>
              </div>
            ) : null}

            {gate === "age" ? (
              <div className="pg-card pg-card--plain" style={{ padding: 20 }}>
                <p style={{ color: "var(--pg-dark-muted)", marginBottom: 10 }}>{AGE_RESTRICTED_MESSAGE}</p>
                <p className="pg-meta" style={{ marginBottom: 14 }}>
                  The check needs a live selfie and a photo of your ID. An admin looks at both and deletes
                  them after the decision. Your ID number is not stored.
                </p>
                <Link href="/account#adult-check" className="pg-btn pg-btn--magenta">
                  Pass the adult check
                </Link>
              </div>
            ) : null}

            {allowed && viewer.state === "ok" ? (
              <RoomChat
                slug={room.slug}
                initialMessages={messages}
                initialJoined={Boolean(membership)}
                initialMemberCount={memberCount}
                maxMembers={room.maxMembers}
                slowModeSeconds={room.slowModeSeconds}
                canPost={room.status === "OPEN"}
              />
            ) : null}

            <section className="pg-card pg-card--plain" style={{ padding: 20 }}>
              <h2 className="pg-section-title" style={{ fontSize: "1.1rem" }}>
                Room rules
              </h2>
              <ul
                style={{
                  listStyle: "disc",
                  paddingLeft: 20,
                  color: "var(--pg-dark-muted)",
                  fontSize: "0.9rem",
                  display: "grid",
                  gap: 4,
                }}
              >
                {ROOM_RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              <p className="pg-meta" style={{ marginTop: 12 }}>
                There are no private messages in this pilot. Anything you post is visible to every member of
                this room.
              </p>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}

function slowModeLabel(seconds: number) {
  if (seconds <= 0) return "No";
  if (seconds < 60) return `${seconds}s`;
  return `${Math.round(seconds / 60)}m`;
}
