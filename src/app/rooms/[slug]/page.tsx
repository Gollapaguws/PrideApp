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
    <div className="wrap space-y-6 py-10">
      <nav className="text-sm muted">
        <Link href="/rooms" className="underline">
          Rooms
        </Link>
        {room.topic ? ` / ${room.topic}` : ""}
      </nav>

      {room.isSample ? (
        <p className="panel border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Sample room. This room is invented for testing. Real messages are written by people who join.
        </p>
      ) : null}

      <header className="space-y-2">
        <h1 className="text-[clamp(28px,4vw,40px)] leading-tight">{room.name}</h1>
        {room.description ? <p className="muted max-w-2xl">{room.description}</p> : null}
        <div className="flex flex-wrap gap-2">
          {room.topic ? <span className="tag">{room.topic}</span> : null}
          <span className="chip">No DMs</span>
          <span className="chip">{slowModeLabel(room.slowModeSeconds)} slow mode</span>
          {room.ageRestricted ? <span className="chip">Adults with an ID check</span> : null}
          {room.status === "READ_ONLY" ? <span className="chip">Read only</span> : null}
        </div>
      </header>

      {viewer.state === "anon" ? (
        <div className="panel space-y-3 p-5 text-sm">
          <p className="muted">Sign in and confirm you are 18+ to read and post in this room.</p>
          <Link href="/signin" className="btn-solid inline-block">
            Sign in
          </Link>
        </div>
      ) : null}

      {viewer.state === "attest" ? (
        <div className="panel space-y-3 p-5 text-sm">
          <p className="muted">Confirm you are 18+ before you enter this room.</p>
          <Link href="/welcome" className="btn-solid inline-block">
            Confirm 18+
          </Link>
        </div>
      ) : null}

      {gate === "age" ? (
        <div className="panel space-y-3 p-5 text-sm">
          <p className="muted">{AGE_RESTRICTED_MESSAGE}</p>
          <p className="text-xs faint">
            The check needs a live selfie and a photo of your ID. An admin looks at both and deletes
            them after the decision. Your ID number is not stored.
          </p>
          <Link href="/account#adult-check" className="btn-solid inline-block">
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

      <section className="panel space-y-2 p-5 text-sm">
        <h2 className="serif text-lg">Room rules</h2>
        <ul className="muted list-disc space-y-1 pl-5">
          {ROOM_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <p className="text-xs faint">
          There are no private messages in this pilot. Anything you post is visible to every member of this room.
        </p>
      </section>
    </div>
  );
}

function slowModeLabel(seconds: number) {
  if (seconds <= 0) return "No";
  if (seconds < 60) return `${seconds}s`;
  return `${Math.round(seconds / 60)}m`;
}
