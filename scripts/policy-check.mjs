/**
 * Check the publishable policy documents in docs/popia for text that blocks
 * publication: a DRAFT notice or [bracketed] placeholders.
 *
 * Run with: npm run policy:check
 */
import { readFileSync } from "node:fs";
import path from "node:path";

const files = ["privacy-policy.md", "paia-manual.md"];
let failed = false;

for (const file of files) {
  const fullPath = path.join(process.cwd(), "docs", "popia", file);
  const text = readFileSync(fullPath, "utf8");
  const draftNotice = /\bDRAFT\b/.test(text);
  const brackets = Array.from(text.matchAll(/\[[^\]]+\](?!\()/g)).map((match) =>
    match[0].replace(/\s+/g, " ").trim(),
  );

  console.log(`\n${file}`);
  if (draftNotice) {
    console.log("  draft notice: still present");
    failed = true;
  }
  if (brackets.length > 0) {
    console.log(`  placeholders: ${brackets.length}`);
    for (const item of brackets) console.log(`    - ${item}`);
    failed = true;
  }
  if (!draftNotice && brackets.length === 0) console.log("  ready");
}

if (failed) {
  console.log("\nNot ready to publish. Fill the placeholders and remove the draft notice.");
  process.exit(1);
}
console.log("\nBoth documents are ready to publish.");
