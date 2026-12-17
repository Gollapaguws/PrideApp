import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getGroupViewer } from "@/lib/groups";

export const dynamic = "force-dynamic";

export default async function GroupsPage() {
  const viewer = await getGroupViewer();

  const groups = await prisma.group.findMany({
    where: { moderationState: { not: "closed" } },
    orderBy: [{ country: { name: "asc" } }],
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      moderationState: true,
      country: { select: { name: true, flag: true } },
      _count: { select: { members: true } },
    },
  });

  const joinedIds = new Set<string>();
  if (viewer.state === "ok" && groups.length > 0) {
    const memberships = await prisma.groupMember.findMany({
      where: { userId: viewer.userId, groupId: { in: groups.map((group) => group.id) } },
      select: { groupId: true },
    });
    for (const row of memberships) joinedIds.add(row.groupId);
  }

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Groups</p>
          <div className="pg-head-row">
            <div>
              <h1>Find your people by country</h1>
              <p className="pg-lead">
                Join the group for your home country or the place you are travelling from. Groups
                show a member count only. There is no member list, and there is no group chat in this
                pilot.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          {viewer.state === "anon" ? (
            <div className="pg-cta-row" style={{ marginBottom: 20 }}>
              <span>Sign in and confirm you are 18+ to join a group.</span>
              <Link href="/signin" className="pg-btn pg-btn--magenta">
                Sign in
              </Link>
            </div>
          ) : null}

          {viewer.state === "attest" ? (
            <div className="pg-cta-row" style={{ marginBottom: 20 }}>
              <span>Confirm you are 18+ before you join a group.</span>
              <Link href="/welcome" className="pg-btn pg-btn--magenta">
                Confirm 18+
              </Link>
            </div>
          ) : null}

          {groups.length === 0 ? (
            <p className="pg-empty">No groups are open yet.</p>
          ) : (
            <div className="pg-grid">
              {groups.map((group) => (
                <Link key={group.id} href={`/groups/${group.slug}`} className="pg-card">
                  <div className="pg-tags" style={{ marginTop: 0, marginBottom: 10 }}>
                    <span className="pg-chip">
                      <span aria-hidden="true">{group.country.flag ?? ""}</span> {group.country.name}
                    </span>
                    {group.moderationState === "readonly" ? (
                      <span className="pg-chip">Read only</span>
                    ) : null}
                    {joinedIds.has(group.id) ? (
                      <span className="pg-chip pg-chip--on">Joined</span>
                    ) : null}
                  </div>
                  <h2 className="pg-card-title" style={{ fontSize: "1.15rem" }}>
                    {group.name}
                  </h2>
                  {group.description ? <p className="pg-card-sub">{group.description}</p> : null}
                  <p className="pg-meta" style={{ marginTop: 10 }}>
                    {group._count.members} {group._count.members === 1 ? "member" : "members"}
                  </p>
                </Link>
              ))}
            </div>
          )}

          <p className="pg-note">
            Groups are for meeting people by country. To talk, use <Link href="/rooms">Rooms</Link>.
            There are no private messages.
          </p>
        </div>
      </section>
    </div>
  );
}
