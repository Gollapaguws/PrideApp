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
      <div className="wrap narrow space-y-4 py-10">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Set up your profile</h1>
        <p className="panel p-4 text-sm">
          <Link href="/signin" className="underline">
            Sign in
          </Link>{" "}
          first. We send a link to your email. No password.
        </p>
      </div>
    );
  }

  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: { handle: true },
  });

  if (profile?.handle) redirect("/account");

  return (
    <div className="wrap max-w-3xl space-y-6 py-10">
      <header className="space-y-2">
        <p className="kicker">Welcome</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Set up your profile</h1>
        <p className="muted max-w-2xl">
          We keep this small on purpose. A handle, not your name. A suburb, not an address. No phone
          number needed.
        </p>
      </header>
      <WelcomeForm privacyHref={policyPublished() ? POLICIES.privacy.href : null} />
    </div>
  );
}
