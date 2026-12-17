import type { Metadata } from "next";
import Link from "next/link";
import { CARE_KINDS } from "@/lib/content-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Care resources | PrideApp.Site",
  description:
    "Care and support services in Cape Town. Every entry names its source and the date it was last checked.",
};

function telHref(number: string) {
  return `tel:${number.replace(/[^+\d]/g, "")}`;
}

function checkedLabel(date: Date) {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: "Africa/Johannesburg",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function CarePage() {
  const resources = await prisma.careResource.findMany({
    where: { status: "published" },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      kind: true,
      description: true,
      phone: true,
      url: true,
      address: true,
      sourceName: true,
      sourceUrl: true,
      lastVerifiedAt: true,
      isSample: true,
    },
  });

  const kindOrder = CARE_KINDS.map(([kind]) => kind as string);
  const groups = new Map<string, typeof resources>();
  for (const resource of resources) {
    const key = kindOrder.includes(resource.kind) ? resource.kind : "other";
    groups.set(key, [...(groups.get(key) ?? []), resource]);
  }
  const anySample = resources.some((resource) => resource.isSample);

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Care</p>
          <div className="pg-head-row">
            <div>
              <h1>Care resources</h1>
              <p className="pg-lead">
                Support services for Cape Town. Every entry names its source and the date it was last
                checked. We do not vet or endorse any service. If a life is in danger, call{" "}
                <a href="tel:112">112</a> now, or open the <Link href="/sos">SOS page</Link>.
              </p>
            </div>
            <div className="pg-aside">
              Life in danger?
              <br />
              <Link href="/sos">Emergency help &rarr;</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          {anySample ? (
            <p className="pg-notice" style={{ marginBottom: 20 }}>
              Sample data. Entries marked Sample are invented for testing. They are not real services.
            </p>
          ) : null}

          {resources.length === 0 ? (
            <p className="pg-empty">
              No care resources are published yet. In an emergency, call 112 or see the{" "}
              <Link href="/sos">SOS page</Link>.
            </p>
          ) : (
            <div className="pg-stack" style={{ gap: 32 }}>
              {[...groups.entries()].map(([kind, group]) => (
                <section key={kind}>
                  <h2 className="pg-section-title">
                    {CARE_KINDS.find(([value]) => value === kind)?.[1] ?? "Other"}
                  </h2>
                  <ul className="pg-stack">
                    {group.map((resource) => (
                      <li key={resource.id} className="pg-card pg-card--plain">
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 6,
                          }}
                        >
                          <span className="pg-card-title" style={{ marginBottom: 0 }}>
                            {resource.name}
                          </span>
                          {resource.isSample ? (
                            <span className="pg-chip pg-chip--warn">Sample</span>
                          ) : null}
                        </div>
                        {resource.description ? (
                          <p className="pg-card-sub" style={{ marginBottom: 12 }}>
                            {resource.description}
                          </p>
                        ) : null}
                        <dl
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                            gap: "8px 24px",
                            margin: 0,
                          }}
                        >
                          {resource.phone ? (
                            <div>
                              <dt className="pg-kicker-sm" style={{ marginBottom: 2 }}>
                                Phone
                              </dt>
                              <dd style={{ margin: 0, fontSize: "0.9rem" }}>
                                <a style={{ textDecoration: "underline" }} href={telHref(resource.phone)}>
                                  {resource.phone}
                                </a>
                              </dd>
                            </div>
                          ) : null}
                          {resource.url ? (
                            <div>
                              <dt className="pg-kicker-sm" style={{ marginBottom: 2 }}>
                                Web
                              </dt>
                              <dd style={{ margin: 0, fontSize: "0.9rem", wordBreak: "break-all" }}>
                                <a
                                  style={{ textDecoration: "underline" }}
                                  href={resource.url}
                                  rel="noopener noreferrer nofollow"
                                  target="_blank"
                                >
                                  {resource.url}
                                </a>
                              </dd>
                            </div>
                          ) : null}
                          {resource.address ? (
                            <div>
                              <dt className="pg-kicker-sm" style={{ marginBottom: 2 }}>
                                Address
                              </dt>
                              <dd style={{ margin: 0, fontSize: "0.9rem" }}>{resource.address}</dd>
                            </div>
                          ) : null}
                        </dl>
                        <p className="pg-meta" style={{ marginTop: 12 }}>
                          Source:{" "}
                          {resource.sourceUrl ? (
                            <a
                              style={{ textDecoration: "underline", color: "var(--pg-dark-muted)" }}
                              href={resource.sourceUrl}
                              rel="noopener noreferrer nofollow"
                              target="_blank"
                            >
                              {resource.sourceName}
                            </a>
                          ) : (
                            resource.sourceName
                          )}{" "}
                          · Last checked {checkedLabel(resource.lastVerifiedAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}

          <p className="pg-note">
            Care entries are information only, not medical or legal advice. The app does not dispatch
            emergency services. A listing or a link is not an endorsement.
          </p>
        </div>
      </section>
    </div>
  );
}
