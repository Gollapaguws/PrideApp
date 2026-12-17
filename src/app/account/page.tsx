import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/age-gate";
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
      <div className="wrap narrow space-y-4 py-10">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">More</h1>
        <p className="panel p-4 text-sm">
          <Link href="/signin" className="underline">
            Sign in
          </Link>{" "}
          to see your profile, your consents and your privacy settings.
        </p>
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
    <div className="wrap max-w-3xl space-y-10 py-10">
      <header className="space-y-2">
        <p className="kicker">More</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">@{profile.handle}</h1>
        <p className="muted">
          Your profile, your privacy and your consent history. Nothing here is shared without your
          choice.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl">Profile</h2>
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

      <section id="adult-check" className="space-y-3">
        <h2 className="text-xl">Adult check for restricted rooms</h2>
        <AgeCheckForm verifiedAt={ageCheckPassedOn} waiting={waitingForReview} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Push notifications</h2>
        <PushSettings
          publicKey={process.env.VAPID_PUBLIC_KEY ?? ""}
          consentGranted={Boolean(state.get("push"))}
          deviceCount={pushDeviceCount}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Consent</h2>
        <p className="text-sm muted">
          A grant or a withdrawal is a new entry. The history below never changes.
        </p>
        {policyPublished() ? (
          <p className="text-sm">
            <Link href={POLICIES.privacy.href} className="underline">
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

        <details className="panel p-4 text-sm">
          <summary className="cursor-pointer">Consent history ({consents.length})</summary>
          <ul className="mt-3 space-y-2">
            {consents.map((row) => (
              <li key={row.id} className="text-xs muted">
                {when(row.grantedAt ?? row.revokedAt)} · {CONSENT_KINDS[row.kind as keyof typeof CONSENT_KINDS] ?? row.kind} ·{" "}
                {row.revokedAt ? "withdrawn" : "granted"} · version {row.version}
                {row.source ? ` · ${row.source}` : ""}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Blocked people</h2>
        <p className="text-sm muted">
          A block hides your messages from each other in rooms. The other person is not told.
        </p>
        {blockedPeople.length > 0 ? (
          <BlockedList people={blockedPeople} />
        ) : (
          <p className="panel p-4 text-sm muted">You have not blocked anyone.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Groups and rooms</h2>
        <p className="text-sm muted">
          Find people by country in Groups, or talk in the open in Rooms. There are no private
          messages.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/groups" className="btn">
            Groups
          </Link>
          <Link href="/rooms" className="btn">
            Rooms
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">My suggestions</h2>
        <p className="text-sm muted">
          Listings and events you sent us. A person checks each one before it goes in public.
        </p>
        {myListings.length === 0 && myEvents.length === 0 ? (
          <p className="panel p-4 text-sm muted">You have not suggested a listing or an event yet.</p>
        ) : (
          <ul className="space-y-2">
            {myListings.map((listing) => (
              <li key={`listing-${listing.slug}`} className="panel space-y-1 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{listing.name}</span>
                  <span className="text-xs muted">Listing</span>
                  {isPublicTrustStatus(listing.trustStatus) ? (
                    <TrustBadge status={listing.trustStatus} />
                  ) : (
                    <span className="text-xs muted">Waiting for review. Hidden from the directory.</span>
                  )}
                </div>
                <p className="text-xs faint">
                  Sent {when(listing.createdAt)}
                  {isPublicTrustStatus(listing.trustStatus) ? (
                    <>
                      {" · "}
                      <Link href={`/directory/${listing.slug}`} className="underline">
                        View listing
                      </Link>
                    </>
                  ) : null}
                </p>
              </li>
            ))}
            {myEvents.map((event) => (
              <li key={`event-${event.slug}`} className="panel space-y-1 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{event.title}</span>
                  <span className="text-xs muted">Event</span>
                  {event.status === "published" ? (
                    <span className="text-xs muted">On the calendar</span>
                  ) : (
                    <span className="text-xs muted">Waiting for review. Hidden from the calendar.</span>
                  )}
                </div>
                <p className="text-xs faint">
                  Starts {when(event.startsAt)}
                  {event.status === "published" ? (
                    <>
                      {" · "}
                      <Link href={`/events/${event.slug}`} className="underline">
                        View event
                      </Link>
                    </>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-3">
          <Link href="/directory/submit" className="btn">
            Suggest a listing
          </Link>
          <Link href="/events/submit" className="btn">
            Suggest an event
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Guides and care</h2>
        <p className="text-sm muted">
          Short guides for the festival, and a list of care services. Each care entry names its
          source and the date it was last checked.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/guides" className="btn">
            Guides
          </Link>
          <Link href="/care" className="btn">
            Care resources
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Download my data</h2>
        <p className="text-sm muted">
          Get a copy of your own data as a JSON file: your account, profile, consents, RSVPs,
          group and room memberships, your room messages, blocks, reports you filed and age check
          decisions. Session tokens, push keys and ID photos are not included. ID photos are
          deleted after the decision.
        </p>
        <a href="/api/account/export" className="btn inline-block" download>
          Download my data
        </a>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Delete my account</h2>
        <DeleteAccount />
      </section>

      <p className="text-xs faint">
        {policyPublished() ? (
          <>
            <Link href={POLICIES.privacy.href} className="underline">
              Privacy policy
            </Link>{" "}
            ·{" "}
            <Link href={POLICIES.paia.href} className="underline">
              PAIA manual
            </Link>
            . 
          </>
        ) : (
          "Policies are drafts until a South African privacy lawyer reviews them. "
        )}
        Account deletion removes you from public surfaces at once; the full purge follows within 30
        days.
      </p>
    </div>
  );
}
