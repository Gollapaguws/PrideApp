/**
 * Group admin input checks. Shared by the create and edit routes so both apply
 * the same limits.
 */

export const GROUP_STATES = ["open", "readonly", "closed"] as const;
export type GroupState = (typeof GROUP_STATES)[number];

export const GROUP_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const GROUP_LIMITS = {
  slugMin: 3,
  slugMax: 40,
  nameMin: 2,
  nameMax: 80,
  descriptionMax: 300,
  countryMin: 2,
  countryMax: 2,
} as const;

export type GroupFields = {
  countryCode: string;
  slug: string;
  name: string;
  description: string | null;
  moderationState: GroupState;
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > max) return undefined;
  return trimmed || null;
}

/** Full input for a new group. */
export function parseNewGroup(body: unknown): Parsed<GroupFields> {
  const b = (body ?? {}) as Record<string, unknown>;

  const countryCode = text(b.countryCode).toUpperCase();
  if (
    countryCode.length < GROUP_LIMITS.countryMin ||
    countryCode.length > GROUP_LIMITS.countryMax ||
    !/^[A-Z]{2}$/.test(countryCode)
  ) {
    return { ok: false, error: "Use a two-letter country code, for example ZA." };
  }

  const slug = text(b.slug).toLowerCase();
  if (
    slug.length < GROUP_LIMITS.slugMin ||
    slug.length > GROUP_LIMITS.slugMax ||
    !GROUP_SLUG_RE.test(slug)
  ) {
    return {
      ok: false,
      error: `Use a slug of ${GROUP_LIMITS.slugMin} to ${GROUP_LIMITS.slugMax} lower-case letters, numbers and single hyphens.`,
    };
  }

  const name = text(b.name);
  if (name.length < GROUP_LIMITS.nameMin || name.length > GROUP_LIMITS.nameMax) {
    return { ok: false, error: `Give a name of ${GROUP_LIMITS.nameMin} to ${GROUP_LIMITS.nameMax} characters.` };
  }

  const description = optionalText(b.description, GROUP_LIMITS.descriptionMax);
  if (description === undefined) {
    return { ok: false, error: `Keep the description to ${GROUP_LIMITS.descriptionMax} characters or fewer.` };
  }

  const stateRaw = (text(b.moderationState) || "open").toLowerCase();
  if (!GROUP_STATES.includes(stateRaw as GroupState)) {
    return { ok: false, error: "Unknown group state." };
  }

  return {
    ok: true,
    value: {
      countryCode,
      slug,
      name,
      description,
      moderationState: stateRaw as GroupState,
    },
  };
}

export type GroupPatch = Partial<Omit<GroupFields, "slug" | "countryCode">>;

/** Partial input for an edit. Only the fields present in the body are checked. */
export function parseGroupPatch(body: unknown): Parsed<GroupPatch> {
  const b = (body ?? {}) as Record<string, unknown>;
  if ("slug" in b) {
    return { ok: false, error: "A slug cannot change after the group is made. Make a new group instead." };
  }
  if ("countryCode" in b) {
    return { ok: false, error: "The country cannot change after the group is made. Make a new group instead." };
  }

  const next: GroupPatch = {};

  if ("name" in b) {
    const name = text(b.name);
    if (name.length < GROUP_LIMITS.nameMin || name.length > GROUP_LIMITS.nameMax) {
      return { ok: false, error: `Give a name of ${GROUP_LIMITS.nameMin} to ${GROUP_LIMITS.nameMax} characters.` };
    }
    next.name = name;
  }

  if ("description" in b) {
    const description = optionalText(b.description, GROUP_LIMITS.descriptionMax);
    if (description === undefined) {
      return { ok: false, error: `Keep the description to ${GROUP_LIMITS.descriptionMax} characters or fewer.` };
    }
    next.description = description;
  }

  if ("moderationState" in b) {
    const state = text(b.moderationState).toLowerCase();
    if (!GROUP_STATES.includes(state as GroupState)) {
      return { ok: false, error: "Unknown group state." };
    }
    next.moderationState = state as GroupState;
  }

  if (Object.keys(next).length === 0) {
    return { ok: false, error: "Nothing to change." };
  }

  return { ok: true, value: next };
}
