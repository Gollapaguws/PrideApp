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
    <div className="wrap space-y-8 py-10">
      <header className="space-y-2">
        <p className="kicker">Groups</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Find your people by country</h1>
        <p className="muted max-w-2xl">
          Join the group for your home country or the place you are travelling from. Groups show a
          member count only. There is no member list, and there is no group chat in this pilot.
        </p>
      </header>

      {viewer.state === "anon" ? (
        <div className="panel flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
          <span className="muted">Sign in and confirm you are 18+ to join a group.</span>
          <Link href="/signin" className="btn-solid">
            Sign in
          </Link>
        </div>
      ) : null}

      {viewer.state === "attest" ? (
        <div className="panel flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
          <span className="muted">Confirm you are 18+ before you join a group.</span>
          <Link href="/welcome" className="btn-solid">
            Confirm 18+
          </Link>
        </div>
      ) : null}

      {groups.length === 0 ? (
        <p className="panel p-6 muted">No groups are open yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map((group) => (
            <Link
              key={group.id}
              href={`/groups/${group.slug}`}
              className="card flex flex-col gap-3 p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip">
                  <span aria-hidden="true">{group.country.flag ?? ""}</span> {group.country.name}
                </span>
                {group.moderationState === "readonly" ? <span className="chip">Read only</span> : null}
                {joinedIds.has(group.id) ? (
                  <span className="chip" aria-current="true">
                    Joined
                  </span>
                ) : null}
              </div>
              <h2 className="serif text-xl">{group.name}</h2>
              {group.description ? <p className="muted text-sm">{group.description}</p> : null}
              <p className="text-xs faint">
                {group._count.members} {group._count.members === 1 ? "member" : "members"}
              </p>
            </Link>
          ))}
        </div>
      )}

      <p className="text-sm faint">
        Groups are for meeting people by country. To talk, use{" "}
        <Link href="/rooms" className="underline">
          Rooms
        </Link>
        . There are no private messages.
      </p>
    </div>
  );
}
