import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/age-gate";
import { connectEnabled } from "@/lib/connect";
import {
  CONSENT_KINDS,
  CONSENT_TEXT,
  REQUIRED_CONSENTS,
  SETTINGS_CONSENT_KINDS,
  consentState,
} from "@/lib/consent";
import { POLICIES, policyPublished } from "@/lib/policy";
import { prisma } from "@/lib/prisma";
import { ConsentToggle, DeleteAccount, ProfileForm } from "./account-forms";
import AgeCheckForm from "./age-check-form";
import BlockedList from "./blocked-list";
import PushSettings from "./push-settings";
import { TrustBadge, isPublicTrustStatus } from "@/components/trust-badge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "More | PrideApp.Site",
  robots: { index: false, follow: false },
};

function when(date: Date | null) {
  return date ? new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium" }).format(date) : "";
}

export default async function AccountPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="pg">
        <section className="pg-band">
          <div className="pg-container pg-container--narrow">
            <p className="pg-eyebrow">More</p>
            <h1>More</h1>
          </div>
        </section>
        <section className="pg-body pg-body--tight">
          <div className="pg-container pg-container--narrow">
            <p className="pg-cta-row">
              <span>Sign in to see your profile, your consents and your privacy settings.</span>
              <Link href="/signin" className="pg-btn pg-btn--magenta">
                Sign in
              </Link>
            </p>
          </div>
        </section>
      </div>
    );
  }

  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: {
      handle: true,
      displayName: true,
      pronouns: true,
      bio: true,
      suburb: true,
      visibility: true,
      defaultRsvpVisibility: true,
      showSuburb: true,
      allowRoomInvites: true,
    },
  });

  if (!profile) redirect("/welcome");

  const consents = await prisma.consent.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, kind: true, version: true, grantedAt: true, revokedAt: true, source: true },
  });

  const state = consentState(consents);
  const connectOn = connectEnabled();
  const pushDeviceCount = await prisma.pushSubscription.count({ where: { userId: user.id } });

  const pendingCheck = await prisma.ageCheck.findFirst({
    where: { userId: user.id, state: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, files: { select: { kind: true } } },
  });
  const waitingForReview = Boolean(
    pendingCheck &&
      pendingCheck.createdAt.getTime() > Date.now() - 24 * 60 * 60 * 1000 &&
      pendingCheck.files.some((file) => file.kind === "SELFIE") &&
      pendingCheck.files.some((file) => file.kind === "ID_FRONT"),
  );
  const ageCheckPassedOn = user.ageVerifiedAt ? when(user.ageVerifiedAt) : null;

  const blocks = await prisma.relationship.findMany({
    where: { fromUserId: user.id, kind: "BLOCK", state: "active" },
    orderBy: { createdAt: "desc" },
    select: {
      to: { select: { id: true, profile: { select: { displayName: true, handle: true } } } },
    },
  });
  const myListings = await prisma.listing.findMany({
    where: { submittedById: user.id, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { slug: true, name: true, trustStatus: true, createdAt: true },
  });
  const myEvents = await prisma.event.findMany({
    where: { organiserUserId: user.id },
    orderBy: [{ startsAt: "asc" }],
    select: { slug: true, title: true, status: true, startsAt: true },
  });

  const blockedPeople = blocks.map((row) => ({
    userId: row.to.id,
    name: row.to.profile?.displayName?.trim() || "Member",
    handle: row.to.profile?.handle ?? null,
  }));

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <p className="pg-eyebrow">More</p>
          <h1>@{profile.handle}</h1>
          <p className="pg-lead">
            Your profile, your privacy and your consent history. Nothing here is shared without your
            choice.
          </p>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <div className="pg-stack" style={{ gap: 36 }}>
            <section>
              <h2 className="pg-section-title">Profile</h2>
              <ProfileForm
                profile={{
                  displayName: profile.displayName,
                  pronouns: profile.pronouns,
                  bio: profile.bio,
                  suburb: profile.suburb,
                  visibility: profile.visibility,
                  defaultRsvpVisibility: profile.defaultRsvpVisibility,
                  showSuburb: profile.showSuburb,
                  allowRoomInvites: profile.allowRoomInvites,
                }}
              />
            </section>

            <section id="adult-check">
              <h2 className="pg-section-title">Adult check for restricted rooms</h2>
              <AgeCheckForm verifiedAt={ageCheckPassedOn} waiting={waitingForReview} />
            </section>

            {connectOn ? (
              <section>
                <h2 className="pg-section-title">Pride Connect</h2>
                <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.88rem", marginBottom: 10 }}>
                  Pride Connect is adult dating for verified people. It is part of Pride+. Your
                  dating profile is separate from your public profile, and it shows
                  &quot;Verified adult&quot; only.
                </p>
                <div className="panel px-4 py-2" style={{ marginBottom: 12 }}>
                  <ConsentToggle
                    kind="dating"
                    label={CONSENT_TEXT.dating}
                    granted={Boolean(state.get("dating"))}
                    required={false}
                  />
                </div>
                <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.82rem", marginBottom: 12 }}>
                  Withdrawing dating consent hides your profile and closes your chats at once.
                </p>
                <Link href="/connect" className="pg-btn pg-btn--ghost">
                  Open Pride Connect
                </Link>
              </section>
            ) : null}

            <section>
              <h2 className="pg-section-title">Push notifications</h2>
              <PushSettings
                publicKey={process.env.VAPID_PUBLIC_KEY ?? ""}
                consentGranted={Boolean(state.get("push"))}
                deviceCount={pushDeviceCount}
              />
            </section>

            <section>
              <h2 className="pg-section-title">Consent</h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.88rem", marginBottom: 10 }}>
                A grant or a withdrawal is a new entry. The history below never changes.
              </p>
              {policyPublished() ? (
                <p style={{ fontSize: "0.9rem", marginBottom: 10 }}>
                  <Link href={POLICIES.privacy.href} style={{ textDecoration: "underline" }}>
                    Read the privacy policy
                  </Link>
                </p>
              ) : null}
              <div className="panel px-4 py-2">
                {SETTINGS_CONSENT_KINDS.map((kind) => (
                  <ConsentToggle
                    key={kind}
                    kind={kind}
                    label={CONSENT_TEXT[kind]}
                    granted={Boolean(state.get(kind))}
                    required={REQUIRED_CONSENTS.includes(kind)}
                  />
                ))}
              </div>

              <details className="panel mt-3 p-4 text-sm">
                <summary className="cursor-pointer">Consent history ({consents.length})</summary>
                <ul className="mt-3 space-y-2">
                  {consents.map((row) => (
                    <li key={row.id} className="text-xs muted">
                      {when(row.grantedAt ?? row.revokedAt)} ·{" "}
                      {CONSENT_KINDS[row.kind as keyof typeof CONSENT_KINDS] ?? row.kind} ·{" "}
                      {row.revokedAt ? "withdrawn" : "granted"} · version {row.version}
                      {row.source ? ` · ${row.source}` : ""}
                    </li>
                  ))}
                </ul>
              </details>
            </section>

            <section>
              <h2 className="pg-section-title">Blocked people</h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.88rem", marginBottom: 10 }}>
                A block hides your messages from each other in rooms{connectOn ? " and in Pride Connect" : ""}. The other person is not told.
              </p>
              {blockedPeople.length > 0 ? (
                <BlockedList people={blockedPeople} />
              ) : (
                <p className="pg-card pg-card--plain pg-card-sub" style={{ margin: 0 }}>
                  You have not blocked anyone.
                </p>
              )}
            </section>

            <section>
              <h2 className="pg-section-title">Groups and rooms</h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.88rem", marginBottom: 12 }}>
                {connectOn
                  ? "Find people by country in Groups, or talk in the open in Rooms. Private chats exist only on Pride Connect, and only between matched verified adults."
                  : "Find people by country in Groups, or talk in the open in Rooms. There are no private messages."}
              </p>
              <div className="pg-actions" style={{ marginTop: 0 }}>
                <Link href="/groups" className="pg-btn pg-btn--ghost">
                  Groups
                </Link>
                <Link href="/rooms" className="pg-btn pg-btn--ghost">
                  Rooms
                </Link>
              </div>
            </section>

            <section>
              <h2 className="pg-section-title">My suggestions</h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.88rem", marginBottom: 12 }}>
                Listings and events you sent us. A person checks each one before it goes in public.
              </p>
              {myListings.length === 0 && myEvents.length === 0 ? (
                <p className="pg-card pg-card--plain pg-card-sub" style={{ margin: 0 }}>
                  You have not suggested a listing or an event yet.
                </p>
              ) : (
                <ul className="pg-stack" style={{ gap: 10 }}>
                  {myListings.map((listing) => (
                    <li key={`listing-${listing.slug}`} className="pg-card pg-card--plain" style={{ padding: "16px 18px" }}>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium">{listing.name}</span>
                        <span className="text-xs muted">Listing</span>
                        {isPublicTrustStatus(listing.trustStatus) ? (
                          <TrustBadge status={listing.trustStatus} />
                        ) : (
                          <span className="text-xs muted">Waiting for review. Hidden from the directory.</span>
                        )}
                      </div>
                      <p className="pg-meta" style={{ marginTop: 6 }}>
                        Sent {when(listing.createdAt)}
                        {isPublicTrustStatus(listing.trustStatus) ? (
                          <>
                            {" · "}
                            <Link href={`/directory/${listing.slug}`} style={{ textDecoration: "underline" }}>
                              View listing
                            </Link>
                          </>
                        ) : null}
                      </p>
                    </li>
                  ))}
                  {myEvents.map((event) => (
                    <li key={`event-${event.slug}`} className="pg-card pg-card--plain" style={{ padding: "16px 18px" }}>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium">{event.title}</span>
                        <span className="text-xs muted">Event</span>
                        {event.status === "published" ? (
                          <span className="text-xs muted">On the calendar</span>
                        ) : (
                          <span className="text-xs muted">Waiting for review. Hidden from the calendar.</span>
                        )}
                      </div>
                      <p className="pg-meta" style={{ marginTop: 6 }}>
                        Starts {when(event.startsAt)}
                        {event.status === "published" ? (
                          <>
                            {" · "}
                            <Link href={`/events/${event.slug}`} style={{ textDecoration: "underline" }}>
                              View event
                            </Link>
                          </>
                        ) : null}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="pg-actions">
                <Link href="/directory/submit" className="pg-btn pg-btn--ghost">
                  Suggest a listing
                </Link>
                <Link href="/events/submit" className="pg-btn pg-btn--ghost">
                  Suggest an event
                </Link>
              </div>
            </section>

            <section>
              <h2 className="pg-section-title">Guides and care</h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.88rem", marginBottom: 12 }}>
                Short guides for the festival, and a list of care services. Each care entry names its
                source and the date it was last checked.
              </p>
              <div className="pg-actions" style={{ marginTop: 0 }}>
                <Link href="/guides" className="pg-btn pg-btn--ghost">
                  Guides
                </Link>
                <Link href="/care" className="pg-btn pg-btn--ghost">
                  Care resources
                </Link>
              </div>
            </section>

            <section>
              <h2 className="pg-section-title">Download my data</h2>
              <p style={{ color: "var(--pg-dark-muted)", fontSize: "0.88rem", marginBottom: 12 }}>
                Get a copy of your own data as a JSON file: your account, profile, consents, RSVPs,
                group and room memberships, your room messages, blocks, reports you filed and age check
                decisions{connectOn ? ", plus your Pride Connect profile, interests sent, matches and your own chats" : ""}. Session tokens, push keys and ID photos are not included. ID photos are
                deleted after the decision.
              </p>
              <a href="/api/account/export" className="pg-btn pg-btn--ink" download>
                Download my data
              </a>
            </section>

            <section>
              <h2 className="pg-section-title">Delete my account</h2>
              <DeleteAccount />
            </section>

            <p className="pg-note" style={{ marginTop: 0 }}>
              {policyPublished() ? (
                <>
                  <Link href={POLICIES.privacy.href}>Privacy policy</Link> ·{" "}
                  <Link href={POLICIES.paia.href}>PAIA manual</Link>.{" "}
                </>
              ) : (
                "Policies are drafts until a South African privacy lawyer reviews them. "
              )}
              Account deletion removes you from public surfaces at once; the full purge follows within 30
              days.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
