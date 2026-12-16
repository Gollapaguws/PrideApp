/**
 * Listing submission checks.
 *
 * A signed-in person (18+ attested) can suggest a listing for the directory.
 * The listing starts as UNVERIFIED and is hidden from the public directory
 * until an admin gives it a public trust label. If the person claims a label
 * and sends proof, a PENDING verification row goes to the admin queue.
 * No payment can move a trust label.
 */

export const LISTING_CLAIMS = [
  ["", "No label claim"],
  ["OWNERSHIP", "LGBTQ+-owned"],
  ["CONDUCT", "LGBTQ+-friendly"],
] as const;

export type ListingClaim = (typeof LISTING_CLAIMS)[number][0];

export const LISTING_SUBMIT_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  descriptionMax: 600,
  addressMax: 200,
  phoneMax: 40,
  websiteMax: 300,
  evidenceUrlMax: 500,
  evidenceTextMin: 10,
  evidenceTextMax: 500,
  perDay: 5,
} as const;

export type ListingSubmission = {
  name: string;
  categorySlug: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  claim: ListingClaim;
  evidenceUrl: string | null;
  evidenceText: string | null;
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

/** Lower-case hyphen slug from a name, ready for a unique suffix. */
export function slugFromName(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base || "listing";
}

export function parseListingSubmission(body: unknown): Parsed<ListingSubmission> {
  const b = (body ?? {}) as Record<string, unknown>;

  const name = text(b.name);
  if (name.length < LISTING_SUBMIT_LIMITS.nameMin || name.length > LISTING_SUBMIT_LIMITS.nameMax) {
    return {
      ok: false,
      error: `Give a name of ${LISTING_SUBMIT_LIMITS.nameMin} to ${LISTING_SUBMIT_LIMITS.nameMax} characters.`,
    };
  }

  const categorySlug = text(b.categorySlug).toLowerCase();
  if (!categorySlug) return { ok: false, error: "Pick a category." };

  const description = optionalText(b.description, LISTING_SUBMIT_LIMITS.descriptionMax);
  if (description === undefined) {
    return {
      ok: false,
      error: `Keep the description to ${LISTING_SUBMIT_LIMITS.descriptionMax} characters or fewer.`,
    };
  }

  const address = optionalText(b.address, LISTING_SUBMIT_LIMITS.addressMax);
  if (address === undefined) {
    return { ok: false, error: `Keep the address to ${LISTING_SUBMIT_LIMITS.addressMax} characters or fewer.` };
  }

  const phone = optionalText(b.phone, LISTING_SUBMIT_LIMITS.phoneMax);
  if (phone === undefined) {
    return { ok: false, error: `Keep the phone number to ${LISTING_SUBMIT_LIMITS.phoneMax} characters or fewer.` };
  }

  const website = urlIn(b.website, LISTING_SUBMIT_LIMITS.websiteMax);
  if (website === undefined) {
    return { ok: false, error: "Give a website starting with http:// or https://, or leave it empty." };
  }

  const claimRaw = text(b.claim).toUpperCase();
  if (!LISTING_CLAIMS.some(([value]) => value === claimRaw)) {
    return { ok: false, error: "Pick a label claim or none." };
  }
  const claim = claimRaw as ListingClaim;

  let evidenceUrl: string | null = null;
  let evidenceText: string | null = null;

  if (claim !== "") {
    const url = urlIn(b.evidenceUrl, LISTING_SUBMIT_LIMITS.evidenceUrlMax);
    if (url === undefined) {
      return { ok: false, error: "Give a proof link starting with http:// or https://, or leave it empty." };
    }
    const detail = optionalText(b.evidenceText, LISTING_SUBMIT_LIMITS.evidenceTextMax);
    if (detail === undefined) {
      return {
        ok: false,
        error: `Keep the proof note to ${LISTING_SUBMIT_LIMITS.evidenceTextMax} characters or fewer.`,
      };
    }
    if (!url && !detail) {
      return { ok: false, error: "A label claim needs a proof link or a proof note." };
    }
    if (detail && detail.length < LISTING_SUBMIT_LIMITS.evidenceTextMin && !url) {
      return { ok: false, error: "Add a little more detail to the proof note, or a proof link." };
    }
    evidenceUrl = url;
    evidenceText = detail;
  }

  return {
    ok: true,
    value: { name, categorySlug, description, address, phone, website, claim, evidenceUrl, evidenceText },
  };
}
