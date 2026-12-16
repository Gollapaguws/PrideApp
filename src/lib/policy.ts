import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Public policy pages.
 *
 * The source of truth is the draft set in `docs/popia/`. A page is shown only
 * when POLICY_PUBLISHED=1 and the source has no draft notice and no
 * `[PLACEHOLDER]` text left in square brackets. Until then the route returns
 * 404 and no page links to it.
 */

export type PolicyId = "privacy" | "paia";

export const POLICIES: Record<PolicyId, { file: string; title: string; href: string }> = {
  privacy: {
    file: "privacy-policy.md",
    title: "Privacy policy",
    href: "/policies/privacy",
  },
  paia: {
    file: "paia-manual.md",
    title: "PAIA manual",
    href: "/policies/paia",
  },
};

export function asPolicyId(value: string): PolicyId | null {
  return value === "privacy" || value === "paia" ? value : null;
}

export function policyPublished(): boolean {
  return process.env.POLICY_PUBLISHED === "1";
}

export function readPolicy(id: PolicyId): string {
  const file = path.join(process.cwd(), "docs", "popia", POLICIES[id].file);
  if (!existsSync(file)) return "";
  return readFileSync(file, "utf8");
}

export type PolicyIssues = {
  draftNotice: boolean;
  brackets: string[];
};

/**
 * Find text that blocks publication:
 * - `DRAFT` in capitals (the draft notice at the top of each document)
 * - any `[bracketed]` text that is not a markdown link label
 */
export function policyIssues(markdown: string): PolicyIssues {
  const draftNotice = /\bDRAFT\b/.test(markdown);
  const brackets = Array.from(markdown.matchAll(/\[[^\]]+\](?!\()/g)).map((match) =>
    match[0].replace(/\s+/g, " ").trim(),
  );
  return { draftNotice, brackets };
}

export function policyReady(markdown: string): boolean {
  const issues = policyIssues(markdown);
  return markdown.trim().length > 0 && !issues.draftNotice && issues.brackets.length === 0;
}
