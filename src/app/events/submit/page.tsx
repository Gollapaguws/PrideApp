import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import SubmitEventForm from "./submit-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Suggest an event | PrideApp.Site",
  robots: { index: false, follow: false },
};

function SubmitShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/events">Events</Link> / Suggest an event
          </nav>
          <p className="pg-eyebrow">Calendar</p>
          <h1>Suggest an event</h1>
          <p className="pg-lead">
            Tell us about a party, march, workshop or meet-up. An admin reviews every event before it
            shows on the calendar. The app does not sell tickets: link to the organiser&apos;s own
            ticket page instead.
          </p>
        </div>
      </section>
      <section className="pg-body pg-body--tight">
        <div className="pg-container pg-container--narrow">{children}</div>
      </section>
    </div>
  );
}

export default async function SubmitEventPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <SubmitShell>
        <p className="pg-cta-row">
          <span>Sign in and confirm you are 18+ to suggest an event for the calendar.</span>
          <Link href="/signin" className="pg-btn pg-btn--magenta">
            Sign in
          </Link>
        </p>
      </SubmitShell>
    );
  }

  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { is18Plus: true, profile: { select: { displayName: true } } },
  });
  if (!row?.is18Plus) {
    return (
      <SubmitShell>
        <p className="pg-cta-row">
          <span>Confirm you are 18+ before you suggest an event.</span>
          <Link href="/welcome" className="pg-btn pg-btn--magenta">
            Confirm 18+
          </Link>
        </p>
      </SubmitShell>
    );
  }

  return (
    <SubmitShell>
      <div className="pg-card pg-card--plain" style={{ padding: 24 }}>
        <SubmitEventForm defaultOrganiser={row.profile?.displayName?.trim() ?? ""} />
      </div>
    </SubmitShell>
  );
}
