import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Guides | PrideApp.Site",
  description: "Short guides for Cape Town Pride: your first Pride, parade day, access and arriving alone.",
};

export default async function GuidesPage() {
  const guides = await prisma.guide.findMany({
    where: { status: "published" },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
    select: {
      slug: true,
      title: true,
      summary: true,
      isSample: true,
    },
  });

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Guides</p>
          <div className="pg-head-row">
            <div>
              <h1>Short guides</h1>
              <p className="pg-lead">
                Short, practical pieces for the festival. Every guide names its source where it relies on
                one. See the <Link href="/care">care resources</Link> for support services.
              </p>
            </div>
            <div className="pg-aside">
              Need support?
              <br />
              <Link href="/care">Care resources &rarr;</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          {guides.length === 0 ? (
            <p className="pg-empty">No guides are published yet. Check again closer to Pride.</p>
          ) : (
            <ul className="pg-stack">
              {guides.map((guide) => (
                <li key={guide.slug}>
                  <Link href={`/guides/${guide.slug}`} className="pg-card">
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "baseline",
                        gap: "4px 12px",
                      }}
                    >
                      <span className="pg-card-title" style={{ marginBottom: 0 }}>
                        {guide.title}
                      </span>
                      {guide.isSample ? <span className="pg-chip pg-chip--warn">Sample</span> : null}
                    </div>
                    <p className="pg-card-sub" style={{ marginTop: 6 }}>
                      {guide.summary}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <p className="pg-note">
            Guides are general information only, not medical, legal or safety advice.
          </p>
        </div>
      </section>
    </div>
  );
}
