import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/age-gate";
import { prisma } from "@/lib/prisma";
import SubmitListingForm from "./submit-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Suggest a listing | PrideApp.Site",
  robots: { index: false, follow: false },
};

function SubmitShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/directory">Directory</Link> / Suggest a listing
          </nav>
          <p className="pg-eyebrow">Directory</p>
          <h1>Suggest a listing</h1>
          <p className="pg-lead">
            Tell us about a place, service or group that should be in the directory. A person checks
            every listing before it shows in public. A trust label is never bought. It only follows a
            passed check.
          </p>
        </div>
      </section>
      <section className="pg-body pg-body--tight">
        <div className="pg-container pg-container--narrow">{children}</div>
      </section>
    </div>
  );
}

export default async function SubmitListingPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <SubmitShell>
        <p className="pg-cta-row">
          <span>Sign in and confirm you are 18+ to suggest a listing for the directory.</span>
          <Link href="/signin" className="pg-btn pg-btn--magenta">
            Sign in
          </Link>
        </p>
      </SubmitShell>
    );
  }

  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { is18Plus: true } });
  if (!row?.is18Plus) {
    return (
      <SubmitShell>
        <p className="pg-cta-row">
          <span>Confirm you are 18+ before you suggest a listing.</span>
          <Link href="/welcome" className="pg-btn pg-btn--magenta">
            Confirm 18+
          </Link>
        </p>
      </SubmitShell>
    );
  }

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, name: true },
  });

  return (
    <SubmitShell>
      <div className="pg-card pg-card--plain" style={{ padding: 24 }}>
        <SubmitListingForm categories={categories} />
      </div>
    </SubmitShell>
  );
}
