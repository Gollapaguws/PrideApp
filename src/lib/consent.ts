/**
 * Consent, POPIA style.
 *
 * Consent rows are append-only. A withdrawal is a new row with revokedAt set,
 * so the history can be shown to the user and to a regulator later.
 */

export const POLICY_VERSION = "2026-12-01";

export const CONSENT_KINDS = {
  special: "Processing of special personal information",
  terms: "Terms of use",
  privacy: "Privacy policy",
  email: "Email about safety and account matters",
  push: "Push notifications",
} as const;

export type ConsentKind = keyof typeof CONSENT_KINDS;

// These two block the product. The notification ones are optional and unbundled.
export const REQUIRED_CONSENTS: ConsentKind[] = ["special", "terms", "privacy"];

export const CONSENT_TEXT: Record<ConsentKind, string> = {
  special:
    "I agree that GlimmerTrail may process information about my sexual orientation and gender identity. This is special personal information under POPIA.",
  terms: "I accept the terms of use.",
  privacy: "I have read the privacy policy.",
  email: "Send me email about my account and about safety.",
  push: "Send me push notifications.",
};

export function consentState(rows: { kind: string; grantedAt: Date | null; revokedAt: Date | null }[]) {
  const state = new Map<string, boolean>();
  for (const row of rows) {
    if (row.grantedAt && !row.revokedAt) state.set(row.kind, true);
  }
  return state;
}
