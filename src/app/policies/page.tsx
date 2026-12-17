import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { POLICIES, policyPublished } from "@/lib/policy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Policies | PrideApp.Site",
};

export default function PoliciesPage() {
  if (!policyPublished()) notFound();

  return (
    <div className="wrap max-w-3xl space-y-6 py-10">
      <header className="space-y-2">
        <p className="kicker">Policies</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Policies</h1>
        <p className="muted max-w-2xl">
          How PrideApp.Site handles personal information, and how to ask for a record.
        </p>
      </header>
      <ul className="space-y-3">
        {(Object.keys(POLICIES) as (keyof typeof POLICIES)[]).map((id) => (
          <li key={id}>
            <Link href={POLICIES[id].href} className="card block p-4 no-underline">
              <span className="serif text-xl">{POLICIES[id].title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
