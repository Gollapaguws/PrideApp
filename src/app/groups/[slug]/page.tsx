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
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <nav className="pg-crumb">
            <Link href="/groups">Groups</Link> / {group.country.name}
          </nav>
          <p className="pg-eyebrow">
            <span aria-hidden="true">{group.country.flag ?? ""}</span> {group.country.name}
          </p>
          <h1>{group.name}</h1>
          {group.description ? <p className="pg-lead">{group.description}</p> : null}
          {group.moderationState === "readonly" ? (
            <div className="pg-tags">
              <span className="pg-tag">Read only</span>
            </div>
          ) : null}
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <div className="pg-stack" style={{ gap: 20 }}>
            {viewer.state === "anon" ? (
              <div className="pg-cta-row">
                <span>Sign in and confirm you are 18+ to join this group.</span>
                <Link href="/signin" className="pg-btn pg-btn--magenta">
                  Sign in
                </Link>
              </div>
            ) : null}

            {viewer.state === "attest" ? (
              <div className="pg-cta-row">
                <span>Confirm you are 18+ before you join this group.</span>
                <Link href="/welcome" className="pg-btn pg-btn--magenta">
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
              <p className="pg-cta-row">
                {memberCount} {memberCount === 1 ? "member" : "members"}
              </p>
            )}

            <section className="pg-card pg-card--plain" style={{ padding: 20 }}>
              <h2 className="pg-section-title" style={{ fontSize: "1.1rem" }}>
                What a group is
              </h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.9rem" }}>
                A group shows who is here by country. It has a total member count and no member list. No
                one can see who joined, including admins in the app.
              </p>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.9rem", marginTop: 10 }}>
                Groups do not have chat in this pilot. To talk with people, go to{" "}
                <Link href="/rooms" style={{ textDecoration: "underline" }}>
                  Rooms
                </Link>
                . There are no private messages.
              </p>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}
