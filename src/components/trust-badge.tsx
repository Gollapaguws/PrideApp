const LABELS: Record<string, { text: string; className: string }> = {
  VERIFIED_OWNED: { text: "LGBTQ+-owned", className: "bg-[var(--magenta)] text-[var(--ink)]" },
  VERIFIED_FRIENDLY: { text: "LGBTQ+-friendly", className: "bg-[var(--lime)] text-[var(--ink)]" },
  COMMUNITY_SUPPORTER: {
    text: "Community supporter",
    className: "border border-[var(--line-dark)] bg-white/5 text-[var(--chalk)]",
  },
  PENDING: {
    text: "Verification pending",
    className: "border border-[var(--line-dark)] bg-white/5 text-[var(--dark-dim)]",
  },
  UNVERIFIED: {
    text: "Not verified",
    className: "border border-[var(--line-dark)] bg-white/5 text-[var(--dark-dim)]",
  },
  REJECTED: {
    text: "Not listed",
    className: "border border-[var(--magenta)] text-[var(--magenta)]",
  },
  SUSPENDED: {
    text: "Suspended",
    className: "border border-[var(--magenta)] text-[var(--magenta)]",
  },
};

// Only these labels may appear in the public directory.
export const PUBLIC_TRUST_STATUSES = [
  "VERIFIED_OWNED",
  "VERIFIED_FRIENDLY",
  "COMMUNITY_SUPPORTER",
] as const;

export type PublicTrustStatus = (typeof PUBLIC_TRUST_STATUSES)[number];

export function TrustBadge({ status }: { status: string }) {
  const label = LABELS[status] ?? LABELS.UNVERIFIED;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-[0.08em] ${label.className}`}
    >
      {label.text}
    </span>
  );
}

export function isPublicTrustStatus(status: string): status is PublicTrustStatus {
  return (PUBLIC_TRUST_STATUSES as readonly string[]).includes(status);
}
