const LABELS: Record<string, { text: string; className: string }> = {
  VERIFIED_OWNED: { text: "LGBTQ+-owned", className: "bg-violet-500/15 text-violet-200 ring-violet-400/40" },
  VERIFIED_FRIENDLY: { text: "LGBTQ+-friendly", className: "bg-teal-500/15 text-teal-200 ring-teal-400/40" },
  COMMUNITY_SUPPORTER: { text: "Community supporter", className: "bg-amber-500/15 text-amber-200 ring-amber-400/40" },
  PENDING: { text: "Verification pending", className: "bg-white/5 text-[var(--cream-dim)] ring-white/15" },
  UNVERIFIED: { text: "Not verified", className: "bg-white/5 text-[var(--cream-dim)] ring-white/15" },
  REJECTED: { text: "Not listed", className: "bg-red-500/15 text-red-200 ring-red-400/40" },
  SUSPENDED: { text: "Suspended", className: "bg-red-500/15 text-red-200 ring-red-400/40" },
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
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${label.className}`}
    >
      {label.text}
    </span>
  );
}

export function isPublicTrustStatus(status: string): status is PublicTrustStatus {
  return (PUBLIC_TRUST_STATUSES as readonly string[]).includes(status);
}
