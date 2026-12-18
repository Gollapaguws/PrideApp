import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  connectEnabled,
  CONNECT_NAME,
  CONNECT_PENDING_MESSAGE,
  getConnectAccess,
} from "@/lib/connect";
import { prisma } from "@/lib/prisma";
import { ConnectConsent } from "./connect-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pride Connect | PrideApp.Site",
  robots: { index: false, follow: false },
};

const RULES = [
  "Verified adults only. Every person passed the identity and age check.",
  "No account starts with access. An admin approves the ID photo and the liveness check first.",
  "One area you choose. No GPS, no map pin, no distance.",
  "Both people must tap Interested before a chat opens. No cold messages.",
  "Fixed tags from a list. No free text filters.",
  "No paid boost, no ads and no ranking for sale. Pride+ never buys more views.",
  "No \"last active\" and no visitor counts.",
];

export default async function ConnectPage() {
  if (!connectEnabled()) notFound();

  const access = await getConnectAccess();

  let profile: { id: string; isVisible: boolean; hiddenByAdmin: boolean } | null = null;
  let matchCount = 0;
  if (access.state === "ok") {
    [profile, matchCount] = await Promise.all([
      prisma.connectProfile.findUnique({
        where: { userId: access.user.id },
        select: { id: true, isVisible: true, hiddenByAdmin: true },
      }),
      prisma.connectMatch.count({
        where: {
          closedAt: null,
          OR: [{ userAId: access.user.id }, { userBId: access.user.id }],
        },
      }),
    ]);
  }

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Dating, done better</p>
          <h1>{CONNECT_NAME}</h1>
          <p className="pg-lead">
            Adult dating for verified people. Consent comes first. Your area is a place you choose,
            not your location. Pride Connect is part of Pride+.
          </p>
          <div className="pg-tags">
            <span className="pg-tag">Verified adults</span>
            <span className="pg-tag">Area only</span>
            <span className="pg-tag">Both must tap first</span>
            <span className="pg-tag">No paid visibility</span>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <div className="pg-stack" style={{ gap: 22 }}>
            {access.state === "anon" ? (
              <div className="pg-cta-row">
                <span>
                  Sign in first. Pride Connect needs a signed-in account, a passed adult check and
                  Pride+.
                </span>
                <Link href="/signin" className="pg-btn pg-btn--magenta">
                  Sign in
                </Link>
              </div>
            ) : null}

            {access.state === "age" ? (
              <div className="pg-card pg-card--plain" style={{ padding: 20 }}>
                <p style={{ color: "var(--pg-dark-muted)", marginBottom: 10 }}>
                  Pride Connect is only for adults who passed the identity and age check. The check
                  needs a live selfie and a photo of your ID. An admin looks at both and deletes them
                  after the decision. Your ID number is not stored.
                </p>
                <Link href="/account#adult-check" className="pg-btn pg-btn--magenta">
                  Pass the adult check
                </Link>
              </div>
            ) : null}

            {access.state === "pending" ? (
              <div className="pg-card pg-card--plain" style={{ padding: 20 }}>
                <p style={{ color: "var(--pg-dark-muted)", marginBottom: 10 }}>
                  {CONNECT_PENDING_MESSAGE} No account starts with chat access, not even a registered
                  one. You can check again later, or start a new check if the last one was denied.
                </p>
                <Link href="/account#adult-check" className="pg-btn pg-btn--ghost">
                  See my check
                </Link>
              </div>
            ) : null}

            {access.state === "plus" ? (
              <div className="pg-card pg-card--plain" style={{ padding: 20 }}>
                <p style={{ color: "var(--pg-dark-muted)", marginBottom: 10 }}>
                  Pride Connect is part of Pride+. Your Pride+ membership is not active yet. No card
                  or payment is taken in this app. When your Pride+ membership is active, this page
                  moves to the consent step.
                </p>
                <p className="pg-meta" style={{ margin: 0 }}>
                  Everyone on Pride Connect has the same visibility. Pride+ never buys a higher place
                  in Discover.
                </p>
              </div>
            ) : null}

            {access.state === "consent" ? (
              <section className="pg-stack" style={{ gap: 12 }}>
                <h2 className="pg-section-title" style={{ fontSize: "1.15rem", marginBottom: 0 }}>
                  Step 2: give dating consent
                </h2>
                <p className="pg-meta" style={{ margin: 0 }}>
                  Dating profiles and preferences are special personal information. This consent is
                  separate from the other consents. It is not pre-ticked. You can withdraw it at any
                  time in More. Withdrawal hides your profile and closes your chats.
                </p>
                <ConnectConsent />
              </section>
            ) : null}

            {access.state === "ok" ? (
              <section className="pg-card pg-card--plain" style={{ padding: 22 }}>
                <h2 className="pg-section-title" style={{ fontSize: "1.15rem", marginBottom: 8 }}>
                  You are in
                </h2>
                {profile ? (
                  <p className="pg-meta" style={{ marginBottom: 12 }}>
                    Your profile is {profile.isVisible ? "visible in Discover" : "hidden from Discover"}.
                    {matchCount > 0
                      ? ` You have ${matchCount} open ${matchCount === 1 ? "chat" : "chats"}.`
                      : ""}
                  </p>
                ) : (
                  <p className="pg-meta" style={{ marginBottom: 12 }}>
                    Make your profile first: a photo, a name, an area, fixed tags and an optional bio.
                    It stays hidden until you turn on visibility.
                  </p>
                )}
                <div className="pg-actions" style={{ marginTop: 0 }}>
                  <Link href="/connect/discover" className="pg-btn pg-btn--magenta">
                    Discover
                  </Link>
                  <Link href="/connect/profile" className="pg-btn pg-btn--ghost">
                    {profile ? "Edit my profile" : "Make my profile"}
                  </Link>
                  <Link href="/connect/matches" className="pg-btn pg-btn--ghost">
                    Matches{matchCount > 0 ? ` (${matchCount})` : ""}
                  </Link>
                </div>
              </section>
            ) : null}

            <section className="pg-card pg-card--plain" style={{ padding: 20 }}>
              <h2 className="pg-section-title" style={{ fontSize: "1.1rem", marginBottom: 8 }}>
                How Pride Connect is different
              </h2>
              <ul
                style={{
                  listStyle: "disc",
                  paddingLeft: 20,
                  color: "var(--pg-dark-muted)",
                  fontSize: "0.9rem",
                  display: "grid",
                  gap: 5,
                }}
              >
                {RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              <p className="pg-meta" style={{ marginTop: 12 }}>
                Your dating profile is separate from your public profile. Photos are private and
                served only to verified adults on Pride Connect. No data is sold and there is no ad
                tracker.
              </p>
            </section>

            <section className="pg-card pg-card--plain" style={{ padding: 20 }}>
              <h2 className="pg-section-title" style={{ fontSize: "1.1rem", marginBottom: 8 }}>
                Safety
              </h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.9rem", marginBottom: 12 }}>
                Report any profile or message. A block hides both people from each other at once.
                <Link href="/sos" className="pg-btn pg-btn--ghost" style={{ marginLeft: 8 }}>
                  Open SOS
                </Link>
              </p>
              <p className="pg-meta" style={{ margin: 0 }}>
                Meet in public first. Tell a friend where you are going. No one on Pride Connect
                needs your money, gift cards or banking details. Because the app never stores ID
                numbers, a determined banned person can try to sign up again; the check fee and
                review are the brake. Screenshots cannot be blocked. Do not share what you would not
                want copied.
              </p>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}
