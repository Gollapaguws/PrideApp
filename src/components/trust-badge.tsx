const LABELS: Record<string, { text: string; className: string }> = {
  VERIFIED_OWNED: { text: "LGBTQ+-owned", className: "bg-violet-100 text-violet-900 ring-violet-300" },
  VERIFIED_FRIENDLY: { text: "LGBTQ+-friendly", className: "bg-teal-100 text-teal-900 ring-teal-300" },
  COMMUNITY_SUPPORTER: { text: "Community supporter", className: "bg-amber-100 text-amber-900 ring-amber-300" },
  PENDING: { text: "Verification pending", className: "bg-black/5 text-black/60 ring-black/10" },
  UNVERIFIED: { text: "Not verified", className: "bg-black/5 text-black/60 ring-black/10" },
  REJECTED: { text: "Not listed", className: "bg-red-100 text-red-900 ring-red-300" },
  SUSPENDED: { text: "Suspended", className: "bg-red-100 text-red-900 ring-red-300" },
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
