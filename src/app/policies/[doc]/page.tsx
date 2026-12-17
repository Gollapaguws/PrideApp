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
      <div className="wrap max-w-3xl space-y-4 py-10">
        <p className="kicker">Not ready</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">
          This policy is not ready for publication.
        </h1>
        <p className="panel p-4 text-sm">
          The draft still needs work. Remaining items: {issues.brackets.length} unfilled
          placeholder{issues.brackets.length === 1 ? "" : "s"}
          {issues.draftNotice ? " and the draft notice" : ""}. A South African privacy lawyer must
          review the text first.
        </p>
        <p>
          <Link href="/" className="underline">
            Back to PrideApp.Site
          </Link>
        </p>
      </div>
    );
  }

  return (
    <article className="wrap max-w-3xl py-10">
      <PolicyDocument markdown={markdown} />
      <p className="mt-10 text-sm muted">
        <Link href="/policies" className="underline">
          All policies
        </Link>
      </p>
    </article>
  );
}
