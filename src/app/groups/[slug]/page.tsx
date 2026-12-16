import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getGroupViewer } from "@/lib/groups";
import GroupJoin from "./group-join";

export const dynamic = "force-dynamic";

export default async function GroupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const group = await prisma.group.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      moderationState: true,
      country: { select: { name: true, flag: true } },
    },
  });
  if (!group || group.moderationState === "closed") notFound();

  const viewer = await getGroupViewer();

  const [memberCount, membership] = await Promise.all([
    prisma.groupMember.count({ where: { groupId: group.id } }),
    viewer.state === "ok"
      ? prisma.groupMember.findUnique({
          where: { groupId_userId: { groupId: group.id, userId: viewer.userId } },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  return (
    <div className="wrap space-y-6 py-10">
      <nav className="text-sm muted">
        <Link href="/groups" className="underline">
          Groups
        </Link>
        {" / "}
        {group.country.name}
      </nav>

      <header className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <span className="tag">
            <span aria-hidden="true">{group.country.flag ?? ""}</span> {group.country.name}
          </span>
          {group.moderationState === "readonly" ? <span className="chip">Read only</span> : null}
        </div>
        <h1 className="text-[clamp(28px,4vw,40px)] leading-tight">{group.name}</h1>
        {group.description ? <p className="muted max-w-2xl">{group.description}</p> : null}
      </header>

      {viewer.state === "anon" ? (
        <div className="panel space-y-3 p-5 text-sm">
          <p className="muted">Sign in and confirm you are 18+ to join this group.</p>
          <Link href="/signin" className="btn-solid inline-block">
            Sign in
          </Link>
        </div>
      ) : null}

      {viewer.state === "attest" ? (
        <div className="panel space-y-3 p-5 text-sm">
          <p className="muted">Confirm you are 18+ before you join this group.</p>
          <Link href="/welcome" className="btn-solid inline-block">
            Confirm 18+
          </Link>
        </div>
      ) : null}

      {viewer.state === "ok" ? (
        <GroupJoin
          slug={group.slug}
          initialJoined={Boolean(membership)}
          initialMemberCount={memberCount}
          canJoin={group.moderationState === "open"}
        />
      ) : (
        <p className="panel p-5 text-sm muted">
          {memberCount} {memberCount === 1 ? "member" : "members"}
        </p>
      )}

      <section className="panel space-y-2 p-5 text-sm">
        <h2 className="serif text-lg">What a group is</h2>
        <p className="muted">
          A group shows who is here by country. It has a total member count and no member list. No
          one can see who joined, including admins in the app.
        </p>
        <p className="muted">
          Groups do not have chat in this pilot. To talk with people, go to{" "}
          <Link href="/rooms" className="underline">
            Rooms
          </Link>
          . There are no private messages.
        </p>
      </section>
    </div>
  );
}
