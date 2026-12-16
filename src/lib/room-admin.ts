/**
 * Room admin input checks. Shared by the create and edit routes so both apply
 * the same limits.
 */

export const ROOM_STATUSES = ["OPEN", "READ_ONLY", "CLOSED"] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

export const ROOM_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const ROOM_LIMITS = {
  slugMin: 3,
  slugMax: 40,
  nameMin: 2,
  nameMax: 80,
  descriptionMax: 300,
  topicMax: 40,
  maxMembersMin: 2,
  maxMembersMax: 5000,
  slowModeMax: 3600,
  sortOrderMin: 0,
  sortOrderMax: 999,
} as const;

export type RoomFields = {
  slug: string;
  name: string;
  description: string | null;
  topic: string | null;
  status: RoomStatus;
  maxMembers: number;
  slowModeSeconds: number;
  sortOrder: number;
  ageRestricted: boolean;
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function intIn(value: unknown, min: number, max: number): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > max) return undefined;
  return trimmed || null;
}

/** Full input for a new room. */
export function parseNewRoom(body: unknown): Parsed<RoomFields> {
  const b = (body ?? {}) as Record<string, unknown>;

  const slug = text(b.slug).toLowerCase();
  if (
    slug.length < ROOM_LIMITS.slugMin ||
    slug.length > ROOM_LIMITS.slugMax ||
    !ROOM_SLUG_RE.test(slug)
  ) {
    return {
      ok: false,
      error: `Use a slug of ${ROOM_LIMITS.slugMin} to ${ROOM_LIMITS.slugMax} lower-case letters, numbers and single hyphens.`,
    };
  }

  const name = text(b.name);
  if (name.length < ROOM_LIMITS.nameMin || name.length > ROOM_LIMITS.nameMax) {
    return { ok: false, error: `Give a name of ${ROOM_LIMITS.nameMin} to ${ROOM_LIMITS.nameMax} characters.` };
  }

  const description = optionalText(b.description, ROOM_LIMITS.descriptionMax);
  if (description === undefined) {
    return { ok: false, error: `Keep the description to ${ROOM_LIMITS.descriptionMax} characters or fewer.` };
  }

  const topic = optionalText(b.topic, ROOM_LIMITS.topicMax);
  if (topic === undefined) {
    return { ok: false, error: `Keep the topic to ${ROOM_LIMITS.topicMax} characters or fewer.` };
  }

  const statusRaw = text(b.status) || "OPEN";
  if (!ROOM_STATUSES.includes(statusRaw as RoomStatus)) {
    return { ok: false, error: "Unknown room status." };
  }

  const maxMembers = intIn(b.maxMembers ?? 200, ROOM_LIMITS.maxMembersMin, ROOM_LIMITS.maxMembersMax);
  if (maxMembers === null) {
    return {
      ok: false,
      error: `Member cap must be a whole number from ${ROOM_LIMITS.maxMembersMin} to ${ROOM_LIMITS.maxMembersMax}.`,
    };
  }

  const slowModeSeconds = intIn(b.slowModeSeconds ?? 15, 0, ROOM_LIMITS.slowModeMax);
  if (slowModeSeconds === null) {
    return { ok: false, error: `Slow mode must be a whole number of seconds from 0 to ${ROOM_LIMITS.slowModeMax}.` };
  }

  const sortOrder = intIn(b.sortOrder ?? 0, ROOM_LIMITS.sortOrderMin, ROOM_LIMITS.sortOrderMax);
  if (sortOrder === null) {
    return { ok: false, error: `Sort order must be a whole number from ${ROOM_LIMITS.sortOrderMin} to ${ROOM_LIMITS.sortOrderMax}.` };
  }

  if (b.ageRestricted !== undefined && typeof b.ageRestricted !== "boolean") {
    return { ok: false, error: "Send ageRestricted: true or false." };
  }
  const ageRestricted = b.ageRestricted === true;

  return {
    ok: true,
    value: {
      slug,
      name,
      description,
      topic,
      status: statusRaw as RoomStatus,
      maxMembers,
      slowModeSeconds,
      sortOrder,
      ageRestricted,
    },
  };
}

export type RoomPatch = Partial<Omit<RoomFields, "slug">>;

/** Partial input for an edit. Only the fields present in the body are checked. */
export function parseRoomPatch(body: unknown): Parsed<RoomPatch> {
  const b = (body ?? {}) as Record<string, unknown>;
  if ("slug" in b) {
    return { ok: false, error: "A slug cannot change after the room is made. Make a new room instead." };
  }

  const next: RoomPatch = {};

  if ("name" in b) {
    const name = text(b.name);
    if (name.length < ROOM_LIMITS.nameMin || name.length > ROOM_LIMITS.nameMax) {
      return { ok: false, error: `Give a name of ${ROOM_LIMITS.nameMin} to ${ROOM_LIMITS.nameMax} characters.` };
    }
    next.name = name;
  }

  if ("description" in b) {
    const description = optionalText(b.description, ROOM_LIMITS.descriptionMax);
    if (description === undefined) {
      return { ok: false, error: `Keep the description to ${ROOM_LIMITS.descriptionMax} characters or fewer.` };
    }
    next.description = description;
  }

  if ("topic" in b) {
    const topic = optionalText(b.topic, ROOM_LIMITS.topicMax);
    if (topic === undefined) {
      return { ok: false, error: `Keep the topic to ${ROOM_LIMITS.topicMax} characters or fewer.` };
    }
    next.topic = topic;
  }

  if ("status" in b) {
    const status = text(b.status);
    if (!ROOM_STATUSES.includes(status as RoomStatus)) {
      return { ok: false, error: "Unknown room status." };
    }
    next.status = status as RoomStatus;
  }

  if ("maxMembers" in b) {
    const maxMembers = intIn(b.maxMembers, ROOM_LIMITS.maxMembersMin, ROOM_LIMITS.maxMembersMax);
    if (maxMembers === null) {
      return {
        ok: false,
        error: `Member cap must be a whole number from ${ROOM_LIMITS.maxMembersMin} to ${ROOM_LIMITS.maxMembersMax}.`,
      };
    }
    next.maxMembers = maxMembers;
  }

  if ("slowModeSeconds" in b) {
    const slowModeSeconds = intIn(b.slowModeSeconds, 0, ROOM_LIMITS.slowModeMax);
    if (slowModeSeconds === null) {
      return { ok: false, error: `Slow mode must be a whole number of seconds from 0 to ${ROOM_LIMITS.slowModeMax}.` };
    }
    next.slowModeSeconds = slowModeSeconds;
  }

  if ("sortOrder" in b) {
    const sortOrder = intIn(b.sortOrder, ROOM_LIMITS.sortOrderMin, ROOM_LIMITS.sortOrderMax);
    if (sortOrder === null) {
      return { ok: false, error: `Sort order must be a whole number from ${ROOM_LIMITS.sortOrderMin} to ${ROOM_LIMITS.sortOrderMax}.` };
    }
    next.sortOrder = sortOrder;
  }

  if ("ageRestricted" in b) {
    if (typeof b.ageRestricted !== "boolean") {
      return { ok: false, error: "Send ageRestricted: true or false." };
    }
    next.ageRestricted = b.ageRestricted;
  }

  if (Object.keys(next).length === 0) {
    return { ok: false, error: "Nothing to change." };
  }

  return { ok: true, value: next };
}
