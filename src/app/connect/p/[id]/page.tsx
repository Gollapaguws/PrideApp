import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ReportTarget from "@/components/report-target";
import {
  CONNECT_PROMPTS,
  connectEnabled,
  getConnectAccess,
  visibleProfileWhere,
} from "@/lib/connect";
import { getBlockedIds } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { ConnectBlockButton, ConnectInterestButton } from "../../connect-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pride Connect profile | PrideApp.Site",
  robots: { index: false, follow: false },
};

export default async function ConnectProfileViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!connectEnabled()) notFound();

  const access = await getConnectAccess();
  if (access.state !== "ok") redirect("/connect");

  const { id } = await params;
  const profile = await prisma.connectProfile.findFirst({
    where: { id, ...visibleProfileWhere() },
    select: {
      id: true,
      userId: true,
      displayName: true,
      bio: true,
      area: true,
      tags: true,
      relationshipStyle: true,
      prompt1: true,
      prompt2: true,
      photos: { orderBy: { sortOrder: "asc" }, select: { id: true } },
    },
  });
  if (!profile) notFound();
  if (profile.userId === access.user.id) redirect("/connect/profile");

  const blockedIds = await getBlockedIds(access.user.id);
  if (blockedIds.includes(profile.userId)) notFound();

  const interest = await prisma.connectInterest.findUnique({
    where: {
      fromUserId_toUserId: { fromUserId: access.user.id, toUserId: profile.userId },
    },
    select: { id: true },
  });

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/connect/discover">Discover</Link> / Profile
          </nav>
          <p className="pg-eyebrow">Pride Connect</p>
          <h1>{profile.displayName}</h1>
          <div className="pg-tags">
            <span className="pg-tag">Verified adult</span>
            <span className="pg-tag">{profile.area}</span>
            {profile.relationshipStyle ? (
              <span className="pg-tag">{profile.relationshipStyle}</span>
            ) : null}
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <div className="pg-stack" style={{ gap: 22 }}>
            {profile.photos.length > 0 ? (
              <div className="flex flex-wrap gap-4">
                {profile.photos.map((photo) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={photo.id}
                    src={`/api/connect/photos/${encodeURIComponent(photo.id)}`}
                    alt={`Photo of ${profile.displayName}`}
                    className="pg-photo-full"
                    style={{ maxWidth: profile.photos.length > 1 ? 320 : 420 }}
                  />
                ))}
              </div>
            ) : null}

            {profile.bio ? (
              <section className="pg-card pg-card--plain" style={{ padding: 20 }}>
                <h2 className="pg-section-title" style={{ fontSize: "1.05rem", marginBottom: 6 }}>
                  About
                </h2>
                <p style={{ color: "var(--pg-dark-muted)", whiteSpace: "pre-wrap", margin: 0 }}>
                  {profile.bio}
                </p>
              </section>
            ) : null}

            {profile.tags.length > 0 ? (
              <section>
                <h2 className="pg-section-title" style={{ fontSize: "1.05rem", marginBottom: 8 }}>
                  Tags
                </h2>
                <div className="flex flex-wrap gap-2">
                  {profile.tags.map((tag) => (
                    <span key={tag} className="pg-chip">
                      {tag}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}

            {profile.prompt1 || profile.prompt2 ? (
              <div className="pg-info-grid">
                {profile.prompt1 ? (
                  <dl className="pg-info">
                    <dt>{CONNECT_PROMPTS[0]}</dt>
                    <dd>{profile.prompt1}</dd>
                  </dl>
                ) : null}
                {profile.prompt2 ? (
                  <dl className="pg-info">
                    <dt>{CONNECT_PROMPTS[1]}</dt>
                    <dd>{profile.prompt2}</dd>
                  </dl>
                ) : null}
              </div>
            ) : null}

            <section className="pg-card pg-card--plain space-y-4" style={{ padding: 20 }}>
              <ConnectInterestButton
                profileId={profile.id}
                initialSent={Boolean(interest)}
              />
              <div className="pg-divider" style={{ margin: 0 }} />
              <div className="flex flex-wrap items-start gap-4">
                <ConnectBlockButton userId={profile.userId} />
                <div style={{ paddingTop: 6 }}>
                  <ReportTarget targetType="connect_profile" targetId={profile.id} />
                </div>
              </div>
            </section>

            <p className="pg-note" style={{ marginTop: 0 }}>
              This profile shows &quot;Verified adult&quot; only. No age, distance or last-active time is
              stored or shown. Block and report are always free.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
