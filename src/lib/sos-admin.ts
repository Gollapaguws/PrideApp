/**
 * Emergency (SOS) contact admin checks.
 *
 * Numbers are seeded from named official sources. An admin confirms a number
 * after phoning it, and records that check with a date. The public SOS page
 * shows the check date when present.
 */

export const SOS_KINDS = [
  ["POLICE", "Police"],
  ["AMBULANCE", "Ambulance"],
  ["FIRE", "Fire"],
  ["CRISIS", "Crisis line"],
  ["LEGAL", "Legal"],
  ["CONSULAR", "Consular"],
  ["OTHER", "Other"],
] as const;

export type SosKind = (typeof SOS_KINDS)[number][0];

export const SOS_KIND_LABELS: Record<string, string> = Object.fromEntries(SOS_KINDS);

export const SOS_LIMITS = {
  labelMin: 2,
  labelMax: 120,
  numberMin: 3,
  numberMax: 40,
  numberRe: /^[0-9+()\- ]+$/,
  sourceMax: 500,
} as const;

export type SosPatch = {
  label?: string;
  number?: string;
  kind?: SosKind;
  source?: string | null;
  isActive?: boolean;
  markChecked?: boolean;
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Partial input for an edit. Only fields present in the body are checked. */
export function parseSosPatch(body: unknown): Parsed<SosPatch> {
  const b = (body ?? {}) as Record<string, unknown>;
  const next: SosPatch = {};

  if ("label" in b) {
    const label = text(b.label);
    if (label.length < SOS_LIMITS.labelMin || label.length > SOS_LIMITS.labelMax) {
      return { ok: false, error: `Give a label of ${SOS_LIMITS.labelMin} to ${SOS_LIMITS.labelMax} characters.` };
    }
    next.label = label;
  }

  if ("number" in b) {
    const number = text(b.number);
    if (
      number.length < SOS_LIMITS.numberMin ||
      number.length > SOS_LIMITS.numberMax ||
      !SOS_LIMITS.numberRe.test(number)
    ) {
      return { ok: false, error: "Give a phone number with digits, spaces, +, - or brackets only." };
    }
    next.number = number;
  }

  if ("kind" in b) {
    const kind = text(b.kind);
    if (!SOS_KINDS.some(([value]) => value === kind)) {
      return { ok: false, error: "Unknown contact kind." };
    }
    next.kind = kind as SosKind;
  }

  if ("source" in b) {
    if (b.source === null || b.source === undefined) {
      next.source = null;
    } else if (typeof b.source !== "string") {
      return { ok: false, error: "Source must be text or empty." };
    } else {
      const source = b.source.trim();
      if (source.length > SOS_LIMITS.sourceMax) {
        return { ok: false, error: `Keep the source to ${SOS_LIMITS.sourceMax} characters or fewer.` };
      }
      next.source = source || null;
    }
  }

  if ("isActive" in b) {
    if (typeof b.isActive !== "boolean") {
      return { ok: false, error: "Send isActive: true or false." };
    }
    next.isActive = b.isActive;
  }

  if ("markChecked" in b) {
    if (typeof b.markChecked !== "boolean") {
      return { ok: false, error: "Send markChecked: true or false." };
    }
    if (b.markChecked) next.markChecked = true;
  }

  if (Object.keys(next).length === 0) {
    return { ok: false, error: "Nothing to change." };
  }

  return { ok: true, value: next };
}
