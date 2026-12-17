import type { Metadata } from "next";
import { getSessionUser } from "@/lib/age-gate";
import { isMailConfigured } from "@/lib/mail";
import SignInForm from "./signin-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in | PrideApp.Site",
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
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <p className="pg-eyebrow">Welcome back</p>
          <h1>Sign in</h1>
          <p className="pg-lead">A link by email. No password to remember.</p>
        </div>
      </section>

      <section className="pg-body pg-body--tight">
        <div className="pg-container pg-container--narrow">
          <div className="pg-card pg-card--plain" style={{ padding: 24 }}>
            {user ? (
              <p className="pg-cta-row" style={{ marginBottom: 18 }}>
                <span>You are signed in{user.role === "ADMIN" ? " as an admin" : ""}.</span>
              </p>
            ) : null}

            <SignInForm initialToken={token ?? ""} signedIn={Boolean(user)} />

            <p className="pg-meta" style={{ marginTop: 20 }}>
              {isMailConfigured()
                ? "We send a link to your inbox. The link works once and expires in 15 minutes. We do not sell your address."
                : "Email delivery is not connected yet. The link shows on this page and in the server log. Do not use a work address you would not want in a demo database."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
