/**
 * One JSON line per log event, so the log search can filter by level, route, request id or business
 * instead of reading free text.
 *
 * Privacy (shops, invoices, GSTINs, phone numbers): never pass request bodies, query strings, names,
 * phone numbers or other personal details as fields. Error messages are scrubbed of emails and long
 * numbers (database errors can echo values) and cut short; only the first stack frames are kept.
 */
import { scrubText } from "./error-report";

export type Level = "info" | "warn" | "error";

const MAX_FIELD = 300;

/** Ids and fixed words that are safe to keep exactly as given (a scrubbed random id would be useless). */
const RAW_KEYS = new Set(["ref", "digest", "method", "routeType", "host", "level", "status"]);

/** An id or fixed word, kept as given but limited to harmless characters and a short length. */
function rawValue(v: unknown): unknown {
  if (typeof v === "number" || typeof v === "boolean") return v;
  return String(v).replace(/[^\w.:/\[\] -]/g, "").slice(0, 100);
}

function tidy(value: unknown): unknown {
  if (typeof value === "string") return scrubText(value, MAX_FIELD);
  if (typeof value === "number" || typeof value === "boolean" || value === null || value === undefined) return value;
  return scrubText(String(value), MAX_FIELD);
}

/** The error as safe log fields: its type, a scrubbed message and the top of the stack. */
export function errorFields(error: unknown): { error: string; message: string; stack?: string } {
  if (error instanceof Error) {
    const top = (error.stack ?? "").split("\n").slice(1, 4).map((l) => l.trim()).join(" | ");
    return { error: error.name || "Error", message: scrubText(error.message || "", MAX_FIELD), stack: top ? scrubText(top, 400) : undefined };
  }
  return { error: "NonError", message: scrubText(String(error), MAX_FIELD) };
}

/** The log line as an object (exported for tests). */
export function buildLine(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = { t: new Date().toISOString(), level, msg };
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    out[k] = RAW_KEYS.has(k) ? rawValue(v) : tidy(v);
  }
  return out;
}

export function log(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
  try {
    const line = JSON.stringify(buildLine(level, msg, fields));
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  } catch {
    // Logging must never break a request.
  }
}
