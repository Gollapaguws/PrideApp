import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  CONNECT_TAGS,
  connectEnabled,
  getConnectAccess,
  isConnectArea,
  isConnectTag,
  visibleProfileWhere,
} from "@/lib/connect";
import { getBlockedIds } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pride Connect Discover | PrideApp.Site",
  robots: { index: false, follow: false },
};

export default async function ConnectDiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ area?: string; tag?: string }>;
}) {
  if (!connectEnabled()) notFound();

  const access = await getConnectAccess();
  if (access.state !== "ok") redirect("/connect");

  const { area: areaRaw, tag: tagRaw } = await searchParams;
  const area = isConnectArea(areaRaw) ? areaRaw : "";
  const tag = isConnectTag(tagRaw) ? tagRaw : "";

  const blockedIds = await getBlockedIds(access.user.id);
  const baseWhere = visibleProfileWhere();

  const [areaCounts, profiles] = await Promise.all([
    prisma.connectProfile.groupBy({
      by: ["area"],
      where: baseWhere,
      _count: { _all: true },
      orderBy: { area: "asc" },
    }),
    prisma.connectProfile.findMany({
      where: {
        ...baseWhere,
        userId: { notIn: [access.user.id, ...blockedIds] },
        ...(area ? { area } : {}),
        ...(tag ? { tags: { has: tag } } : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 60,
      select: {
        id: true,
        displayName: true,
        area: true,
        tags: true,
        bio: true,
        photos: { orderBy: { sortOrder: "asc" }, take: 1, select: { id: true } },
      },
    }),
  ]);

  const areas = areaCounts.filter((row) => row._count._all > 0);

  function href(next: { area?: string; tag?: string }) {
    const params = new URLSearchParams();
    if (next.area) params.set("area", next.area);
    if (next.tag) params.set("tag", next.tag);
    const qs = params.toString();
    return qs ? `/connect/discover?${qs}` : "/connect/discover";
  }

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <nav className="pg-crumb">
            <Link href="/connect">Pride Connect</Link> / Discover
          </nav>
          <div className="pg-head-row">
            <div>
              <p className="pg-eyebrow">Verified adults only</p>
              <h1>Discover</h1>
              <p className="pg-lead">
                Pick an area or a tag. There is no distance, no &quot;online now&quot; and no paid place.
              </p>
            </div>
            <div className="pg-actions" style={{ marginTop: 0 }}>
              <Link href="/connect/profile" className="pg-btn pg-btn--ghost">
                My profile
              </Link>
              <Link href="/connect/matches" className="pg-btn pg-btn--ghost">
                Matches
              </Link>
            </div>
          </div>
          <nav className="pg-pills pg-pills--band" aria-label="Areas">
            <Link href={href({ tag })} className="pg-pill" aria-current={area === "" ? true : undefined}>
              All areas
            </Link>
            {areas.map((row) => (
              <Link
                key={row.area}
                href={href({ area: row.area, tag })}
                className="pg-pill"
                aria-current={area === row.area ? true : undefined}
              >
                {row.area} <span className="pg-count">{row._count._all}</span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          <form action="/connect/discover" method="get" className="flex flex-wrap items-center gap-2" role="search">
            {area ? <input type="hidden" name="area" value={area} /> : null}
            <label htmlFor="connect-tag" className="text-sm muted">
              Tag
            </label>
            <select id="connect-tag" name="tag" defaultValue={tag} className="field px-3 py-2 text-sm">
              <option value="">All tags</option>
              {CONNECT_TAGS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-solid">
              Filter
            </button>
            {area || tag ? (
              <Link href="/connect/discover" className="text-sm underline">
                Clear
              </Link>
            ) : null}
          </form>

          <p className="pg-meta" style={{ margin: "14px 0 18px" }}>
            {profiles.length} {profiles.length === 1 ? "profile" : "profiles"}
            {area ? ` in ${area}` : ""}
            {tag ? ` tagged ${tag}` : ""}. Newest profile changes first; there is no paid ranking.
          </p>

          {profiles.length === 0 ? (
            <p className="pg-empty">
              No one is here yet. Try another area or tag, or{" "}
              <Link href="/connect/profile">make your profile visible</Link>.
            </p>
          ) : (
            <div className="pg-grid pg-grid--three">
              {profiles.map((profile) => {
                const photo = profile.photos[0];
                return (
                  <Link
                    key={profile.id}
                    href={`/connect/p/${encodeURIComponent(profile.id)}`}
                    className="pg-card pg-photo-card"
                  >
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/connect/photos/${encodeURIComponent(photo.id)}`}
                        alt={`Photo of ${profile.displayName}`}
                      />
                    ) : null}
                    <div className="pg-photo-body">
                      <span className="pg-card-title" style={{ marginBottom: 0 }}>
                        {profile.displayName}
                      </span>
                      <span className="pg-meta">
                        Verified adult · {profile.area}
                      </span>
                      {profile.tags.length > 0 ? (
                        <span className="pg-meta">
                          {profile.tags.slice(0, 3).join(" · ")}
                          {profile.tags.length > 3 ? ` +${profile.tags.length - 3}` : ""}
                        </span>
                      ) : null}
                      {profile.bio ? (
                        <span className="pg-card-sub">
                          {profile.bio.length > 90 ? `${profile.bio.slice(0, 90)}…` : profile.bio}
                        </span>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          <p className="pg-note">
            No profiles show from a blocked person or from someone who withdrew consent.{" "}
            <Link href="/sos">SOS</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
