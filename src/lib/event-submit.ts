/**
 * Event submission checks.
 *
 * A signed-in person (18+ attested) can suggest an event. The event is saved
 * as a draft and stays off the calendar until an admin reviews and publishes
 * it. No slug or status comes from the client. The app never sells tickets.
 */

import { EVENT_CATEGORIES, EVENT_LIMITS, EVENT_TAGS, parseNewEvent, type EventFields } from "@/lib/event-admin";

export const EVENT_SUBMIT_LIMITS = {
  perDay: 5,
} as const;

export { EVENT_CATEGORIES, EVENT_TAGS, EVENT_LIMITS };

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/** Lower-case hyphen slug base from a title, ready for a unique suffix. */
export function eventSlugBase(title: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");
  const min = EVENT_LIMITS.slugMin;
  if (base.length >= min) return base;
  return `${base || "event"}-${"0".repeat(Math.max(0, min - (base ? base.length + 1 : 0)))}`.slice(0, 80);
}

/** Full input for a suggested event, forced to draft with the given slug. */
export function parseEventSubmission(body: unknown, slug: string): Parsed<EventFields> {
  const b = (body ?? {}) as Record<string, unknown>;
  const { slug: _slug, status: _status, ...rest } = b;
  void _slug;
  void _status;
  return parseNewEvent({
    ...rest,
    slug,
    status: "draft",
    timezone: "Africa/Johannesburg",
  });
}
