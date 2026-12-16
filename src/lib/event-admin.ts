/**
 * Event admin input checks. Shared by the create, edit and import routes so
 * all three apply the same limits and the same rules.
 */

export const EVENT_CATEGORIES = [
  ["party", "Party"],
  ["march", "March"],
  ["cultural", "Cultural"],
  ["workshop", "Workshop"],
  ["sport", "Sport"],
  ["community", "Community"],
  ["wellness", "Wellness"],
] as const;

export const EVENT_TAGS = [
  ["free", "Free"],
  ["accessible", "Accessible"],
  ["sober", "Sober"],
  ["trans_led", "Trans-led"],
  ["women_only", "Women only"],
  ["family", "Family"],
  ["18_plus", "18+"],
] as const;

export const EVENT_STATUSES = ["draft", "published"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

// The pilot does not sell tickets, so INTERNAL is not offered here.
export const EVENT_TICKET_MODES = ["FREE", "EXTERNAL"] as const;
export type EventTicketModeValue = (typeof EVENT_TICKET_MODES)[number];

// The public pages render every time in South African time. SAST is UTC+2 all
// year, so a local time without a zone can be read safely.
export const EVENT_TIMEZONE = "Africa/Johannesburg";

export const EVENT_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const EVENT_LIMITS = {
  slugMin: 3,
  slugMax: 80,
  titleMin: 2,
  titleMax: 140,
  summaryMax: 300,
  descriptionMax: 5000,
  organiserNameMax: 120,
  urlMax: 500,
  venueMax: 160,
  venueAreaMax: 80,
  accessibilityMax: 500,
  priceNoteMax: 120,
  tagsMax: 7,
  importRowsMax: 500,
  importBytesMax: 200_000,
} as const;

export const EVENT_IMPORT_COLUMNS = [
  "slug",
  "title",
  "startsAt",
  "endsAt",
  "summary",
  "description",
  "organiserName",
  "organiserUrl",
  "ticketUrl",
  "venue",
  "venueArea",
  "category",
  "tags",
  "accessibilityNotes",
  "priceNote",
  "ticketMode",
  "status",
] as const;

export type EventFields = {
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  organiserName: string | null;
  organiserUrl: string | null;
  ticketUrl: string | null;
  startsAt: Date;
  endsAt: Date | null;
  timezone: string;
  venue: string | null;
  venueArea: string | null;
  category: string | null;
  tags: string[];
  accessibilityNotes: string | null;
  priceNote: string | null;
  ticketMode: EventTicketModeValue;
  status: EventStatus;
};

export type EventPatch = Partial<Omit<EventFields, "slug" | "timezone">>;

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
  if (typeof value !== "string") {
    return { ok: false, error: `${label} must be text.` };
  }
  const clean = value.trim();
  if (clean.length === 0) return { ok: true, value: null };
  if (clean.length > max) {
    return { ok: false, error: `${label} must be ${max} characters or fewer.` };
  }
  return { ok: true, value: clean };
}

function parseUrlField(value: unknown, label: string): Parsed<string | null> {
  const opt = optionalText(value, EVENT_LIMITS.urlMax, label);
  if (!opt.ok) return opt;
  if (opt.value === null) return { ok: true, value: null };
  let url: URL;
  try {
    url = new URL(opt.value);
  } catch {
    return {
      ok: false,
      error: `${label} must be a full web link that starts with https://.`,
    };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return {
      ok: false,
      error: `${label} must be a full web link that starts with https://.`,
    };
  }
  return { ok: true, value: opt.value };
}

const LOCAL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const ZONED_DATE_RE =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})$/;

/**
 * Read a date from a form or a file. A full ISO date with a zone works, and a
 * plain date like "2027-02-05 14:00" is read as South African time.
 */
export function parseEventDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s) return null;

  const local = LOCAL_DATE_RE.exec(s);
  if (local) {
    const year = Number(local[1]);
    const month = Number(local[2]);
    const day = Number(local[3]);
    const hour = local[4] === undefined ? 0 : Number(local[4]);
    const minute = local[5] === undefined ? 0 : Number(local[5]);
    const second = local[6] === undefined ? 0 : Number(local[6]);
    if (year < 2020 || year > 2035) return null;
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > 31) return null;
    if (hour > 23 || minute > 59 || second > 59) return null;
    const utc = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (
      utc.getUTCFullYear() !== year ||
      utc.getUTCMonth() !== month - 1 ||
      utc.getUTCDate() !== day
    ) {
      return null;
    }
    return new Date(utc.getTime() - 2 * 60 * 60 * 1000);
  }

  if (ZONED_DATE_RE.test(s)) {
    const date = new Date(s.replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return null;
    const year = date.getUTCFullYear();
    if (year < 2020 || year > 2035) return null;
    return date;
  }

  return null;
}

export function parseEventTags(value: unknown): Parsed<string[]> {
  let list: unknown[];
  if (value === undefined || value === null || value === "") {
    list = [];
  } else if (Array.isArray(value)) {
    list = value;
  } else if (typeof value === "string") {
    list = value
      .split(/[;|,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  } else {
    return { ok: false, error: "Tags must be a list." };
  }

  const allowed = new Set<string>(EVENT_TAGS.map(([tag]) => tag));
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") {
      return { ok: false, error: "Tags must be text." };
    }
    const tag = item.trim().toLowerCase();
    if (!allowed.has(tag)) {
      return {
        ok: false,
        error: `Unknown tag "${item}". Allowed tags: ${[...allowed].join(", ")}.`,
      };
    }
    if (!out.includes(tag)) out.push(tag);
  }

  if (out.length > EVENT_LIMITS.tagsMax) {
    return { ok: false, error: `Use ${EVENT_LIMITS.tagsMax} tags or fewer.` };
  }
  return { ok: true, value: out };
}

/** Rules that need two or more fields together. */
export function checkEventFields(input: {
  startsAt: Date;
  endsAt: Date | null;
  ticketMode: string;
  ticketUrl: string | null;
}): string | null {
  if (input.endsAt && input.endsAt.getTime() <= input.startsAt.getTime()) {
    return "The end time must be after the start time.";
  }
  if (input.ticketMode === "EXTERNAL" && !input.ticketUrl) {
    return "Add a ticket link when tickets are sold at the organiser.";
  }
  return null;
}

function parseStatus(value: unknown): Parsed<EventStatus> {
  const raw = text(value).toLowerCase() || "draft";
  if (!EVENT_STATUSES.includes(raw as EventStatus)) {
    return { ok: false, error: "Status must be draft or published." };
  }
  return { ok: true, value: raw as EventStatus };
}

function parseTicketMode(value: unknown): Parsed<EventTicketModeValue> {
  const raw = text(value).toUpperCase() || "FREE";
  if (!EVENT_TICKET_MODES.includes(raw as EventTicketModeValue)) {
    return {
      ok: false,
      error: "Ticket mode must be FREE or EXTERNAL. The app does not sell tickets.",
    };
  }
  return { ok: true, value: raw as EventTicketModeValue };
}

function parseCategory(value: unknown): Parsed<string | null> {
  const raw = text(value).toLowerCase();
  if (!raw) return { ok: true, value: null };
  if (!EVENT_CATEGORIES.some(([category]) => category === raw)) {
    return {
      ok: false,
      error: `Unknown category. Allowed: ${EVENT_CATEGORIES.map(([category]) => category).join(", ")}.`,
    };
  }
  return { ok: true, value: raw };
}

/** Full input for a new event. Used by the create route and by bulk import. */
export function parseNewEvent(body: unknown): Parsed<EventFields> {
  const b = (body ?? {}) as Record<string, unknown>;

  const slug = text(b.slug).toLowerCase();
  if (
    slug.length < EVENT_LIMITS.slugMin ||
    slug.length > EVENT_LIMITS.slugMax ||
    !EVENT_SLUG_RE.test(slug)
  ) {
    return {
      ok: false,
      error: `Slug must be ${EVENT_LIMITS.slugMin} to ${EVENT_LIMITS.slugMax} characters: lowercase letters, numbers and hyphens only.`,
    };
  }

  const title = text(b.title);
  if (title.length < EVENT_LIMITS.titleMin || title.length > EVENT_LIMITS.titleMax) {
    return {
      ok: false,
      error: `Give a title of ${EVENT_LIMITS.titleMin} to ${EVENT_LIMITS.titleMax} characters.`,
    };
  }

  const summary = optionalText(b.summary, EVENT_LIMITS.summaryMax, "Summary");
  if (!summary.ok) return summary;

  const description = optionalText(
    b.description,
    EVENT_LIMITS.descriptionMax,
    "Description",
  );
  if (!description.ok) return description;

  const organiserName = optionalText(
    b.organiserName,
    EVENT_LIMITS.organiserNameMax,
    "Organiser name",
  );
  if (!organiserName.ok) return organiserName;

  const organiserUrl = parseUrlField(b.organiserUrl, "Organiser link");
  if (!organiserUrl.ok) return organiserUrl;

  const ticketUrl = parseUrlField(b.ticketUrl, "Ticket link");
  if (!ticketUrl.ok) return ticketUrl;

  const startsAt = parseEventDate(b.startsAt);
  if (!startsAt) {
    return {
      ok: false,
      error:
        "Give a start date and time, for example 2027-02-05 14:00 (South African time).",
    };
  }

  let endsAt: Date | null = null;
  if (b.endsAt !== undefined && b.endsAt !== null && text(b.endsAt) !== "") {
    endsAt = parseEventDate(b.endsAt);
    if (!endsAt) {
      return {
        ok: false,
        error:
          "Give an end date and time, for example 2027-02-05 16:00 (South African time).",
      };
    }
  }

  const venue = optionalText(b.venue, EVENT_LIMITS.venueMax, "Venue");
  if (!venue.ok) return venue;

  const venueArea = optionalText(b.venueArea, EVENT_LIMITS.venueAreaMax, "Area");
  if (!venueArea.ok) return venueArea;

  const category = parseCategory(b.category);
  if (!category.ok) return category;

  const tags = parseEventTags(b.tags);
  if (!tags.ok) return tags;

  const accessibilityNotes = optionalText(
    b.accessibilityNotes,
    EVENT_LIMITS.accessibilityMax,
    "Accessibility notes",
  );
  if (!accessibilityNotes.ok) return accessibilityNotes;

  const priceNote = optionalText(b.priceNote, EVENT_LIMITS.priceNoteMax, "Price note");
  if (!priceNote.ok) return priceNote;

  const ticketMode = parseTicketMode(b.ticketMode);
  if (!ticketMode.ok) return ticketMode;

  const status = parseStatus(b.status);
  if (!status.ok) return status;

  const value: EventFields = {
    slug,
    title,
    summary: summary.value,
    description: description.value,
    organiserName: organiserName.value,
    organiserUrl: organiserUrl.value,
    ticketUrl: ticketUrl.value,
    startsAt,
    endsAt,
    timezone: EVENT_TIMEZONE,
    venue: venue.value,
    venueArea: venueArea.value,
    category: category.value,
    tags: tags.value,
    accessibilityNotes: accessibilityNotes.value,
    priceNote: priceNote.value,
    ticketMode: ticketMode.value,
    status: status.value,
  };

  const cross = checkEventFields(value);
  if (cross) return { ok: false, error: cross };

  return { ok: true, value };
}

/** Partial input for an edit. Only the fields present in the body are checked. */
export function parseEventPatch(body: unknown): Parsed<EventPatch> {
  const b = (body ?? {}) as Record<string, unknown>;
  if ("slug" in b) {
    return {
      ok: false,
      error: "A slug cannot change after the event is made. Make a new event instead.",
    };
  }

  const next: EventPatch = {};

  if ("title" in b) {
    const title = text(b.title);
    if (title.length < EVENT_LIMITS.titleMin || title.length > EVENT_LIMITS.titleMax) {
      return {
        ok: false,
        error: `Give a title of ${EVENT_LIMITS.titleMin} to ${EVENT_LIMITS.titleMax} characters.`,
      };
    }
    next.title = title;
  }

  if ("summary" in b) {
    const summary = optionalText(b.summary, EVENT_LIMITS.summaryMax, "Summary");
    if (!summary.ok) return summary;
    next.summary = summary.value;
  }

  if ("description" in b) {
    const description = optionalText(
      b.description,
      EVENT_LIMITS.descriptionMax,
      "Description",
    );
    if (!description.ok) return description;
    next.description = description.value;
  }

  if ("organiserName" in b) {
    const organiserName = optionalText(
      b.organiserName,
      EVENT_LIMITS.organiserNameMax,
      "Organiser name",
    );
    if (!organiserName.ok) return organiserName;
    next.organiserName = organiserName.value;
  }

  if ("organiserUrl" in b) {
    const organiserUrl = parseUrlField(b.organiserUrl, "Organiser link");
    if (!organiserUrl.ok) return organiserUrl;
    next.organiserUrl = organiserUrl.value;
  }

  if ("ticketUrl" in b) {
    const ticketUrl = parseUrlField(b.ticketUrl, "Ticket link");
    if (!ticketUrl.ok) return ticketUrl;
    next.ticketUrl = ticketUrl.value;
  }

  if ("startsAt" in b) {
    const startsAt = parseEventDate(b.startsAt);
    if (!startsAt) {
      return {
        ok: false,
        error:
          "Give a start date and time, for example 2027-02-05 14:00 (South African time).",
      };
    }
    next.startsAt = startsAt;
  }

  if ("endsAt" in b) {
    if (b.endsAt === null || b.endsAt === undefined || text(b.endsAt) === "") {
      next.endsAt = null;
    } else {
      const endsAt = parseEventDate(b.endsAt);
      if (!endsAt) {
        return {
          ok: false,
          error:
            "Give an end date and time, for example 2027-02-05 16:00 (South African time).",
        };
      }
      next.endsAt = endsAt;
    }
  }

  if ("venue" in b) {
    const venue = optionalText(b.venue, EVENT_LIMITS.venueMax, "Venue");
    if (!venue.ok) return venue;
    next.venue = venue.value;
  }

  if ("venueArea" in b) {
    const venueArea = optionalText(b.venueArea, EVENT_LIMITS.venueAreaMax, "Area");
    if (!venueArea.ok) return venueArea;
    next.venueArea = venueArea.value;
  }

  if ("category" in b) {
    const category = parseCategory(b.category);
    if (!category.ok) return category;
    next.category = category.value;
  }

  if ("tags" in b) {
    const tags = parseEventTags(b.tags);
    if (!tags.ok) return tags;
    next.tags = tags.value;
  }

  if ("accessibilityNotes" in b) {
    const accessibilityNotes = optionalText(
      b.accessibilityNotes,
      EVENT_LIMITS.accessibilityMax,
      "Accessibility notes",
    );
    if (!accessibilityNotes.ok) return accessibilityNotes;
    next.accessibilityNotes = accessibilityNotes.value;
  }

  if ("priceNote" in b) {
    const priceNote = optionalText(b.priceNote, EVENT_LIMITS.priceNoteMax, "Price note");
    if (!priceNote.ok) return priceNote;
    next.priceNote = priceNote.value;
  }

  if ("ticketMode" in b) {
    const ticketMode = parseTicketMode(b.ticketMode);
    if (!ticketMode.ok) return ticketMode;
    next.ticketMode = ticketMode.value;
  }

  if ("status" in b) {
    const status = parseStatus(b.status);
    if (!status.ok) return status;
    next.status = status.value;
  }

  if (Object.keys(next).length === 0) {
    return { ok: false, error: "Nothing to change." };
  }

  return { ok: true, value: next };
}

/** JSON-safe snapshot for the audit log. Dates become ISO text. */
export function eventAuditSnapshot(fields: {
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  organiserName: string | null;
  organiserUrl: string | null;
  ticketUrl: string | null;
  startsAt: Date;
  endsAt: Date | null;
  timezone: string;
  venue: string | null;
  venueArea: string | null;
  category: string | null;
  tags: string[];
  accessibilityNotes: string | null;
  priceNote: string | null;
  ticketMode: string;
  status: string;
}) {
  return {
    slug: fields.slug,
    title: fields.title,
    summary: fields.summary,
    description: fields.description,
    organiserName: fields.organiserName,
    organiserUrl: fields.organiserUrl,
    ticketUrl: fields.ticketUrl,
    startsAt: fields.startsAt.toISOString(),
    endsAt: fields.endsAt ? fields.endsAt.toISOString() : null,
    timezone: fields.timezone,
    venue: fields.venue,
    venueArea: fields.venueArea,
    category: fields.category,
    tags: fields.tags,
    accessibilityNotes: fields.accessibilityNotes,
    priceNote: fields.priceNote,
    ticketMode: fields.ticketMode,
    status: fields.status,
  };
}
