import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Small renderer for the markdown used in `docs/popia/`: headings, paragraphs,
 * block quotes, ordered and unordered lists, bold, inline code and links.
 * No extra library is added for this.
 */

const INTERNAL_LINKS: Record<string, string> = {
  "privacy-policy.md": "/policies/privacy",
  "paia-manual.md": "/policies/paia",
};

function resolveLink(url: string): { href: string; external: boolean } | null {
  if (/^https?:\/\//i.test(url)) return { href: url, external: true };
  if (url.startsWith("/") || url.startsWith("#")) return { href: url, external: false };
  const internal = INTERNAL_LINKS[url];
  if (internal) return { href: internal, external: false };
  return null;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)/g;
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;
    if (token.startsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--cream)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-[var(--plum-3)] px-1 py-0.5 text-[0.9em]">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const parts = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const label = parts?.[1] ?? token;
      const link = parts ? resolveLink(parts[2]) : null;
      if (!link) {
        // Internal documents are not public. Show the name as plain text, without
        // the .md file extension or hyphens.
        const clean = label.replace(/\.md$/i, "").replace(/-/g, " ");
        nodes.push(<span key={key}>{clean}</span>);
      } else if (link.external) {
        nodes.push(
          <a
            key={key}
            href={link.href}
            className="underline"
            rel="noopener noreferrer"
            target="_blank"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(
          <Link key={key} href={link.href} className="underline">
            {label}
          </Link>,
        );
      }
    }
    last = start + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

type Block =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; ordered: boolean; items: string[] };

function isBlockStart(line: string): boolean {
  return (
    /^#{1,3}\s+/.test(line) ||
    /^>\s?/.test(line) ||
    /^[-*]\s+/.test(line) ||
    /^\d+\.\s+/.test(line)
  );
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length as 1 | 2 | 3,
        text: heading[2].trim(),
      });
      i++;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const parts: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        parts.push(lines[i].replace(/^>\s?/, "").trim());
        i++;
      }
      blocks.push({ type: "quote", text: parts.join(" ").trim() });
      continue;
    }

    const listMatch = /^([-*]|\d+\.)\s+/.exec(line);
    if (listMatch) {
      const ordered = /^\d+\.$/.test(listMatch[1]);
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const itemMatch = ordered ? /^\d+\.\s+(.*)$/.exec(current) : /^[-*]\s+(.*)$/.exec(current);
        if (itemMatch) {
          items.push(itemMatch[1].trim());
          i++;
          continue;
        }
        // Continuation line of the previous item (indented and not a new block).
        if (items.length > 0 && /^\s+\S/.test(current)) {
          items[items.length - 1] = `${items[items.length - 1]} ${current.trim()}`;
          i++;
          continue;
        }
        break;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const parts: string[] = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      parts.push(lines[i].trim());
      i++;
    }
    if (parts.length > 0) {
      // A block where every line starts with bold text is a meta block
      // (version, effective date). Keep the line breaks.
      const isMeta = parts.every((part) => /^\*\*\s?[^*]+\*\*/.test(part));
      blocks.push({ type: "paragraph", text: parts.join(isMeta ? "\n" : " ") });
    }
  }

  return blocks;
}

export default function PolicyDocument({
  markdown,
  hideTitle = false,
}: {
  markdown: string;
  hideTitle?: boolean;
}) {
  const blocks = parseBlocks(markdown);

  return (
    <div className="space-y-4 text-[15.5px] leading-relaxed">
      {blocks.map((block, index) => {
        const key = `block-${index}`;
        if (block.type === "heading") {
          if (block.level === 1) {
            if (hideTitle) return null;
            return (
              <h1 key={key} className="text-[clamp(30px,4vw,44px)] leading-tight">
                {renderInline(block.text, key)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2 key={key} className="pt-5 text-2xl leading-snug">
                {renderInline(block.text, key)}
              </h2>
            );
          }
          return (
            <h3 key={key} className="pt-3 text-xl leading-snug">
              {renderInline(block.text, key)}
            </h3>
          );
        }
        if (block.type === "quote") {
          return (
            <blockquote key={key} className="panel p-4 text-sm muted">
              {renderInline(block.text, key)}
            </blockquote>
          );
        }
        if (block.type === "list") {
          const items = block.items.map((item, itemIndex) => (
            <li key={`${key}-item-${itemIndex}`}>{renderInline(item, `${key}-${itemIndex}`)}</li>
          ));
          return block.ordered ? (
            <ol key={key} className="list-decimal space-y-2 pl-6">
              {items}
            </ol>
          ) : (
            <ul key={key} className="list-disc space-y-2 pl-6">
              {items}
            </ul>
          );
        }
        // A paragraph that only holds the bold "Policy version" / "Effective date"
        // lines is shown as a small meta panel.
        return (
          <p key={key} className="whitespace-pre-line">
            {renderInline(block.text, key)}
          </p>
        );
      })}
    </div>
  );
}
