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

export default async function SubmitEventPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="wrap narrow space-y-4 py-10">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Suggest an event</h1>
        <p className="panel p-4 text-sm">
          <Link href="/signin" className="underline">
            Sign in
          </Link>{" "}
          and confirm you are 18+ to suggest an event for the calendar.
        </p>
      </div>
    );
  }

  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { is18Plus: true, profile: { select: { displayName: true } } },
  });
  if (!row?.is18Plus) {
    return (
      <div className="wrap narrow space-y-4 py-10">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Suggest an event</h1>
        <p className="panel p-4 text-sm">
          Confirm you are 18+ before you suggest an event.{" "}
          <Link href="/welcome" className="underline">
            Confirm 18+
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="wrap narrow space-y-6 py-10">
      <nav className="text-sm muted">
        <Link href="/events" className="underline">
          Events
        </Link>{" "}
        / Suggest an event
      </nav>

      <header className="space-y-2">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Suggest an event</h1>
        <p className="muted text-sm">
          Tell us about a party, march, workshop or meet-up. An admin reviews every event before it
          shows on the calendar. The app does not sell tickets: link to the organiser&apos;s own
          ticket page instead.
        </p>
      </header>

      <SubmitEventForm defaultOrganiser={row.profile?.displayName?.trim() ?? ""} />
    </div>
  );
}
