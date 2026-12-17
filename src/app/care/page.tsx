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
    <div className="wrap space-y-8 py-10">
      <header className="space-y-2">
        <p className="kicker">Care</p>
        <h1 className="text-[clamp(30px,4vw,44px)] leading-tight">Care resources</h1>
        <p className="muted max-w-2xl">
          Support services for Cape Town. Every entry names its source and the date it was last
          checked. We do not vet or endorse any service. If a life is in danger, call{" "}
          <a className="font-semibold underline" href="tel:112">
            112
          </a>{" "}
          now, or open the{" "}
          <Link href="/sos" className="underline">
            SOS page
          </Link>
          .
        </p>
      </header>

      {anySample ? (
        <p className="panel border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Sample data. Entries marked Sample are invented for testing. They are not real services.
        </p>
      ) : null}

      {resources.length === 0 ? (
        <p className="panel p-6 muted">
          No care resources are published yet. In an emergency, call 112 or see the{" "}
          <Link href="/sos" className="underline">
            SOS page
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-10">
          {[...groups.entries()].map(([kind, group]) => (
            <section key={kind} className="space-y-3">
              <h2 className="text-xl">
                {CARE_KINDS.find(([value]) => value === kind)?.[1] ?? "Other"}
              </h2>
              <ul className="space-y-3">
                {group.map((resource) => (
                  <li key={resource.id} className="card space-y-2 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg">{resource.name}</span>
                      {resource.isSample ? (
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] uppercase tracking-wider faint">
                          Sample
                        </span>
                      ) : null}
                    </div>
                    {resource.description ? (
                      <p className="text-[14.5px] muted">{resource.description}</p>
                    ) : null}
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                      {resource.phone ? (
                        <div>
                          <dt className="tag">Phone</dt>
                          <dd className="m-0">
                            <a className="underline" href={telHref(resource.phone)}>
                              {resource.phone}
                            </a>
                          </dd>
                        </div>
                      ) : null}
                      {resource.url ? (
                        <div>
                          <dt className="tag">Web</dt>
                          <dd className="m-0 break-all">
                            <a
                              className="underline"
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
                          <dt className="tag">Address</dt>
                          <dd className="m-0">{resource.address}</dd>
                        </div>
                      ) : null}
                    </dl>
                    <p className="text-xs faint">
                      Source:{" "}
                      {resource.sourceUrl ? (
                        <a
                          className="underline"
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

      <p className="max-w-2xl text-xs faint">
        Care entries are information only, not medical or legal advice. The app does not dispatch
        emergency services. A listing or a link is not an endorsement.
      </p>
    </div>
  );
}
