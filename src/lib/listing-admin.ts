/**
 * Listing admin input checks. Used by the edit route for submitted listings.
 * The slug stays fixed after create, like rooms, groups and events.
 */

export const LISTING_ADMIN_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  descriptionMax: 600,
  addressMax: 200,
  phoneMax: 40,
  websiteMax: 300,
} as const;

export type ListingPatch = {
  name?: string;
  categorySlug?: string;
  description?: string | null;
  address?: string | null;
  phone?: string | null;
  website?: string | null;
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

function urlIn(value: unknown, max: number): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** Partial input for a listing edit. Only fields present in the body are checked. */
export function parseListingPatch(body: unknown): Parsed<ListingPatch> {
  const b = (body ?? {}) as Record<string, unknown>;
  if ("slug" in b) {
    return { ok: false, error: "A slug cannot change after the listing is made." };
  }

  const next: ListingPatch = {};

  if ("name" in b) {
    const name = text(b.name);
    if (name.length < LISTING_ADMIN_LIMITS.nameMin || name.length > LISTING_ADMIN_LIMITS.nameMax) {
      return {
        ok: false,
        error: `Give a name of ${LISTING_ADMIN_LIMITS.nameMin} to ${LISTING_ADMIN_LIMITS.nameMax} characters.`,
      };
    }
    next.name = name;
  }

  if ("categorySlug" in b) {
    const categorySlug = text(b.categorySlug).toLowerCase();
    if (!categorySlug) return { ok: false, error: "Pick a category." };
    next.categorySlug = categorySlug;
  }

  if ("description" in b) {
    const description = optionalText(b.description, LISTING_ADMIN_LIMITS.descriptionMax);
    if (description === undefined) {
      return {
        ok: false,
        error: `Keep the description to ${LISTING_ADMIN_LIMITS.descriptionMax} characters or fewer.`,
      };
    }
    next.description = description;
  }

  if ("address" in b) {
    const address = optionalText(b.address, LISTING_ADMIN_LIMITS.addressMax);
    if (address === undefined) {
      return { ok: false, error: `Keep the address to ${LISTING_ADMIN_LIMITS.addressMax} characters or fewer.` };
    }
    next.address = address;
  }

  if ("phone" in b) {
    const phone = optionalText(b.phone, LISTING_ADMIN_LIMITS.phoneMax);
    if (phone === undefined) {
      return { ok: false, error: `Keep the phone number to ${LISTING_ADMIN_LIMITS.phoneMax} characters or fewer.` };
    }
    next.phone = phone;
  }

  if ("website" in b) {
    const website = urlIn(b.website, LISTING_ADMIN_LIMITS.websiteMax);
    if (website === undefined) {
      return { ok: false, error: "Give a website starting with http:// or https://, or leave it empty." };
    }
    next.website = website;
  }

  if (Object.keys(next).length === 0) {
    return { ok: false, error: "Nothing to change." };
  }

  return { ok: true, value: next };
}
