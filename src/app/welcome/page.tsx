import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/age-gate";
import { POLICIES, policyPublished } from "@/lib/policy";
import { prisma } from "@/lib/prisma";
import WelcomeForm from "./welcome-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Set up your profile | PrideApp.Site",
  description: "Adult attestation, minimal profile and explicit consent. Nothing pre-ticked.",
  robots: { index: false, follow: false },
};

export default async function WelcomePage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="pg">
        <section className="pg-band">
          <div className="pg-container pg-container--narrow">
            <p className="pg-eyebrow">Welcome</p>
            <h1>Set up your profile</h1>
          </div>
        </section>
        <section className="pg-body pg-body--tight">
          <div className="pg-container pg-container--narrow">
            <p className="pg-cta-row">
              <span>Sign in first. We send a link to your email. No password.</span>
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
    select: { handle: true },
  });

  if (profile?.handle) redirect("/account");

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Welcome</p>
          <h1>Set up your profile</h1>
          <p className="pg-lead">
            We keep this small on purpose. A handle, not your name. A suburb, not an address. No phone
            number needed.
          </p>
        </div>
      </section>
      <section className="pg-body">
        <div className="pg-container">
          <WelcomeForm privacyHref={policyPublished() ? POLICIES.privacy.href : null} />
        </div>
      </section>
    </div>
  );
}
