/**
 * Consent, POPIA style.
 *
 * `age_check` is granted in the identity check flow and is never pre-ticked.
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
  age_check: "Identity and age check for age-restricted rooms",
  dating: "Pride Connect dating profile and matching",
} as const;

export type ConsentKind = keyof typeof CONSENT_KINDS;

// These two block the product. The notification ones are optional and unbundled.
export const REQUIRED_CONSENTS: ConsentKind[] = ["special", "terms", "privacy"];

export const CONSENT_TEXT: Record<ConsentKind, string> = {
  special:
    "I agree that PrideApp.Site may process information about my sexual orientation and gender identity. This is special personal information under POPIA.",
  terms: "I accept the terms of use.",
  privacy: "I have read the privacy policy.",
  email: "Send me email about my account and about safety.",
  push: "Send me push notifications.",
  age_check:
    "I agree that PrideApp.Site may take three live selfie photos and a photo of my ID document, and that an admin may look at them to confirm my identity and that I am 18 or older. The photos are deleted after the decision. My ID number and date of birth are not stored.",
  dating:
    "I agree that PrideApp.Site may show my Pride Connect profile (name, photos, bio, area, tags, relationship style and prompt answers) to other verified adults on Pride Connect, and that it may use my relationship preferences for matching. This is special personal information. I can withdraw this consent at any time in More. Withdrawal hides my profile and closes my chats.",
};

// Age-check consent is recorded by the check itself. Push consent is recorded by
// the push settings, because it needs the browser permission and subscription.
// Dating consent is recorded by the Pride Connect consent step, and its toggle
// shows in More only while Pride Connect is on.
export const SETTINGS_CONSENT_KINDS = (Object.keys(CONSENT_KINDS) as ConsentKind[]).filter(
  (kind) => kind !== "age_check" && kind !== "push" && kind !== "dating",
);

export function consentState(rows: { kind: string; grantedAt: Date | null; revokedAt: Date | null }[]) {
  const state = new Map<string, boolean>();
  for (const row of rows) {
    if (row.grantedAt && !row.revokedAt) state.set(row.kind, true);
  }
  return state;
}
