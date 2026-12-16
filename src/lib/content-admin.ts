/**
 * Guides and care resource checks. Shared by the admin routes and pages so
 * both use the same limits and labels.
 *
 * A care entry must always name its source and the date it was last checked.
 * The app never claims to vet or endorse a service.
 */

import { parseEventDate } from "./event-admin";

export const GUIDE_STATUSES = ["draft", "published"] as const;
export type GuideStatus = (typeof GUIDE_STATUSES)[number];

export const GUIDE_LIMITS = {
  slugMin: 3,
  slugMax: 60,
  titleMin: 2,
  titleMax: 100,
  summaryMin: 10,
  summaryMax: 300,
  bodyMin: 20,
  bodyMax: 20_000,
  sourceNameMax: 120,
  sourceUrlMax: 500,
  sortOrderMin: 0,
  sortOrderMax: 999,
} as const;

export const GUIDE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const GUIDE_STATUS_LABELS: Record<string, string> = {
  draft: "Draft (hidden)",
  published: "Published",
};

export type GuideFields = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  sourceName: string | null;
  sourceUrl: string | null;
  status: GuideStatus;
  sortOrder: number;
};

export type GuidePatch = Partial<Omit<GuideFields, "slug">>;

export const CARE_KINDS = [
  ["crisis_line", "Crisis line"],
  ["mental_health", "Mental health"],
  ["sexual_health", "Sexual health"],
  ["clinic", "Clinic or health service"],
  ["legal", "Legal help"],
  ["shelter", "Shelter or safe stay"],
  ["community", "Community support"],
  ["other", "Other"],
] as const;

export type CareKind = (typeof CARE_KINDS)[number][0];

export const CARE_KIND_LABELS: Record<string, string> = Object.fromEntries(CARE_KINDS);

export const CARE_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  descriptionMax: 400,
  phoneMax: 40,
  urlMax: 500,
  addressMax: 200,
  sourceNameMin: 2,
  sourceNameMax: 160,
  sourceUrlMax: 500,
  sortOrderMin: 0,
  sortOrderMax: 999,
} as const;

export type CareFields = {
  name: string;
  kind: CareKind;
  description: string | null;
  phone: string | null;
  url: string | null;
  address: string | null;
  sourceName: string;
  sourceUrl: string | null;
  lastVerifiedAt: Date;
  status: GuideStatus;
  sortOrder: number;
};

export type CarePatch = Partial<Omit<CareFields, "id">>;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(
  value: unknown,
  max: number,
  label: string,
): Parsed<string | null> {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, error: `${label} must be text.` };
  const clean = value.trim();
  if (clean.length === 0) return { ok: true, value: null };
  if (clean.length > max) {
    return { ok: false, error: `${label} must be ${max} characters or fewer.` };
  }
  return { ok: true, value: clean };
}

function parseUrlField(value: unknown, label: string): Parsed<string | null> {
  const opt = optionalText(value, 500, label);
  if (!opt.ok) return opt;
  if (opt.value === null) return { ok: true, value: null };
  let url: URL;
  try {
    url = new URL(opt.value);
  } catch {
    return { ok: false, error: `${label} must be a full web link that starts with https://.` };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, error: `${label} must start with https:// or http://.` };
  }
  return { ok: true, value: opt.value };
}

function intIn(value: unknown, min: number, max: number): number | null {
  const n = typeof value === "number" ? value : Number(text(value));
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

function parseStatus(value: unknown): Parsed<GuideStatus> {
  const raw = text(value).toLowerCase() || "draft";
  if (!GUIDE_STATUSES.includes(raw as GuideStatus)) {
    return { ok: false, error: "Status must be draft or published." };
  }
  return { ok: true, value: raw as GuideStatus };
}

function parseKind(value: unknown): Parsed<CareKind> {
  const raw = text(value).toLowerCase();
  if (!CARE_KINDS.some(([kind]) => kind === raw)) {
    return { ok: false, error: "Choose a care resource type." };
  }
  return { ok: true, value: raw as CareKind };
}

function parsePhone(value: unknown): Parsed<string | null> {
  const opt = optionalText(value, CARE_LIMITS.phoneMax, "Phone number");
  if (!opt.ok) return opt;
  if (opt.value === null) return { ok: true, value: null };
  if (!/^[0-9+()\- ./]+$/.test(opt.value)) {
    return { ok: false, error: "Use only numbers, spaces and + ( ) - in a phone number." };
  }
  if (opt.value.replace(/\D/g, "").length < 3) {
    return { ok: false, error: "Give a phone number with at least 3 digits." };
  }
  return { ok: true, value: opt.value };
}

/** Full input for a new guide. */
export function parseNewGuide(body: unknown): Parsed<GuideFields> {
  const b = (body ?? {}) as Record<string, unknown>;

  const slug = text(b.slug).toLowerCase();
  if (
    slug.length < GUIDE_LIMITS.slugMin ||
    slug.length > GUIDE_LIMITS.slugMax ||
    !GUIDE_SLUG_RE.test(slug)
  ) {
    return {
      ok: false,
      error: `Slug must be ${GUIDE_LIMITS.slugMin} to ${GUIDE_LIMITS.slugMax} characters: lowercase letters, numbers and hyphens only.`,
    };
  }

  const title = text(b.title);
  if (title.length < GUIDE_LIMITS.titleMin || title.length > GUIDE_LIMITS.titleMax) {
    return {
      ok: false,
      error: `Give a title of ${GUIDE_LIMITS.titleMin} to ${GUIDE_LIMITS.titleMax} characters.`,
    };
  }

  const summary = text(b.summary);
  if (summary.length < GUIDE_LIMITS.summaryMin || summary.length > GUIDE_LIMITS.summaryMax) {
    return {
      ok: false,
      error: `Give a summary of ${GUIDE_LIMITS.summaryMin} to ${GUIDE_LIMITS.summaryMax} characters.`,
    };
  }

  const bodyText = typeof b.body === "string" ? b.body.trim() : "";
  if (bodyText.length < GUIDE_LIMITS.bodyMin || bodyText.length > GUIDE_LIMITS.bodyMax) {
    return {
      ok: false,
      error: `Give the guide text of ${GUIDE_LIMITS.bodyMin} to ${GUIDE_LIMITS.bodyMax} characters.`,
    };
  }

  const sourceName = optionalText(b.sourceName, GUIDE_LIMITS.sourceNameMax, "Source name");
  if (!sourceName.ok) return sourceName;
  const sourceUrl = parseUrlField(b.sourceUrl, "Source link");
  if (!sourceUrl.ok) return sourceUrl;

  const status = parseStatus(b.status);
  if (!status.ok) return status;

  const sortOrder = intIn(b.sortOrder ?? 0, GUIDE_LIMITS.sortOrderMin, GUIDE_LIMITS.sortOrderMax);
  if (sortOrder === null) {
    return { ok: false, error: "Sort order must be a whole number from 0 to 999." };
  }

  return {
    ok: true,
    value: {
      slug,
      title,
      summary,
      body: bodyText,
      sourceName: sourceName.value,
      sourceUrl: sourceUrl.value,
      status: status.value,
      sortOrder,
    },
  };
}

/** Partial input for a guide edit. */
export function parseGuidePatch(body: unknown): Parsed<GuidePatch> {
  const b = (body ?? {}) as Record<string, unknown>;
  if ("slug" in b) {
    return {
      ok: false,
      error: "A slug cannot change after the guide is made. Make a new guide instead.",
    };
  }

  const next: GuidePatch = {};

  if ("title" in b) {
    const title = text(b.title);
    if (title.length < GUIDE_LIMITS.titleMin || title.length > GUIDE_LIMITS.titleMax) {
      return {
        ok: false,
        error: `Give a title of ${GUIDE_LIMITS.titleMin} to ${GUIDE_LIMITS.titleMax} characters.`,
      };
    }
    next.title = title;
  }

  if ("summary" in b) {
    const summary = text(b.summary);
    if (summary.length < GUIDE_LIMITS.summaryMin || summary.length > GUIDE_LIMITS.summaryMax) {
      return {
        ok: false,
        error: `Give a summary of ${GUIDE_LIMITS.summaryMin} to ${GUIDE_LIMITS.summaryMax} characters.`,
      };
    }
    next.summary = summary;
  }

  if ("body" in b) {
    const bodyText = typeof b.body === "string" ? b.body.trim() : "";
    if (bodyText.length < GUIDE_LIMITS.bodyMin || bodyText.length > GUIDE_LIMITS.bodyMax) {
      return {
        ok: false,
        error: `Give the guide text of ${GUIDE_LIMITS.bodyMin} to ${GUIDE_LIMITS.bodyMax} characters.`,
      };
    }
    next.body = bodyText;
  }

  if ("sourceName" in b) {
    const sourceName = optionalText(b.sourceName, GUIDE_LIMITS.sourceNameMax, "Source name");
    if (!sourceName.ok) return sourceName;
    next.sourceName = sourceName.value;
  }

  if ("sourceUrl" in b) {
    const sourceUrl = parseUrlField(b.sourceUrl, "Source link");
    if (!sourceUrl.ok) return sourceUrl;
    next.sourceUrl = sourceUrl.value;
  }

  if ("status" in b) {
    const status = parseStatus(b.status);
    if (!status.ok) return status;
    next.status = status.value;
  }

  if ("sortOrder" in b) {
    const sortOrder = intIn(b.sortOrder, GUIDE_LIMITS.sortOrderMin, GUIDE_LIMITS.sortOrderMax);
    if (sortOrder === null) {
      return { ok: false, error: "Sort order must be a whole number from 0 to 999." };
    }
    next.sortOrder = sortOrder;
  }

  if (Object.keys(next).length === 0) {
    return { ok: false, error: "Nothing to change." };
  }

  return { ok: true, value: next };
}

/** Full input for a new care resource. Source name and check date are required. */
export function parseNewCareResource(body: unknown): Parsed<CareFields> {
  const b = (body ?? {}) as Record<string, unknown>;

  const name = text(b.name);
  if (name.length < CARE_LIMITS.nameMin || name.length > CARE_LIMITS.nameMax) {
    return {
      ok: false,
      error: `Give a name of ${CARE_LIMITS.nameMin} to ${CARE_LIMITS.nameMax} characters.`,
    };
  }

  const kind = parseKind(b.kind);
  if (!kind.ok) return kind;

  const description = optionalText(b.description, CARE_LIMITS.descriptionMax, "Description");
  if (!description.ok) return description;

  const phone = parsePhone(b.phone);
  if (!phone.ok) return phone;

  const url = parseUrlField(b.url, "Web link");
  if (!url.ok) return url;

  const address = optionalText(b.address, CARE_LIMITS.addressMax, "Address");
  if (!address.ok) return address;

  const sourceName = text(b.sourceName);
  if (
    sourceName.length < CARE_LIMITS.sourceNameMin ||
    sourceName.length > CARE_LIMITS.sourceNameMax
  ) {
    return {
      ok: false,
      error: `Name the source of the information (${CARE_LIMITS.sourceNameMin} to ${CARE_LIMITS.sourceNameMax} characters).`,
    };
  }

  const sourceUrl = parseUrlField(b.sourceUrl, "Source link");
  if (!sourceUrl.ok) return sourceUrl;

  const lastVerifiedAt = parseEventDate(b.lastVerifiedAt);
  if (!lastVerifiedAt) {
    return {
      ok: false,
      error: "Give the date the details were last checked, for example 2027-01-15.",
    };
  }

  const status = parseStatus(b.status);
  if (!status.ok) return status;

  const sortOrder = intIn(b.sortOrder ?? 0, CARE_LIMITS.sortOrderMin, CARE_LIMITS.sortOrderMax);
  if (sortOrder === null) {
    return { ok: false, error: "Sort order must be a whole number from 0 to 999." };
  }

  if (!phone.value && !url.value && !address.value) {
    return {
      ok: false,
      error: "Give at least one way to reach the service: a phone number, a web link or an address.",
    };
  }

  return {
    ok: true,
    value: {
      name,
      kind: kind.value,
      description: description.value,
      phone: phone.value,
      url: url.value,
      address: address.value,
      sourceName,
      sourceUrl: sourceUrl.value,
      lastVerifiedAt,
      status: status.value,
      sortOrder,
    },
  };
}

/** Partial input for a care resource edit. */
export function parseCarePatch(body: unknown): Parsed<CarePatch> {
  const b = (body ?? {}) as Record<string, unknown>;
  const next: CarePatch = {};

  if ("name" in b) {
    const name = text(b.name);
    if (name.length < CARE_LIMITS.nameMin || name.length > CARE_LIMITS.nameMax) {
      return {
        ok: false,
        error: `Give a name of ${CARE_LIMITS.nameMin} to ${CARE_LIMITS.nameMax} characters.`,
      };
    }
    next.name = name;
  }

  if ("kind" in b) {
    const kind = parseKind(b.kind);
    if (!kind.ok) return kind;
    next.kind = kind.value;
  }

  if ("description" in b) {
    const description = optionalText(b.description, CARE_LIMITS.descriptionMax, "Description");
    if (!description.ok) return description;
    next.description = description.value;
  }

  if ("phone" in b) {
    const phone = parsePhone(b.phone);
    if (!phone.ok) return phone;
    next.phone = phone.value;
  }

  if ("url" in b) {
    const url = parseUrlField(b.url, "Web link");
    if (!url.ok) return url;
    next.url = url.value;
  }

  if ("address" in b) {
    const address = optionalText(b.address, CARE_LIMITS.addressMax, "Address");
    if (!address.ok) return address;
    next.address = address.value;
  }

  if ("sourceName" in b) {
    const sourceName = text(b.sourceName);
    if (
      sourceName.length < CARE_LIMITS.sourceNameMin ||
      sourceName.length > CARE_LIMITS.sourceNameMax
    ) {
      return {
        ok: false,
        error: `Name the source of the information (${CARE_LIMITS.sourceNameMin} to ${CARE_LIMITS.sourceNameMax} characters).`,
      };
    }
    next.sourceName = sourceName;
  }

  if ("sourceUrl" in b) {
    const sourceUrl = parseUrlField(b.sourceUrl, "Source link");
    if (!sourceUrl.ok) return sourceUrl;
    next.sourceUrl = sourceUrl.value;
  }

  if ("lastVerifiedAt" in b) {
    const lastVerifiedAt = parseEventDate(b.lastVerifiedAt);
    if (!lastVerifiedAt) {
      return {
        ok: false,
        error: "Give the date the details were last checked, for example 2027-01-15.",
      };
    }
    next.lastVerifiedAt = lastVerifiedAt;
  }

  if ("status" in b) {
    const status = parseStatus(b.status);
    if (!status.ok) return status;
    next.status = status.value;
  }

  if ("sortOrder" in b) {
    const sortOrder = intIn(b.sortOrder, CARE_LIMITS.sortOrderMin, CARE_LIMITS.sortOrderMax);
    if (sortOrder === null) {
      return { ok: false, error: "Sort order must be a whole number from 0 to 999." };
    }
    next.sortOrder = sortOrder;
  }

  if (Object.keys(next).length === 0) {
    return { ok: false, error: "Nothing to change." };
  }

  return { ok: true, value: next };
}

/**
 * Check a care edit on the merged values: at least one contact method must
 * remain. Returns an error text, or null when the entry is fine.
 */
export function checkCareContact(input: {
  phone: string | null;
  url: string | null;
  address: string | null;
}): string | null {
  if (!input.phone && !input.url && !input.address) {
    return "Give at least one way to reach the service: a phone number, a web link or an address.";
  }
  return null;
}

/** JSON-safe snapshot for the audit log. */
export function guideAuditSnapshot(fields: {
  slug: string;
  title: string;
  summary: string;
  body: string;
  sourceName: string | null;
  sourceUrl: string | null;
  status: string;
  sortOrder: number;
}) {
  return {
    slug: fields.slug,
    title: fields.title,
    summary: fields.summary,
    body: fields.body,
    sourceName: fields.sourceName,
    sourceUrl: fields.sourceUrl,
    status: fields.status,
    sortOrder: fields.sortOrder,
  };
}

export function careAuditSnapshot(fields: {
  name: string;
  kind: string;
  description: string | null;
  phone: string | null;
  url: string | null;
  address: string | null;
  sourceName: string;
  sourceUrl: string | null;
  lastVerifiedAt: Date;
  status: string;
  sortOrder: number;
}) {
  return {
    name: fields.name,
    kind: fields.kind,
    description: fields.description,
    phone: fields.phone,
    url: fields.url,
    address: fields.address,
    sourceName: fields.sourceName,
    sourceUrl: fields.sourceUrl,
    lastVerifiedAt: fields.lastVerifiedAt.toISOString(),
    status: fields.status,
    sortOrder: fields.sortOrder,
  };
}
