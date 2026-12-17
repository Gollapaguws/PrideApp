const LABELS: Record<string, { text: string; className: string }> = {
  VERIFIED_OWNED: { text: "LGBTQ+-owned", className: "bg-[#3B28CC] text-white" },
  VERIFIED_FRIENDLY: { text: "LGBTQ+-friendly", className: "bg-[#0E8F75] text-white" },
  COMMUNITY_SUPPORTER: { text: "Community supporter", className: "bg-[#C2410C] text-white" },
  PENDING: { text: "Verification pending", className: "bg-white/10 text-[var(--cream-dim)]" },
  UNVERIFIED: { text: "Not verified", className: "bg-white/10 text-[var(--cream-dim)]" },
  REJECTED: { text: "Not listed", className: "bg-red-500/20 text-red-200" },
  SUSPENDED: { text: "Suspended", className: "bg-red-500/20 text-red-200" },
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
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${label.className}`}
    >
      {label.text}
    </span>
  );
}

export function isPublicTrustStatus(status: string): status is PublicTrustStatus {
  return (PUBLIC_TRUST_STATUSES as readonly string[]).includes(status);
}
