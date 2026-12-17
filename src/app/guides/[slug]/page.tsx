import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/dates";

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
    <article className="wrap max-w-3xl space-y-6 py-10">
      <nav className="text-sm muted">
        <Link href="/guides" className="underline">
          Guides
        </Link>
      </nav>

      {guide.isSample ? (
        <p className="panel border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Sample data. This guide is invented for testing and is not real advice or a real guide.
        </p>
      ) : null}

      <header className="space-y-2">
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">{guide.title}</h1>
        <p className="muted max-w-2xl">{guide.summary}</p>
      </header>

      <div className="space-y-4 text-[15.5px] leading-relaxed">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </div>

      {guide.sourceName ? (
        <p className="panel p-4 text-sm">
          Source:{" "}
          {guide.sourceUrl ? (
            <a
              className="underline"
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
      ) : null}

      <p className="text-xs faint">Last updated {dayKey(guide.updatedAt)}. General information only.</p>

      <div className="flex flex-wrap gap-3">
        <Link href="/guides" className="btn">
          All guides
        </Link>
        <Link href="/care" className="btn">
          Care resources
        </Link>
      </div>
    </article>
  );
}
