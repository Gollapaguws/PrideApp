import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getRoomViewer } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const viewer = await getRoomViewer();

  const rooms = await prisma.room.findMany({
    where: { status: { not: "CLOSED" } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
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
      _count: { select: { members: true } },
    },
  });

  const joinedIds = new Set<string>();
  if (viewer.state === "ok" && rooms.length > 0) {
    const memberships = await prisma.roomMember.findMany({
      where: { userId: viewer.user.id, roomId: { in: rooms.map((room) => room.id) } },
      select: { roomId: true },
    });
    for (const row of memberships) joinedIds.add(row.roomId);
  }

  return (
    <div className="wrap space-y-8 py-10">
      <header className="space-y-2">
        <p className="kicker">Rooms</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Talk in the open</h1>
        <p className="muted max-w-2xl">
          Rooms are the only place where people talk in this pilot. There are no private messages.
          Every room has a member cap and a slow mode. Looking for people by country? See{" "}
          <Link href="/groups" className="underline">
            Groups
          </Link>
          .
        </p>
      </header>

      {viewer.state === "anon" ? (
        <div className="panel flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
          <span className="muted">Sign in and confirm you are 18+ to read and post in rooms.</span>
          <Link href="/signin" className="btn-solid">
            Sign in
          </Link>
        </div>
      ) : null}

      {viewer.state === "attest" ? (
        <div className="panel flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
          <span className="muted">Confirm you are 18+ before you enter rooms.</span>
          <Link href="/welcome" className="btn-solid">
            Confirm 18+
          </Link>
        </div>
      ) : null}

      {rooms.length === 0 ? (
        <p className="panel p-6 muted">No rooms are open yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {rooms.map((room) => (
            <Link key={room.id} href={`/rooms/${room.slug}`} className="card flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                {room.topic ? <span className="tag">{room.topic}</span> : null}
                {room.isSample ? (
                  <span className="chip border-amber-500/40 bg-amber-500/10 text-amber-200">Sample room</span>
                ) : null}
                {room.status === "READ_ONLY" ? <span className="chip">Read only</span> : null}
                {room.ageRestricted ? <span className="chip">Adult ID check needed</span> : null}
                {joinedIds.has(room.id) ? <span className="chip" aria-current="true">Joined</span> : null}
              </div>
              <h2 className="serif text-[22px] leading-snug">{room.name}</h2>
              {room.description ? <p className="muted text-sm">{room.description}</p> : null}
              <p className="text-xs faint">
                {room._count.members} of {room.maxMembers} members · {room.slowModeSeconds}s slow mode · No DMs
              </p>
            </Link>
          ))}
        </div>
      )}

      <p className="text-xs faint">
        Rooms are text only. Do not post phone numbers, home addresses or ID numbers.
      </p>
    </div>
  );
}
