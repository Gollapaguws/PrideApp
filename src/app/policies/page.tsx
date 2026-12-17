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
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <p className="pg-eyebrow">Policies</p>
          <h1>Policies</h1>
          <p className="pg-lead">
            How PrideApp.Site handles personal information, and how to ask for a record.
          </p>
        </div>
      </section>
      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <ul className="pg-stack">
            {(Object.keys(POLICIES) as (keyof typeof POLICIES)[]).map((id) => (
              <li key={id}>
                <Link href={POLICIES[id].href} className="pg-card">
                  <span className="pg-card-title" style={{ marginBottom: 0 }}>
                    {POLICIES[id].title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
