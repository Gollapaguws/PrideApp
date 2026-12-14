import type { Metadata } from "next";
import { getSessionUser } from "@/lib/age-gate";
import { isMailConfigured } from "@/lib/mail";
import SignInForm from "./signin-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | GlimmerTrail",
  description: "Sign in with an email link. No password.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const user = await getSessionUser();

  return (
    <div className="max-w-lg space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-black/60">A link by email. No password to remember.</p>
      </header>

      {user ? (
        <p className="rounded-lg border border-black/10 bg-white p-3 text-sm">
          You are signed in{user.role === "ADMIN" ? " as an admin" : ""}.
        </p>
      ) : null}

      <SignInForm initialToken={token ?? ""} signedIn={Boolean(user)} />

      <p className="text-xs text-black/50">
        {isMailConfigured()
          ? "We send a link to your inbox. The link works once and expires in 15 minutes. We do not sell your address."
          : "Email delivery is not connected yet. The link shows on this page and in the server log. Do not use a work address you would not want in a demo database."}
      </p>
    </div>
  );
}
