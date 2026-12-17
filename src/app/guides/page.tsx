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
    <div className="wrap space-y-8 py-10">
      <header className="space-y-2">
        <p className="kicker">Guides</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Short guides</h1>
        <p className="muted max-w-2xl">
          Short, practical pieces for the festival. Every guide names its source where it relies on
          one. See the{" "}
          <Link href="/care" className="underline">
            care resources
          </Link>{" "}
          for support services.
        </p>
      </header>

      {guides.length === 0 ? (
        <p className="panel p-6 muted">No guides are published yet. Check again closer to Pride.</p>
      ) : (
        <ul className="space-y-3">
          {guides.map((guide) => (
            <li key={guide.slug}>
              <Link href={`/guides/${guide.slug}`} className="card block p-5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-lg">{guide.title}</span>
                  {guide.isSample ? (
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] uppercase tracking-wider faint">
                      Sample
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-[14.5px] muted">{guide.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs faint">
        Guides are general information only, not medical, legal or safety advice.
      </p>
    </div>
  );
}
