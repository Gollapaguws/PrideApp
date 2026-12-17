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
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Rooms</p>
          <div className="pg-head-row">
            <div>
              <h1>Talk in the open</h1>
              <p className="pg-lead">
                Rooms are the only place where people talk in this pilot. There are no private
                messages. Every room has a member cap and a slow mode. Looking for people by country?
                See <Link href="/groups">Groups</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          {viewer.state === "anon" ? (
            <div className="pg-cta-row" style={{ marginBottom: 20 }}>
              <span>Sign in and confirm you are 18+ to read and post in rooms.</span>
              <Link href="/signin" className="pg-btn pg-btn--magenta">
                Sign in
              </Link>
            </div>
          ) : null}

          {viewer.state === "attest" ? (
            <div className="pg-cta-row" style={{ marginBottom: 20 }}>
              <span>Confirm you are 18+ before you enter rooms.</span>
              <Link href="/welcome" className="pg-btn pg-btn--magenta">
                Confirm 18+
              </Link>
            </div>
          ) : null}

          {rooms.length === 0 ? (
            <p className="pg-empty">No rooms are open yet.</p>
          ) : (
            <div className="pg-grid">
              {rooms.map((room) => (
                <Link key={room.id} href={`/rooms/${room.slug}`} className="pg-card">
                  <div className="pg-tags" style={{ marginTop: 0, marginBottom: 10 }}>
                    {room.topic ? <span className="pg-kicker-sm">{room.topic}</span> : null}
                    {room.isSample ? <span className="pg-chip pg-chip--warn">Sample room</span> : null}
                    {room.status === "READ_ONLY" ? <span className="pg-chip">Read only</span> : null}
                    {room.ageRestricted ? <span className="pg-chip">Adult ID check needed</span> : null}
                    {joinedIds.has(room.id) ? <span className="pg-chip pg-chip--on">Joined</span> : null}
                  </div>
                  <h2 className="pg-card-title" style={{ fontSize: "1.15rem" }}>
                    {room.name}
                  </h2>
                  {room.description ? <p className="pg-card-sub">{room.description}</p> : null}
                  <p className="pg-meta" style={{ marginTop: 10 }}>
                    {room._count.members} of {room.maxMembers} members · {room.slowModeSeconds}s slow
                    mode · No DMs
                  </p>
                </Link>
              ))}
            </div>
          )}

          <p className="pg-note">
            Rooms are text only. Do not post phone numbers, home addresses or ID numbers.
          </p>
        </div>
      </section>
    </div>
  );
}
