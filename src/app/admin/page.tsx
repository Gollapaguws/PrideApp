import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/age-gate";
import { connectEnabled } from "@/lib/connect";
import {
  isConnectReportTarget,
  isMuted,
  isUrgentReport,
  muteLabel,
  REPORT_REASONS,
} from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { dayKey, dayLabel, shortDate, timeLabel } from "@/lib/dates";
import { TrustBadge } from "@/components/trust-badge";
import {
  AgeCheckDecisionForm,
  AgeForm,
  CareForm,
  ConnectActionForm,
  PridePlusForm,
  EventForm,
  GroupForm,
  GuideForm,
  ImportEventsForm,
  ListingEditForm,
  NewCareForm,
  NewEventForm,
  NewGroupForm,
  NewGuideForm,
  NewRoomForm,
  RemoveMessageForm,
  ReportEventAction,
  ReportForm,
  ReportListingAction,
  RoomForm,
  SosForm,
  TrustForm,
  UserModerationForm,
  VerificationForm,
} from "./admin-forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin | PrideApp.Site",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 25;

type SearchParams = { tab?: string; q?: string; page?: string };

function formatDate(value: Date | null) {
  if (!value) return "—";
  return value.toISOString().slice(0, 10);
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getSessionUser();

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="pg">
        <section className="pg-band">
          <div className="pg-container pg-container--narrow">
            <p className="pg-eyebrow">Admin</p>
            <h1>Admin</h1>
            <p className="pg-lead">Only an admin may open this page.</p>
          </div>
        </section>
        <section className="pg-body pg-body--tight">
          <div className="pg-container pg-container--narrow">
            <p className="pg-cta-row">
              <span>
                Only an admin may open this page. Sign in with an admin email.
              </span>
              <Link href="/signin" className="pg-btn pg-btn--magenta">
                Sign in
              </Link>
            </p>
          </div>
        </section>
      </div>
    );
  }

  const { tab, q, page } = await searchParams;
  const connectOn = connectEnabled();
  const view =
    tab === "listings"
      ? "listings"
      : tab === "users"
        ? "users"
        : tab === "reports"
          ? "reports"
          : tab === "rooms"
            ? "rooms"
            : tab === "groups"
              ? "groups"
              : tab === "sos"
                ? "sos"
                : tab === "events"
                  ? "events"
                  : tab === "guides"
                    ? "guides"
                    : tab === "care"
                      ? "care"
                      : tab === "age-checks"
                        ? "age-checks"
                        : tab === "connect" && connectOn
                          ? "connect"
                          : tab === "audit"
                            ? "audit"
                            : "overview";
  const query = (q ?? "").trim();
  const currentPage = Math.max(1, Number(page) || 1);

  const [
    listingCount,
    userCount,
    openReportCount,
    roomCount,
    groupCount,
    sosCount,
    eventCount,
    guideCount,
    careCount,
    pendingAgeCheckCount,
    auditCount,
    connectReportCount,
  ] = await Promise.all([
    prisma.listing.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.report.count({ where: { state: { in: ["OPEN", "REVIEWING"] } } }),
    prisma.room.count(),
    prisma.group.count(),
    prisma.sosContact.count(),
    prisma.event.count(),
    prisma.guide.count(),
    prisma.careResource.count(),
    prisma.ageCheck.count({ where: { state: "PENDING" } }),
    prisma.auditLog.count(),
    prisma.report.count({
      where: {
        targetType: { in: ["connect_profile", "connect_message"] },
        state: { in: ["OPEN", "REVIEWING"] },
      },
    }),
  ]);

  const listingWhere = {
    deletedAt: null,
    ...(query
      ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { address: { contains: query, mode: "insensitive" as const } }] }
      : {}),
  };
  const userWhere = {
    deletedAt: null,
    ...(query ? { email: { contains: query, mode: "insensitive" as const } } : {}),
  };
  const eventWhere = query
    ? {
        OR: [
          { title: { contains: query, mode: "insensitive" as const } },
          { slug: { contains: query, mode: "insensitive" as const } },
        ],
      }
    : {};

  const auditWhere = query
    ? {
        OR: [
          { action: { contains: query, mode: "insensitive" as const } },
          { entity: { contains: query, mode: "insensitive" as const } },
          { entityId: { contains: query, mode: "insensitive" as const } },
          { actorId: { contains: query, mode: "insensitive" as const } },
        ],
      }
    : {};

  const total =
    view === "overview"
      ? 0
      : view === "audit"
        ? await prisma.auditLog.count({ where: auditWhere })
        : view === "age-checks"
      ? pendingAgeCheckCount
      : view === "connect"
        ? connectReportCount
      : view === "reports"
        ? openReportCount
        : view === "users"
          ? await prisma.user.count({ where: userWhere })
          : view === "rooms"
            ? roomCount
            : view === "groups"
              ? groupCount
              : view === "sos"
                ? sosCount
                : view === "events"
              ? await prisma.event.count({ where: eventWhere })
              : view === "guides"
                ? guideCount
                : view === "care"
                  ? careCount
                  : await prisma.listing.count({ where: listingWhere });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const listings =
    view === "listings"
      ? await prisma.listing.findMany({
          where: listingWhere,
          orderBy: { name: "asc" },
          skip: (currentPage - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          select: {
            slug: true,
            name: true,
            description: true,
            address: true,
            phone: true,
            website: true,
            trustStatus: true,
            category: { select: { name: true, slug: true } },
            submittedBy: { select: { email: true } },
            verifications: {
              where: { outcome: { in: ["PASSED", "PENDING"] } },
              orderBy: { createdAt: "desc" },
              select: { kind: true, outcome: true, evidenceUrl: true, notes: true, createdAt: true },
            },
          },
        })
      : [];

  const listingCategories =
    view === "listings"
      ? await prisma.category.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: { slug: true, name: true },
        })
      : [];

  const users =
    view === "users"
      ? await prisma.user.findMany({
          where: userWhere,
          orderBy: { createdAt: "desc" },
          skip: (currentPage - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            mutedUntil: true,
            ageVerifiedAt: true,
            createdAt: true,
          },
        })
      : [];

  const reports =
    view === "reports"
      ? await prisma.report.findMany({
          orderBy: [{ state: "asc" }, { createdAt: "desc" }],
          take: 100,
          select: {
            id: true,
            targetType: true,
            targetId: true,
            reason: true,
            detail: true,
            state: true,
            resolution: true,
            createdAt: true,
            handledAt: true,
            reporter: { select: { email: true } },
          },
        })
      : [];

  const rooms =
    view === "rooms"
      ? await prisma.room.findMany({
          orderBy: [{ status: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            topic: true,
            status: true,
            maxMembers: true,
            slowModeSeconds: true,
            sortOrder: true,
            ageRestricted: true,
            isSample: true,
            _count: { select: { members: true, messages: true } },
          },
        })
      : [];

  const groups =
    view === "groups"
      ? await prisma.group.findMany({
          orderBy: [{ country: { name: "asc" } }, { name: "asc" }],
          select: {
            id: true,
            slug: true,
            name: true,
            description: true,
            moderationState: true,
            country: { select: { code: true, name: true, flag: true } },
            _count: { select: { members: true } },
          },
        })
      : [];
  const groupCountries =
    view === "groups"
      ? await prisma.country.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: { code: true, name: true, flag: true },
        })
      : [];

  const sosContacts =
    view === "sos"
      ? await prisma.sosContact.findMany({
          orderBy: [{ region: "asc" }, { kind: "asc" }, { label: "asc" }],
          select: {
            id: true,
            label: true,
            number: true,
            kind: true,
            source: true,
            region: true,
            isActive: true,
            verifiedAt: true,
            needsRecheck: true,
          },
        })
      : [];

  const events =
    view === "events"
      ? await prisma.event.findMany({
          where: eventWhere,
          orderBy: [{ startsAt: "asc" }, { title: "asc" }],
          skip: (currentPage - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          select: {
            slug: true,
            title: true,
            summary: true,
            description: true,
            organiserName: true,
            organiserUrl: true,
            ticketUrl: true,
            startsAt: true,
            endsAt: true,
            venue: true,
            venueArea: true,
            category: true,
            tags: true,
            accessibilityNotes: true,
            priceNote: true,
            ticketMode: true,
            status: true,
            isSample: true,
          },
        })
      : [];

  const guides =
    view === "guides"
      ? await prisma.guide.findMany({
          orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
          select: {
            slug: true,
            title: true,
            summary: true,
            body: true,
            sourceName: true,
            sourceUrl: true,
            status: true,
            sortOrder: true,
            isSample: true,
          },
        })
      : [];

  const careResources =
    view === "care"
      ? await prisma.careResource.findMany({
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
            status: true,
            sortOrder: true,
            isSample: true,
          },
        })
      : [];

  const pendingAgeChecks =
    view === "age-checks"
      ? await prisma.ageCheck.findMany({
          where: { state: "PENDING" },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            challenge: true,
            createdAt: true,
            userId: true,
            user: {
              select: { email: true, profile: { select: { displayName: true } } },
            },
            files: {
              orderBy: { createdAt: "asc" },
              select: { id: true, kind: true },
            },
          },
        })
      : [];

  const recentAgeChecks =
    view === "age-checks"
      ? await prisma.ageCheck.findMany({
          where: { state: { not: "PENDING" } },
          orderBy: { reviewedAt: "desc" },
          take: 20,
          select: {
            id: true,
            state: true,
            reason: true,
            reviewedAt: true,
            user: { select: { email: true } },
          },
        })
      : [];

  const connectReports =
    view === "connect"
      ? await prisma.report.findMany({
          where: { targetType: { in: ["connect_profile", "connect_message"] } },
          orderBy: [{ state: "asc" }, { createdAt: "desc" }],
          take: 100,
          select: {
            id: true,
            targetType: true,
            targetId: true,
            reason: true,
            detail: true,
            state: true,
            resolution: true,
            createdAt: true,
            handledAt: true,
            reporter: { select: { email: true } },
          },
        })
      : [];

  const connectReportProfileIds = connectReports
    .filter((r) => r.targetType === "connect_profile")
    .map((r) => r.targetId);
  const connectReportMessageIds = connectReports
    .filter((r) => r.targetType === "connect_message")
    .map((r) => r.targetId);

  const connectReportProfiles =
    view === "connect" && connectReportProfileIds.length > 0
      ? await prisma.connectProfile.findMany({
          where: { id: { in: connectReportProfileIds } },
          select: {
            id: true,
            userId: true,
            displayName: true,
            bio: true,
            area: true,
            tags: true,
            isVisible: true,
            hiddenByAdmin: true,
            user: { select: { email: true, status: true, mutedUntil: true } },
            photos: { orderBy: { sortOrder: "asc" }, select: { id: true } },
          },
        })
      : [];

  const connectReportMessages =
    view === "connect" && connectReportMessageIds.length > 0
      ? await prisma.connectMessage.findMany({
          where: { id: { in: connectReportMessageIds } },
          select: {
            id: true,
            kind: true,
            body: true,
            createdAt: true,
            removedAt: true,
            matchId: true,
            senderId: true,
            sender: {
              select: {
                email: true,
                status: true,
                mutedUntil: true,
                connectProfile: { select: { displayName: true } },
              },
            },
          },
        })
      : [];

  const connectReportProfileById = new Map(connectReportProfiles.map((p) => [p.id, p]));
  const connectReportMessageById = new Map(connectReportMessages.map((m) => [m.id, m]));

  const connectSenderIds = [...new Set(connectReportMessages.map((m) => m.senderId))];
  const connectSenderProfiles =
    view === "connect" && connectSenderIds.length > 0
      ? await prisma.connectProfile.findMany({
          where: { userId: { in: connectSenderIds } },
          select: { id: true, userId: true },
        })
      : [];
  const connectSenderProfileByUser = new Map(
    connectSenderProfiles.map((p) => [p.userId, p.id]),
  );

  const connectMembers =
    view === "connect"
      ? await prisma.connectProfile.findMany({
          orderBy: { updatedAt: "desc" },
          take: 50,
          select: {
            id: true,
            displayName: true,
            area: true,
            isVisible: true,
            hiddenByAdmin: true,
            updatedAt: true,
            user: { select: { id: true, email: true, status: true, pridePlusUntil: true } },
            photos: { orderBy: { sortOrder: "asc" }, select: { id: true } },
          },
        })
      : [];

  const overview =
    view === "overview"
      ? {
          suggestedListings: await prisma.listing.count({
            where: { deletedAt: null, submittedById: { not: null }, trustStatus: "UNVERIFIED" },
          }),
          pendingVerifications: await prisma.verification.count({ where: { outcome: "PENDING" } }),
          suggestedEvents: await prisma.event.count({
            where: { organiserUserId: { not: null }, status: "draft" },
          }),
          draftEvents: await prisma.event.count({ where: { status: "draft" } }),
          sosToCheck: await prisma.sosContact.count({
            where: { isActive: true, OR: [{ verifiedAt: null }, { needsRecheck: true }] },
          }),
          recentAudit: await prisma.auditLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 6,
            select: { id: true, actorId: true, action: true, entity: true, entityId: true, createdAt: true },
          }),
        }
      : null;

  const auditLogs =
    view === "audit"
      ? await prisma.auditLog.findMany({
          where: auditWhere,
          orderBy: { createdAt: "desc" },
          skip: (currentPage - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          select: {
            id: true,
            actorId: true,
            action: true,
            entity: true,
            entityId: true,
            before: true,
            after: true,
            createdAt: true,
          },
        })
      : [];

  const actorIds = [
    ...new Set(
      [...auditLogs.map((row) => row.actorId), ...(overview?.recentAudit.map((row) => row.actorId) ?? [])].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  ];
  const auditActors =
    actorIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, email: true },
        })
      : [];
  const actorEmail = new Map(auditActors.map((actor) => [actor.id, actor.email]));

  const reportMessageIds = reports.filter((r) => r.targetType === "message").map((r) => r.targetId);
  const reportUserIds = reports.filter((r) => r.targetType === "user").map((r) => r.targetId);
  const reportListingIds = reports.filter((r) => r.targetType === "listing").map((r) => r.targetId);
  const reportEventIds = reports.filter((r) => r.targetType === "event").map((r) => r.targetId);

  const [reportMessages, reportUsers, reportListings, reportEvents] = await Promise.all([
    reportMessageIds.length > 0
      ? prisma.message.findMany({
          where: { id: { in: reportMessageIds } },
          select: {
            id: true,
            body: true,
            deletedAt: true,
            userId: true,
            room: { select: { slug: true, name: true } },
            user: {
              select: { email: true, status: true, mutedUntil: true, profile: { select: { displayName: true } } },
            },
          },
        })
      : Promise.resolve([]),
    reportUserIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: reportUserIds } },
          select: {
            id: true,
            email: true,
            status: true,
            mutedUntil: true,
            profile: { select: { displayName: true } },
          },
        })
      : Promise.resolve([]),
    reportListingIds.length > 0
      ? prisma.listing.findMany({
          where: { id: { in: reportListingIds } },
          select: { id: true, slug: true, name: true, trustStatus: true, deletedAt: true },
        })
      : Promise.resolve([]),
    reportEventIds.length > 0
      ? prisma.event.findMany({
          where: { id: { in: reportEventIds } },
          select: { id: true, slug: true, title: true, status: true },
        })
      : Promise.resolve([]),
  ]);
  const messageById = new Map(reportMessages.map((m) => [m.id, m]));
  const userById = new Map(reportUsers.map((u) => [u.id, u]));
  const reportListingById = new Map(reportListings.map((l) => [l.id, l]));
  const reportEventById = new Map(reportEvents.map((e) => [e.id, e]));

  function href(next: { tab?: string; page?: number }) {
    const params = new URLSearchParams();
    const nextTab = next.tab ?? view;
    if (nextTab !== "overview") params.set("tab", nextTab);
    if (query) params.set("q", query);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin?${qs}` : "/admin";
  }

  return (
    <div className="pg">
      <section className="pg-band">
        <div className="pg-container">
          <p className="pg-eyebrow">Admin</p>
          <div className="pg-head-row">
            <div>
              <h1>Admin</h1>
              <p className="pg-lead">
                Every change here runs the same server checks as the API, and writes an audit row. A
                reason is required. Verification cannot be bought.
              </p>
            </div>
          </div>

          <nav className="pg-pills" aria-label="Admin sections">
        <Link
          href={href({ tab: "overview", page: 1 })}
          className="pg-pill"
          aria-current={view === "overview" ? true : undefined}
        >
          Overview
        </Link>
        <Link
          href={href({ tab: "listings", page: 1 })}
          className="pg-pill"
          aria-current={view === "listings" ? true : undefined}
        >
          Listings <span className="pg-count">{listingCount}</span>
        </Link>
        <Link
          href={href({ tab: "users", page: 1 })}
          className="pg-pill"
          aria-current={view === "users" ? true : undefined}
        >
          Users <span className="pg-count">{userCount}</span>
        </Link>
        <Link
          href={href({ tab: "reports", page: 1 })}
          className="pg-pill"
          aria-current={view === "reports" ? true : undefined}
        >
          Reports <span className="pg-count">{openReportCount}</span>
        </Link>
        {connectOn ? (
          <Link
            href={href({ tab: "connect", page: 1 })}
            className="pg-pill"
            aria-current={view === "connect" ? true : undefined}
          >
            Pride Connect <span className="pg-count">{connectReportCount}</span>
          </Link>
        ) : null}
        <Link
          href={href({ tab: "rooms", page: 1 })}
          className="pg-pill"
          aria-current={view === "rooms" ? true : undefined}
        >
          Rooms <span className="pg-count">{roomCount}</span>
        </Link>
        <Link
          href={href({ tab: "groups", page: 1 })}
          className="pg-pill"
          aria-current={view === "groups" ? true : undefined}
        >
          Groups <span className="pg-count">{groupCount}</span>
        </Link>
        <Link
          href={href({ tab: "sos", page: 1 })}
          className="pg-pill"
          aria-current={view === "sos" ? true : undefined}
        >
          SOS numbers <span className="pg-count">{sosCount}</span>
        </Link>
        <Link
          href={href({ tab: "events", page: 1 })}
          className="pg-pill"
          aria-current={view === "events" ? true : undefined}
        >
          Events <span className="pg-count">{eventCount}</span>
        </Link>
        <Link
          href={href({ tab: "guides", page: 1 })}
          className="pg-pill"
          aria-current={view === "guides" ? true : undefined}
        >
          Guides <span className="pg-count">{guideCount}</span>
        </Link>
        <Link
          href={href({ tab: "care", page: 1 })}
          className="pg-pill"
          aria-current={view === "care" ? true : undefined}
        >
          Care <span className="pg-count">{careCount}</span>
        </Link>
        <Link
          href={href({ tab: "age-checks", page: 1 })}
          className="pg-pill"
          aria-current={view === "age-checks" ? true : undefined}
        >
          Age checks <span className="pg-count">{pendingAgeCheckCount}</span>
        </Link>
        <Link
          href={href({ tab: "audit", page: 1 })}
          className="pg-pill"
          aria-current={view === "audit" ? true : undefined}
        >
          Audit log <span className="pg-count">{auditCount}</span>
        </Link>
      </nav>
        </div>
      </section>

      <section className="pg-body">
        <div className="pg-container">
          <div className="space-y-8">

      {pendingAgeCheckCount > 0 && view !== "age-checks" ? (
        <p className="pg-notice" style={{ margin: 0 }}>
          <strong>
            {pendingAgeCheckCount} adult {pendingAgeCheckCount === 1 ? "check is" : "checks are"} waiting.
          </strong>{" "}
          A photo ID and a liveness selfie are in the queue and need a decision.{" "}
          <Link href={href({ tab: "age-checks", page: 1 })} style={{ textDecoration: "underline" }}>
            Review and allow or deny
          </Link>
          .
        </p>
      ) : null}

      {(view === "listings" || view === "users" || view === "events" || view === "audit") ? (
      <form action="/admin" method="get" className="flex flex-wrap gap-2" role="search">
        {view === "listings" ? <input type="hidden" name="tab" value="listings" /> : null}
        {view === "users" ? <input type="hidden" name="tab" value="users" /> : null}
        {view === "events" ? <input type="hidden" name="tab" value="events" /> : null}
        {view === "audit" ? <input type="hidden" name="tab" value="audit" /> : null}
        <label htmlFor="admin-search" className="sr-only">
          {view === "users"
            ? "Search by email"
            : view === "events"
              ? "Search by title or slug"
              : view === "audit"
                ? "Search action, entity or actor"
                : "Search by name or area"}
        </label>
        <input
          id="admin-search"
          type="search"
          name="q"
          defaultValue={query}
          placeholder={
            view === "users"
              ? "Search by email"
              : view === "events"
                ? "Search by title or slug"
                : view === "audit"
                  ? "Search action, entity or actor"
                  : "Search by name or area"
          }
          className="min-w-0 flex-1 field px-3 py-2 text-sm"
        />
        <button type="submit" className="btn-solid">
          Search
        </button>
        {query ? (
          <Link href={href({ page: 1 })} className="self-center text-sm underline">
            Clear
          </Link>
        ) : null}
      </form>
      ) : null}

      <p className="text-sm muted">
        {view === "overview"
          ? "Counts of what needs attention, and the latest admin actions."
          : view === "audit"
            ? `${total} audit ${total === 1 ? "row" : "rows"}${query ? ` that match "${query}"` : ""}; the newest are shown first.`
            : view === "age-checks"
          ? `${pendingAgeCheckCount} ${pendingAgeCheckCount === 1 ? "check is" : "checks are"} waiting for review. The photos are deleted when you save a decision.`
          : view === "connect"
            ? `${connectReportCount} open Pride Connect ${connectReportCount === 1 ? "report" : "reports"}; the newest are shown first. Reports marked under 18 are urgent.`
          : view === "reports"
            ? `${openReportCount} open ${openReportCount === 1 ? "report" : "reports"}; the newest are shown first.`
            : view === "rooms"
              ? `${roomCount} ${roomCount === 1 ? "room" : "rooms"}. Archived rooms are hidden from the public list; their messages stay for moderators.`
              : view === "groups"
                ? `${groupCount} ${groupCount === 1 ? "group" : "groups"}. Read-only groups show in public but take no new joins. Closed groups are hidden. A group shows a count only, never a member list.`
                : view === "sos"
                  ? `${sosCount} emergency ${sosCount === 1 ? "number" : "numbers"}. Tick "I phoned this number today" only after a real call. The public SOS page then shows the check date.`
                  : view === "events"
                ? `${total} ${total === 1 ? "event" : "events"}${query ? ` that match "${query}"` : ""}. Drafts stay hidden from the calendar until you publish them.`
                : view === "guides"
                  ? `${guideCount} ${guideCount === 1 ? "guide" : "guides"}. Drafts stay hidden until you publish them.`
                  : view === "care"
                    ? `${careCount} ${careCount === 1 ? "care entry" : "care entries"}. Every entry needs a named source and the date the details were last checked.`
                    : `${total} ${view === "users" ? (total === 1 ? "user" : "users") : total === 1 ? "listing" : "listings"}${query ? ` that match "${query}"` : ""}`}
      </p>

      {view === "overview" && overview ? (
        <div className="space-y-4">
          <div className="pg-stats">
            {[
              { label: "Suggested listings to review", value: overview.suggestedListings, tab: "listings", note: "Hidden until reviewed" },
              { label: "Open reports", value: openReportCount, tab: "reports", note: "Newest first" },
              { label: "Age checks waiting", value: pendingAgeCheckCount, tab: "age-checks", note: "Photos deleted on save" },
              ...(connectOn
                ? [{ label: "Pride Connect reports", value: connectReportCount, tab: "connect", note: "Urgent if under 18" }]
                : []),
              { label: "Suggested events in draft", value: overview.suggestedEvents, tab: "events", note: "Not on the calendar" },
              { label: "Proof waiting on checks", value: overview.pendingVerifications, tab: "listings", note: "Trust label claims" },
              { label: "SOS numbers to check", value: overview.sosToCheck, tab: "sos", note: "No check date or needs recheck" },
              { label: "All drafts (events)", value: overview.draftEvents, tab: "events", note: "Hidden until published" },
              { label: "Listings", value: listingCount, tab: "listings", note: "Public and hidden" },
              { label: "Users", value: userCount, tab: "users", note: "Accounts not deleted" },
            ].map((item) => (
              <Link key={item.label} href={href({ tab: item.tab, page: 1 })} className="pg-card pg-card--plain pg-stat">
                <span className="pg-stat-num">{item.value}</span>
                <span className="pg-stat-label">{item.label}</span>
                <span className="pg-stat-note">{item.note}</span>
              </Link>
            ))}
          </div>
          <section className="pg-section">
            <div className="pg-head-row pg-head-row--tight" style={{ marginBottom: 14 }}>
              <h2 className="pg-section-title" style={{ marginBottom: 0 }}>
                Recent admin actions
              </h2>
              <Link href={href({ tab: "audit", page: 1 })} className="pg-btn pg-btn--ghost">
                Open the audit log
              </Link>
            </div>
            {overview.recentAudit.length === 0 ? (
              <p className="pg-empty">No audit rows yet.</p>
            ) : (
              <ul className="pg-stack" style={{ gap: 10 }}>
                {overview.recentAudit.map((row) => (
                  <li key={row.id} className="pg-card pg-card--plain" style={{ padding: "14px 18px" }}>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="pg-chip">{row.action}</span>
                      <span className="text-xs muted">
                        {row.entity} · {row.entityId}
                      </span>
                      <span className="text-xs faint">
                        {shortDate(row.createdAt)} {timeLabel(row.createdAt)} ·{" "}
                        {row.actorId ? (actorEmail.get(row.actorId) ?? row.actorId) : "System"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : view === "audit" ? (
        <div className="space-y-2">
          {auditLogs.map((row) => (
            <article key={row.id} className="space-y-2 panel p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pg-chip">{row.action}</span>
                <span className="font-medium">{row.entity}</span>
                <span className="text-xs faint">{row.entityId}</span>
              </div>
              <p className="text-xs muted">
                {shortDate(row.createdAt)} {timeLabel(row.createdAt)} ·{" "}
                {row.actorId ? (actorEmail.get(row.actorId) ?? `User ${row.actorId}`) : "System"}
              </p>
              {row.before !== null || row.after !== null ? (
                <details className="text-xs">
                  <summary className="cursor-pointer underline">Before and after</summary>
                  <div className="grid gap-2 pt-2 md:grid-cols-2">
                    <div>
                      <p className="faint">Before</p>
                      <pre className="overflow-x-auto rounded-none border border-white/10 p-2">
                        {row.before === null ? "—" : JSON.stringify(row.before, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <p className="faint">After</p>
                      <pre className="overflow-x-auto rounded-none border border-white/10 p-2">
                        {row.after === null ? "—" : JSON.stringify(row.after, null, 2)}
                      </pre>
                    </div>
                  </div>
                </details>
              ) : null}
            </article>
          ))}
        </div>
      ) : view === "listings" ? (
        <ul className="space-y-2">
          {listings.map((listing) => (
            <li
              key={listing.slug}
              className="space-y-2 panel p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/directory/${listing.slug}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {listing.name}
                </Link>
                <TrustBadge status={listing.trustStatus} />
                <span className="text-xs faint">
                  {listing.category.name} · {listing.address}
                </span>
              </div>
              <p className="text-xs muted">
                Passed checks:{" "}
                {listing.verifications.filter((item) => item.outcome === "PASSED").length === 0
                  ? "none yet"
                  : [
                      ...new Set(
                        listing.verifications
                          .filter((item) => item.outcome === "PASSED")
                          .map((item) => item.kind),
                      ),
                    ]
                      .map((kind) => kind.toLowerCase().replace("_", " "))
                      .join(", ")}
                {listing.submittedBy ? ` · Suggested by ${listing.submittedBy.email}` : ""}
              </p>
              {listing.verifications
                .filter((item) => item.outcome === "PENDING")
                .map((item, index) => (
                  <p key={`${item.kind}-${index}`} className="text-xs">
                    Proof waiting ({item.kind.toLowerCase()}):{" "}
                    {item.evidenceUrl ? (
                      <a
                        href={item.evidenceUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="underline"
                      >
                        {item.evidenceUrl}
                      </a>
                    ) : null}
                    {item.evidenceUrl && item.notes ? " · " : null}
                    {item.notes ?? ""}
                  </p>
                ))}
              <TrustForm slug={listing.slug} current={listing.trustStatus} />
              <VerificationForm slug={listing.slug} />
              <details className="text-xs">
                <summary className="cursor-pointer underline">Edit listing details</summary>
                <div className="pt-2">
                  <ListingEditForm
                    listing={{
                      slug: listing.slug,
                      name: listing.name,
                      categorySlug: listing.category.slug,
                      description: listing.description,
                      address: listing.address,
                      phone: listing.phone,
                      website: listing.website,
                    }}
                    categories={listingCategories}
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : view === "users" ? (
        <ul className="space-y-2">
          {users.map((item) => (
            <li key={item.id} className="space-y-2 panel p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{item.email}</span>
                <span className="pg-chip">
                  {item.role}
                </span>
                {item.status !== "active" ? (
                  <span className="pg-chip pg-chip--danger">{item.status}</span>
                ) : null}
                {isMuted(item.mutedUntil) ? (
                  <span className="pg-chip pg-chip--warn">
                    Muted until {muteLabel(item.mutedUntil)}
                  </span>
                ) : null}
                <span className="text-xs muted">
                  Adult check: {item.ageVerifiedAt ? `passed on ${formatDate(item.ageVerifiedAt)}` : "not passed"}
                </span>
                <span className="text-xs faint">Joined {formatDate(item.createdAt)}</span>
              </div>
              <AgeForm userId={item.id} verified={Boolean(item.ageVerifiedAt)} />
              <UserModerationForm userId={item.id} status={item.status} muted={isMuted(item.mutedUntil)} />
            </li>
          ))}
        </ul>
      ) : view === "rooms" ? (
        <div className="space-y-4">
          <NewRoomForm />
          <ul className="space-y-2">
            {rooms.map((room) => (
              <li key={room.id} className="space-y-2 panel p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link
                    href={`/rooms/${room.slug}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {room.name}
                  </Link>
                  <span className="pg-chip">{room.status}</span>
                  {room.isSample ? (
                    <span className="pg-chip pg-chip--warn">Sample room</span>
                  ) : null}
                  {room.ageRestricted ? (
                    <span className="pg-chip">ID check needed</span>
                  ) : null}
                  <span className="text-xs faint">
                    {room._count.members} of {room.maxMembers} members · {room._count.messages} messages
                  </span>
                </div>
                <RoomForm room={room} />
              </li>
            ))}
          </ul>
        </div>
      ) : view === "groups" ? (
        <div className="space-y-4">
          <NewGroupForm countries={groupCountries} />
          <ul className="space-y-2">
            {groups.map((group) => (
              <li key={group.id} className="space-y-2 panel p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link
                    href={`/groups/${group.slug}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {group.name}
                  </Link>
                  <span className="pg-chip">
                    {group.country.flag ? `${group.country.flag} ` : ""}
                    {group.country.name}
                  </span>
                  <span className="pg-chip">
                    {group.moderationState}
                  </span>
                  <span className="text-xs faint">
                    {group._count.members} {group._count.members === 1 ? "member" : "members"}
                  </span>
                </div>
                <GroupForm group={group} />
              </li>
            ))}
          </ul>
        </div>
      ) : view === "sos" ? (
        <ul className="space-y-2">
          {sosContacts.map((contact) => (
            <li key={contact.id} className="space-y-2 panel p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{contact.label}</span>
                <span className="text-xs muted">{contact.region}</span>
                <span className="pg-chip">{contact.kind}</span>
                {!contact.isActive ? (
                  <span className="pg-chip">Hidden</span>
                ) : null}
                {contact.verifiedAt ? (
                  <span className="text-xs faint">
                    Checked {formatDate(contact.verifiedAt)}
                  </span>
                ) : (
                  <span className="pg-chip pg-chip--warn">Not checked</span>
                )}
                {contact.needsRecheck ? (
                  <span className="pg-chip pg-chip--warn">Needs recheck</span>
                ) : null}
              </div>
              <SosForm
                contact={{
                  id: contact.id,
                  label: contact.label,
                  number: contact.number,
                  kind: contact.kind,
                  source: contact.source,
                  isActive: contact.isActive,
                  verifiedAt: contact.verifiedAt ? contact.verifiedAt.toISOString() : null,
                  needsRecheck: contact.needsRecheck,
                }}
              />
            </li>
          ))}
        </ul>
      ) : view === "events" ? (
        <div className="space-y-4">
          <NewEventForm />
          <ImportEventsForm />
          <ul className="space-y-2">
            {events.map((event) => (
              <li key={event.slug} className="space-y-2 panel p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {event.status === "published" ? (
                    <Link
                      href={`/events/${event.slug}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {event.title}
                    </Link>
                  ) : (
                    <span className="font-medium">{event.title}</span>
                  )}
                  <span className="pg-chip">
                    {event.status}
                  </span>
                  {event.isSample ? (
                    <span className="pg-chip pg-chip--warn">
                      Sample event
                    </span>
                  ) : null}
                  <span className="text-xs faint">
                    {dayLabel(event.startsAt)} · {timeLabel(event.startsAt)}
                    {event.endsAt ? `–${timeLabel(event.endsAt)}` : ""}
                  </span>
                </div>
                {event.isSample ? (
                  <p className="text-xs muted">
                    Sample events come from the seed. The label stays on every screen.
                  </p>
                ) : null}
                <details className="text-xs">
                  <summary className="cursor-pointer underline">Edit event</summary>
                  <div className="pt-2">
                    <EventForm
                      event={{
                        slug: event.slug,
                        title: event.title,
                        summary: event.summary,
                        description: event.description,
                        organiserName: event.organiserName,
                        organiserUrl: event.organiserUrl,
                        ticketUrl: event.ticketUrl,
                        startsAt: event.startsAt.toISOString(),
                        endsAt: event.endsAt ? event.endsAt.toISOString() : null,
                        venue: event.venue,
                        venueArea: event.venueArea,
                        category: event.category,
                        tags: event.tags,
                        accessibilityNotes: event.accessibilityNotes,
                        priceNote: event.priceNote,
                        ticketMode: event.ticketMode,
                        status: event.status,
                      }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      ) : view === "guides" ? (
        <div className="space-y-4">
          <NewGuideForm />
          <ul className="space-y-2">
            {guides.map((guide) => (
              <li key={guide.slug} className="space-y-2 panel p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {guide.status === "published" ? (
                    <Link
                      href={`/guides/${guide.slug}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {guide.title}
                    </Link>
                  ) : (
                    <span className="font-medium">{guide.title}</span>
                  )}
                  <span className="pg-chip">
                    {guide.status}
                  </span>
                  {guide.isSample ? (
                    <span className="pg-chip pg-chip--warn">
                      Sample guide
                    </span>
                  ) : null}
                  <span className="text-xs faint">/{guide.slug} · order {guide.sortOrder}</span>
                </div>
                {guide.isSample ? (
                  <p className="text-xs muted">
                    Sample guides come from the seed. The label stays on every screen.
                  </p>
                ) : null}
                <details className="text-xs">
                  <summary className="cursor-pointer underline">Edit guide</summary>
                  <div className="pt-2">
                    <GuideForm
                      guide={{
                        slug: guide.slug,
                        title: guide.title,
                        summary: guide.summary,
                        body: guide.body,
                        sourceName: guide.sourceName,
                        sourceUrl: guide.sourceUrl,
                        status: guide.status,
                        sortOrder: guide.sortOrder,
                      }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      ) : view === "care" ? (
        <div className="space-y-4">
          <NewCareForm />
          <ul className="space-y-2">
            {careResources.map((resource) => (
              <li key={resource.id} className="space-y-2 panel p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {resource.status === "published" ? (
                    <Link
                      href="/care"
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {resource.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{resource.name}</span>
                  )}
                  <span className="pg-chip">
                    {resource.status}
                  </span>
                  {resource.isSample ? (
                    <span className="pg-chip pg-chip--warn">
                      Sample entry
                    </span>
                  ) : null}
                  <span className="text-xs faint">
                    Source: {resource.sourceName} · checked {dayKey(resource.lastVerifiedAt)}
                  </span>
                </div>
                <details className="text-xs">
                  <summary className="cursor-pointer underline">Edit care entry</summary>
                  <div className="pt-2">
                    <CareForm
                      resource={{
                        id: resource.id,
                        name: resource.name,
                        kind: resource.kind,
                        description: resource.description,
                        phone: resource.phone,
                        url: resource.url,
                        address: resource.address,
                        sourceName: resource.sourceName,
                        sourceUrl: resource.sourceUrl,
                        lastVerifiedAt: resource.lastVerifiedAt.toISOString(),
                        status: resource.status,
                        sortOrder: resource.sortOrder,
                      }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      ) : view === "age-checks" ? (
        <div className="space-y-4">
          {pendingAgeChecks.map((check) => {
            const selfies = check.files.filter((file) => file.kind === "SELFIE");
            const fronts = check.files.filter((file) => file.kind === "ID_FRONT");
            const backs = check.files.filter((file) => file.kind === "ID_BACK");
            const ready = selfies.length > 0 && fronts.length > 0;
            const ownCheck = check.userId === user.id;
            const media = (fileId: string) =>
              `/api/admin/age-checks/${encodeURIComponent(check.id)}/media/${encodeURIComponent(fileId)}`;
            return (
              <article key={check.id} className="space-y-3 panel p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{check.user.email}</span>
                  <span className="text-xs muted">
                    {check.user.profile?.displayName?.trim() || "Member"}
                  </span>
                  <span className="text-xs faint">Started {formatDate(check.createdAt)}</span>
                </div>
                <p className="text-xs muted">Live prompt: “{check.challenge}”</p>
                {ownCheck ? (
                  <p className="text-xs">
                    This is your own check. Another admin must review it.
                  </p>
                ) : null}
                {!ready ? (
                  <p className="text-xs muted">Waiting for photos: no live selfie or no ID photo yet.</p>
                ) : (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-medium">Live selfie frames ({selfies.length})</p>
                      <div className="flex flex-wrap gap-2">
                        {selfies.map((file) => (
                          <a key={file.id} href={media(file.id)} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={media(file.id)}
                              alt="Live selfie frame"
                              className="h-36 w-48 rounded-none border border-white/10 object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                    {fronts.length > 0 ? (
                      <div className="space-y-1">
                        <p className="text-xs font-medium">ID photo page</p>
                        <div className="flex flex-wrap gap-2">
                          {fronts.map((file) => (
                            <a key={file.id} href={media(file.id)} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={media(file.id)}
                                alt="ID photo page"
                                className="h-36 w-56 rounded-none border border-white/10 object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {backs.length > 0 ? (
                      <div className="space-y-1">
                        <p className="text-xs font-medium">ID back</p>
                        <div className="flex flex-wrap gap-2">
                          {backs.map((file) => (
                            <a key={file.id} href={media(file.id)} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={media(file.id)}
                                alt="ID back"
                                className="h-36 w-56 rounded-none border border-white/10 object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    <p className="text-xs faint">
                      Check the ID is not expired. Do not write the ID number or date of birth in
                      the reason. The photos are deleted as soon as you save.
                    </p>
                    {!ownCheck ? <AgeCheckDecisionForm id={check.id} /> : null}
                  </>
                )}
              </article>
            );
          })}

          {recentAgeChecks.length > 0 ? (
            <section className="space-y-2">
              <h2 className="serif text-lg">Recent decisions</h2>
              <ul className="space-y-1 text-xs muted">
                {recentAgeChecks.map((check) => (
                  <li key={check.id}>
                    {formatDate(check.reviewedAt)} · {check.user.email} ·{" "}
                    {check.state === "PASSED" ? "passed" : "rejected"}
                    {check.reason ? ` · ${check.reason}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : view === "connect" ? (
        <div className="space-y-8">
          <section className="space-y-2">
            <h2 className="serif text-lg">Open reports</h2>
            {connectReports.length === 0 ? (
              <p className="panel p-4 text-sm muted">No Pride Connect reports.</p>
            ) : (
              <ul className="space-y-2">
                {connectReports.map((report) => {
                  const profile =
                    report.targetType === "connect_profile"
                      ? connectReportProfileById.get(report.targetId)
                      : undefined;
                  const message =
                    report.targetType === "connect_message"
                      ? connectReportMessageById.get(report.targetId)
                      : undefined;
                  const owner = message
                    ? {
                        userId: message.senderId,
                        name: message.sender.connectProfile?.displayName ?? "Member",
                        email: message.sender.email,
                        status: message.sender.status,
                        mutedUntil: message.sender.mutedUntil,
                      }
                    : profile
                      ? {
                          userId: profile.userId,
                          name: profile.displayName,
                          email: profile.user.email,
                          status: profile.user.status,
                          mutedUntil: profile.user.mutedUntil,
                        }
                      : null;
                  const profileId =
                    profile?.id ??
                    (message ? connectSenderProfileByUser.get(message.senderId) : undefined);
                  const closed = report.state === "RESOLVED" || report.state === "DISMISSED";
                  return (
                    <li key={report.id} className="space-y-2 panel p-4 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">
                          {REPORT_REASONS[report.reason as keyof typeof REPORT_REASONS] ?? report.reason}
                        </span>
                        {isUrgentReport(report.reason) ? (
                          <span className="pg-chip pg-chip--danger">
                            Urgent: same-day review
                          </span>
                        ) : null}
                        <span className="pg-chip">
                          {report.state}
                        </span>
                        <span className="text-xs faint">
                          {report.targetType === "connect_profile"
                            ? "Pride Connect profile"
                            : "Pride Connect message"}{" "}
                          report · {formatDate(report.createdAt)}
                          {report.reporter?.email ? ` · by ${report.reporter.email}` : ""}
                        </span>
                      </div>
                      {report.detail ? <p className="muted">“{report.detail}”</p> : null}
                      {profile ? (
                        <div className="space-y-1 rounded-none border border-white/10 p-2 text-xs">
                          <p className="faint">
                            Profile: {profile.displayName} ({profile.user.email}) · {profile.area}
                            {profile.user.status !== "active" ? ` · ${profile.user.status}` : ""}
                            {profile.hiddenByAdmin
                              ? " · hidden by admin"
                              : profile.isVisible
                                ? " · visible"
                                : " · hidden by owner"}
                          </p>
                          {profile.bio ? (
                            <p className="whitespace-pre-wrap break-words">{profile.bio}</p>
                          ) : null}
                          {profile.tags.length > 0 ? (
                            <p className="muted">Tags: {profile.tags.join(", ")}</p>
                          ) : null}
                          {profile.photos.length > 0 ? (
                            <p className="flex flex-wrap gap-2">
                              {profile.photos.map((photo, index) => (
                                <a
                                  key={photo.id}
                                  href={`/api/admin/connect/photos/${encodeURIComponent(photo.id)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline"
                                >
                                  Open photo {index + 1}
                                </a>
                              ))}
                            </p>
                          ) : (
                            <p className="muted">No photos.</p>
                          )}
                        </div>
                      ) : null}
                      {message ? (
                        <div className="space-y-1 rounded-none border border-white/10 p-2 text-xs">
                          <p className="faint">
                            By {owner?.name} ({owner?.email})
                            {message.removedAt ? " · already removed" : ""}
                          </p>
                          <p className="whitespace-pre-wrap break-words">
                            {message.removedAt
                              ? "[removed]"
                              : message.body ||
                                (message.kind === "photo"
                                  ? "[photo]"
                                  : message.kind === "voice"
                                    ? "[voice note]"
                                    : "")}
                          </p>
                        </div>
                      ) : null}
                      {report.targetType === "connect_profile" && !profile ? (
                        <p className="text-xs muted">The reported profile no longer exists.</p>
                      ) : null}
                      {report.targetType === "connect_message" && !message ? (
                        <p className="text-xs muted">The reported message no longer exists.</p>
                      ) : null}
                      {!closed ? (
                        <div className="space-y-2">
                          {message && !message.removedAt ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <ConnectActionForm
                                action="remove_message"
                                targetId={message.id}
                                label="Remove message"
                              />
                            </div>
                          ) : null}
                          {owner ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <UserModerationForm
                                userId={owner.userId}
                                status={owner.status}
                                muted={isMuted(owner.mutedUntil)}
                              />
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                      {profileId ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <ConnectActionForm action="hide_profile" targetId={profileId} label="Hide profile" />
                          {profile?.hiddenByAdmin ? (
                            <ConnectActionForm
                              action="unhide_profile"
                              targetId={profileId}
                              label="Restore profile"
                              tone="solid"
                            />
                          ) : null}
                        </div>
                      ) : null}
                      {profile && profile.photos.length > 0 && !closed ? (
                        <details className="text-xs">
                          <summary className="cursor-pointer underline">
                            Remove a reported profile photo
                          </summary>
                          <div className="space-y-2 pt-2">
                            {profile.photos.map((photo, index) => (
                              <ConnectActionForm
                                key={photo.id}
                                action="remove_photo"
                                targetId={photo.id}
                                label={`Remove photo ${index + 1}`}
                              />
                            ))}
                          </div>
                        </details>
                      ) : null}
                      <ReportForm reportId={report.id} state={report.state} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="serif text-lg">Pride+ access</h2>
            <p className="text-xs muted">
              Pride Connect is part of Pride+. No payment is taken in the pilot, so an admin grants
              30 days here. A reason is needed and every grant writes an audit row. When Pride+
              ends, the profile hides from Discover and open chats close.
            </p>
            <PridePlusForm />
          </section>

          <section className="space-y-2">
            <h2 className="serif text-lg">Profiles ({connectMembers.length})</h2>
            {connectMembers.length === 0 ? (
              <p className="panel p-4 text-sm muted">No Pride Connect profiles yet.</p>
            ) : (
              <ul className="space-y-2">
                {connectMembers.map((profile) => (
                  <li key={profile.id} className="space-y-2 panel p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{profile.displayName}</span>
                      <span className="pg-chip">
                        {profile.area}
                      </span>
                      {profile.hiddenByAdmin ? (
                        <span className="pg-chip pg-chip--danger">
                          Hidden by admin
                        </span>
                      ) : profile.isVisible ? (
                        <span className="pg-chip pg-chip--ok">Visible</span>
                      ) : (
                        <span className="pg-chip">
                          Hidden by owner
                        </span>
                      )}
                      {profile.user.status !== "active" ? (
                        <span className="pg-chip pg-chip--danger">
                          {profile.user.status}
                        </span>
                      ) : null}
                      <span className="text-xs faint">{profile.user.email}</span>
                    </div>
                    <p className="text-xs muted">
                      Pride+:{" "}
                      {profile.user.pridePlusUntil && profile.user.pridePlusUntil > new Date()
                        ? `active until ${formatDate(profile.user.pridePlusUntil)}`
                        : "not active"}{" "}
                      · Updated {formatDate(profile.updatedAt)}
                    </p>
                    {profile.photos.length > 0 ? (
                      <p className="flex flex-wrap gap-2 text-xs">
                        {profile.photos.map((photo, index) => (
                          <a
                            key={photo.id}
                            href={`/api/admin/connect/photos/${encodeURIComponent(photo.id)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                          >
                            Open photo {index + 1}
                          </a>
                        ))}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                      <ConnectActionForm action="hide_profile" targetId={profile.id} label="Hide profile" />
                      {profile.hiddenByAdmin ? (
                        <ConnectActionForm
                          action="unhide_profile"
                          targetId={profile.id}
                          label="Restore profile"
                          tone="solid"
                        />
                      ) : null}
                    </div>
                    {profile.photos.length > 0 ? (
                      <details className="text-xs">
                        <summary className="cursor-pointer underline">Remove a photo</summary>
                        <div className="space-y-2 pt-2">
                          {profile.photos.map((photo, index) => (
                            <ConnectActionForm
                              key={photo.id}
                              action="remove_photo"
                              targetId={photo.id}
                              label={`Remove photo ${index + 1}`}
                            />
                          ))}
                        </div>
                      </details>
                    ) : null}
                    <UserModerationForm
                      userId={profile.user.id}
                      status={profile.user.status}
                      muted={false}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <ul className="space-y-2">
          {reports.map((report) => {
            const message = report.targetType === "message" ? messageById.get(report.targetId) : undefined;
            const user = report.targetType === "user" ? userById.get(report.targetId) : undefined;
            const reportedListing =
              report.targetType === "listing" ? reportListingById.get(report.targetId) : undefined;
            const reportedEvent =
              report.targetType === "event" ? reportEventById.get(report.targetId) : undefined;
            const author = message
              ? {
                  id: message.userId,
                  email: message.user.email,
                  name: message.user.profile?.displayName?.trim() || "Member",
                  status: message.user.status,
                  mutedUntil: message.user.mutedUntil,
                }
              : user
                ? {
                    id: user.id,
                    email: user.email,
                    name: user.profile?.displayName?.trim() || "Member",
                    status: user.status,
                    mutedUntil: user.mutedUntil,
                  }
                : null;
            const closed = report.state === "RESOLVED" || report.state === "DISMISSED";
            return (
              <li key={report.id} className="space-y-2 panel p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {REPORT_REASONS[report.reason as keyof typeof REPORT_REASONS] ?? report.reason}
                  </span>
                  <span className="pg-chip">{report.state}</span>
                  <span className="text-xs faint">
                    {report.targetType} report · {formatDate(report.createdAt)}
                    {report.reporter?.email ? ` · by ${report.reporter.email}` : ""}
                  </span>
                </div>
                {report.detail ? <p className="muted">“{report.detail}”</p> : null}
                {report.targetType === "message" ? (
                  message ? (
                    <div className="rounded-none border border-white/10 p-2 text-xs">
                      <p className="faint">
                        In {message.room.name} · by {author?.name} ({author?.email})
                        {message.deletedAt ? " · already removed" : ""}
                      </p>
                      <p className="whitespace-pre-wrap break-words">{message.body}</p>
                    </div>
                  ) : (
                    <p className="text-xs muted">The message was deleted before review.</p>
                  )
                ) : report.targetType === "listing" ? (
                  reportedListing ? (
                    <p className="text-xs muted">
                      Listing: {reportedListing.name} · {reportedListing.trustStatus}
                      {reportedListing.deletedAt ? " · removed" : ""}
                      {" · "}
                      <Link href={`/directory/${reportedListing.slug}`} className="underline">
                        Open listing
                      </Link>
                    </p>
                  ) : (
                    <p className="text-xs muted">The reported listing no longer exists.</p>
                  )
                ) : report.targetType === "event" ? (
                  reportedEvent ? (
                    <p className="text-xs muted">
                      Event: {reportedEvent.title} · {reportedEvent.status}
                      {" · "}
                      <Link href={`/events/${reportedEvent.slug}`} className="underline">
                        Open event
                      </Link>
                    </p>
                  ) : (
                    <p className="text-xs muted">The reported event no longer exists.</p>
                  )
                ) : user ? (
                  <p className="text-xs muted">
                    Profile: {user.profile?.displayName?.trim() || "Member"} ({author?.email})
                    {author?.status !== "active" ? ` · ${author?.status}` : ""}
                    {isMuted(author?.mutedUntil) ? ` · muted until ${muteLabel(author?.mutedUntil)}` : ""}
                  </p>
                ) : (
                  <p className="text-xs muted">The reported account no longer exists.</p>
                )}
                {!closed && author ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {report.targetType === "message" && message && !message.deletedAt ? (
                      <RemoveMessageForm slug={message.room.slug} messageId={message.id} />
                    ) : null}
                    <UserModerationForm
                      userId={author.id}
                      status={author.status}
                      muted={isMuted(author.mutedUntil)}
                    />
                  </div>
                ) : null}
                {!closed &&
                report.targetType === "listing" &&
                reportedListing &&
                !reportedListing.deletedAt &&
                reportedListing.trustStatus !== "SUSPENDED" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <ReportListingAction slug={reportedListing.slug} />
                  </div>
                ) : null}
                {!closed &&
                report.targetType === "event" &&
                reportedEvent &&
                reportedEvent.status === "published" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <ReportEventAction slug={reportedEvent.slug} />
                  </div>
                ) : null}
                {report.resolution ? <p className="text-xs muted">Note: {report.resolution}</p> : null}
                <ReportForm reportId={report.id} state={report.state} />
              </li>
            );
          })}
        </ul>
      )}

      {(view === "overview"
        ? false
        : view === "age-checks"
        ? pendingAgeChecks.length === 0
        : view === "reports"
          ? reports.length === 0
          : view === "rooms"
            ? rooms.length === 0
            : view === "groups"
              ? groups.length === 0
              : view === "sos"
                ? sosContacts.length === 0
                : view === "events"
              ? events.length === 0
              : view === "guides"
                ? guides.length === 0
                : view === "care"
                  ? careResources.length === 0
                  : total === 0) ? (
        <p className="panel p-6 muted">
          {view === "age-checks"
            ? "No checks are waiting for review."
            : view === "audit"
            ? query
              ? `No audit rows match "${query}".`
              : "No audit rows yet."
            : view === "reports"
              ? "The report queue is empty."
              : view === "connect"
                ? "No Pride Connect reports."
              : view === "rooms"
                ? "No rooms yet. Make the first one above."
                : view === "groups"
                  ? "No groups yet. Make the first one above."
                  : view === "sos"
                    ? "No emergency numbers yet."
                    : view === "events"
                  ? "No events yet. Make the first one above."
                  : view === "guides"
                    ? "No guides yet. Make the first one above."
                    : view === "care"
                      ? "No care entries yet. Make the first one above."
                      : query
                  ? `Nothing matches "${query}".`
                  : "Nothing here yet."}
        </p>
      ) : null}

      {(view === "listings" || view === "users" || view === "events" || view === "audit") && pageCount > 1 ? (
        <nav className="flex items-center justify-between text-sm">
          {currentPage > 1 ? (
            <Link href={href({ page: currentPage - 1 })} className="underline">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="muted">
            Page {currentPage} of {pageCount}
          </span>
          {currentPage < pageCount ? (
            <Link href={href({ page: currentPage + 1 })} className="underline">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <p className="text-xs muted">
        A verified label needs a passed check on the listing first. The API returns 409 if the check
        is missing. An admin cannot set or review their own age check. A passed identity check opens
        age-restricted rooms; clearing it locks the user out of them at once. Events are drafted and
        published here; the app does not sell tickets, and ticket links go to the organiser. Guides
        and care entries carry a named source where they rely on one; a care entry always shows its
        source and last-checked date, has no claim of vetting, and keeps the sample label.
        {" "}
        On the Pride Connect tab (shown only while CONNECT_ENABLED=1), every action needs a reason and
        writes an audit row; opening a dating photo writes a connect.media_view row; a report marked
        under 18 is urgent; and because the pilot takes no payment, an admin grant of Pride+ time is
        the only way into Pride Connect.
      </p>
          </div>
        </div>
      </section>
    </div>
  );
}