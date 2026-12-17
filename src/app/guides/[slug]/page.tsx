import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { shortDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = await prisma.guide.findFirst({
    where: { slug, status: "published" },
    select: { title: true, summary: true },
  });
  if (!guide) return { title: "Guide not found | PrideApp.Site" };
  return { title: `${guide.title} | PrideApp.Site`, description: guide.summary };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const guide = await prisma.guide.findFirst({
    where: { slug, status: "published" },
    select: {
      slug: true,
      title: true,
      summary: true,
      body: true,
      sourceName: true,
      sourceUrl: true,
      isSample: true,
      updatedAt: true,
    },
  });

  if (!guide) notFound();

  const paragraphs = guide.body
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container pg-container--narrow">
          <nav className="pg-crumb">
            <Link href="/guides">Guides</Link>
          </nav>
          <p className="pg-eyebrow">Guide</p>
          <h1>{guide.title}</h1>
          <p className="pg-lead">{guide.summary}</p>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container pg-container--narrow">
          <div className="pg-stack" style={{ gap: 18 }}>
            {guide.isSample ? (
              <p className="pg-notice">
                Sample data. This guide is invented for testing and is not real advice or a real guide.
              </p>
            ) : null}

            <div className="pg-prose">
              {paragraphs.map((paragraph, index) => (
                <p key={index} style={{ whiteSpace: "pre-line" }}>
                  {paragraph}
                </p>
              ))}
            </div>

            {guide.sourceName ? (
              <div className="pg-card pg-card--plain" style={{ padding: 16 }}>
                <p className="pg-meta" style={{ margin: 0 }}>
                  Source:{" "}
                  {guide.sourceUrl ? (
                    <a
                      style={{ textDecoration: "underline", color: "#fff" }}
                      href={guide.sourceUrl}
                      rel="noopener noreferrer nofollow"
                      target="_blank"
                    >
                      {guide.sourceName}
                    </a>
                  ) : (
                    guide.sourceName
                  )}
                </p>
              </div>
            ) : null}

            <p className="pg-meta">
              Last updated {shortDate(guide.updatedAt)}. General information only.
            </p>

            <div className="pg-actions" style={{ marginTop: 0 }}>
              <Link href="/guides" className="pg-btn pg-btn--ghost">
                All guides
              </Link>
              <Link href="/care" className="pg-btn pg-btn--ghost">
                Care resources
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
