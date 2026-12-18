import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  CONNECT_AREAS,
  CONNECT_PROMPTS,
  CONNECT_RELATIONSHIP_STYLES,
  CONNECT_TAGS,
  connectEnabled,
  getConnectAccess,
} from "@/lib/connect";
import { prisma } from "@/lib/prisma";
import { ConnectProfileEditor } from "../connect-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your Pride Connect profile | PrideApp.Site",
  robots: { index: false, follow: false },
};

export default async function ConnectProfilePage() {
  if (!connectEnabled()) notFound();

  const access = await getConnectAccess();
  if (access.state !== "ok") redirect("/connect");

  const profile = await prisma.connectProfile.findUnique({
    where: { userId: access.user.id },
    select: {
      displayName: true,
      bio: true,
      area: true,
      tags: true,
      relationshipStyle: true,
      prompt1: true,
      prompt2: true,
      isVisible: true,
      hiddenByAdmin: true,
      photos: { orderBy: { sortOrder: "asc" }, select: { id: true } },
    },
  });

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/connect">Pride Connect</Link> / Profile
          </nav>
          <p className="pg-eyebrow">Pride Connect</p>
          <h1>Your dating profile</h1>
          <p className="pg-lead">
            This profile is separate from your public profile. Only verified adults on Pride Connect
            can see it, and only while you turn visibility on. It shows &quot;Verified adult&quot;, never
            your age or date of birth.
          </p>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <div className="pg-stack" style={{ gap: 20 }}>
            <ConnectProfileEditor
              profile={
                profile
                  ? {
                      displayName: profile.displayName,
                      bio: profile.bio ?? "",
                      area: profile.area,
                      tags: profile.tags,
                      relationshipStyle: profile.relationshipStyle ?? "",
                      prompt1: profile.prompt1 ?? "",
                      prompt2: profile.prompt2 ?? "",
                      isVisible: profile.isVisible,
                    }
                  : null
              }
              photos={profile?.photos.map((photo) => ({ id: photo.id })) ?? []}
              areas={CONNECT_AREAS}
              tagsList={CONNECT_TAGS}
              styles={CONNECT_RELATIONSHIP_STYLES}
              promptLabels={CONNECT_PROMPTS}
              hiddenByAdmin={Boolean(profile?.hiddenByAdmin)}
            />
            <p className="pg-note" style={{ marginTop: 0 }}>
              You can withdraw dating consent at any time in{" "}
              <Link href="/account">More</Link>. Withdrawal hides this profile and closes your chats
              at once. Your photos are deleted when you remove them, withdraw consent or delete your
              account.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
