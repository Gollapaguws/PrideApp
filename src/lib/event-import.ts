/**
 * Read a bulk import file for the calendar. Rows arrive as CSV (first line is
 * the header) or as a JSON array of objects. Each row carries a row number so
 * an error can point at the exact line.
 */

import { EVENT_IMPORT_COLUMNS, EVENT_LIMITS } from "./event-admin";

type ImportItem =
  | { row: number; data: Record<string, unknown> }
  | { row: number; error: string };

export type ImportText =
  | { ok: true; items: ImportItem[] }
  | { ok: false; error: string };

const COLUMN_SET = new Set<string>(EVENT_IMPORT_COLUMNS);

function checkColumns(keys: string[]): string | null {
  const seen = new Set<string>();
  for (const raw of keys) {
    const key = raw.trim();
    if (!key) return "The header has an empty column name.";
    if (seen.has(key)) return `The column "${key}" appears more than once.`;
    seen.add(key);
    if (!COLUMN_SET.has(key)) {
      return `Unknown column "${key}". Allowed columns: ${EVENT_IMPORT_COLUMNS.join(", ")}.`;
    }
  }
  return null;
}

function parseCsvRecords(
  text: string,
): { ok: true; rows: string[][] } | { ok: false; error: string } {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let quoteRow = 1;
  let line = 1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
        if (ch === "\n") line++;
      }
    } else if (ch === '"') {
      if (field.length === 0) {
        inQuotes = true;
        quoteRow = line;
      } else {
        field += ch;
      }
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
      line++;
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    return {
      ok: false,
      error: `The quotes are not closed (they start on line ${quoteRow}). Check the file and try again.`,
    };
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const kept = rows.filter(
    (item) => !(item.length === 1 && item[0].trim() === ""),
  );
  return { ok: true, rows: kept };
}

function parseCsv(text: string): ImportText {
  const parsed = parseCsvRecords(text);
  if (!parsed.ok) return parsed;
  if (parsed.rows.length === 0) return { ok: false, error: "The file is empty." };

  const header = parsed.rows[0].map((name) => name.replace(/^\uFEFF/, "").trim());
  const headerError = checkColumns(header);
  if (headerError) return { ok: false, error: headerError };

  for (const required of ["slug", "title", "startsAt"]) {
    if (!header.includes(required)) {
      return {
        ok: false,
        error: `The header needs a "${required}" column. Allowed columns: ${EVENT_IMPORT_COLUMNS.join(", ")}.`,
      };
    }
  }

  const items: ImportItem[] = [];
  for (let i = 1; i < parsed.rows.length; i++) {
    const cells = parsed.rows[i];
    const row = i + 1;
    if (cells.length !== header.length) {
      items.push({
        row,
        error: `Expected ${header.length} columns but found ${cells.length}.`,
      });
      continue;
    }
    const data: Record<string, unknown> = {};
    header.forEach((name, index) => {
      const cell = cells[index].trim();
      if (cell !== "") data[name] = cell;
    });
    items.push({ row, data });
  }

  return { ok: true, items };
}

function parseJson(text: string): ImportText {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "The file is not valid JSON." };
  }

  const list =
    raw && typeof raw === "object" && !Array.isArray(raw) && "events" in raw
      ? (raw as { events?: unknown }).events
      : raw;

  if (!Array.isArray(list)) {
    return {
      ok: false,
      error: "The JSON must be a list of events, or an object with an \"events\" list.",
    };
  }

  const items: ImportItem[] = [];
  for (let i = 0; i < list.length; i++) {
    const row = i + 1;
    const entry = list[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      items.push({ row, error: "Each event must be an object." });
      continue;
    }
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(entry as Record<string, unknown>)) {
      data[key] = value;
    }
    const columnError = checkColumns(Object.keys(data));
    if (columnError) {
      items.push({ row, error: columnError });
      continue;
    }
    items.push({ row, data });
  }

  return { ok: true, items };
}

export function parseImportText(format: "csv" | "json", text: string): ImportText {
  const clean = text.replace(/^\uFEFF/, "");
  if (!clean.trim()) return { ok: false, error: "The file is empty." };
  if (clean.length > EVENT_LIMITS.importBytesMax) {
    return {
      ok: false,
      error: "The file is too large. Split it into files of 200 KB or less.",
    };
  }
  const result = format === "json" ? parseJson(clean) : parseCsv(clean);
  if (!result.ok) return result;
  if (result.items.length === 0) return { ok: false, error: "No rows found." };
  return result;
}
