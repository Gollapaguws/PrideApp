import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PolicyDocument from "@/lib/policy-markdown";
import {
  POLICIES,
  asPolicyId,
  policyIssues,
  policyPublished,
  policyReady,
  readPolicy,
} from "@/lib/policy";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ doc: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { doc } = await params;
  const id = asPolicyId(doc);
  if (!id || !policyPublished()) return { title: "Not found | PrideApp.Site" };
  const title = POLICIES[id].title;
  const ready = policyReady(readPolicy(id));
  return {
    title: `${title} | PrideApp.Site`,
    robots: ready ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function PolicyPage({ params }: Params) {
  const { doc } = await params;
  const id = asPolicyId(doc);
  if (!id || !policyPublished()) notFound();

  const markdown = readPolicy(id);
  if (!markdown.trim()) notFound();

  if (!policyReady(markdown)) {
    const issues = policyIssues(markdown);
    return (
      <div className="pg">
        <section className="pg-band">
          <div className="pg-container pg-container--narrow">
            <p className="pg-eyebrow">Not ready</p>
            <h1>This policy is not ready for publication.</h1>
          </div>
        </section>
        <section className="pg-body pg-body--tight">
          <div className="pg-container pg-container--narrow">
            <p className="pg-notice">
              The draft still needs work. Remaining items: {issues.brackets.length} unfilled
              placeholder{issues.brackets.length === 1 ? "" : "s"}
              {issues.draftNotice ? " and the draft notice" : ""}. A South African privacy lawyer must
              review the text first.
            </p>
            <p style={{ marginTop: 16 }}>
              <Link href="/" className="pg-btn pg-btn--ghost">
                Back to PrideApp.Site
              </Link>
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/policies">Policies</Link>
          </nav>
          <p className="pg-eyebrow">Policy</p>
          <h1>{POLICIES[id].title}</h1>
        </div>
      </section>
      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <article className="pg-prose">
            <PolicyDocument markdown={markdown} hideTitle />
          </article>
          <p style={{ marginTop: 24 }}>
            <Link href="/policies" className="pg-btn pg-btn--ghost">
              All policies
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
