import { log } from "@/lib/log";
import { tenantOfHost } from "@/lib/error-report";

/** Requests slower than this (ms) leave one warning line. Env SLOW_REQUEST_MS, default 2000. */
export function slowLimitMs(): number {
  return Number(process.env.SLOW_REQUEST_MS) || 2000;
}

/** One warning line when a request took over the limit; returns whether it did. Never throws. */
export function noteIfSlow(started: number, where: { ref?: string; method?: string | null; path?: string | null; host?: string | null }, now = Date.now()): boolean {
  const ms = now - started;
  if (ms < slowLimitMs()) return false;
  log("warn", "slow request", {
    ms,
    ref: where.ref,
    method: where.method ?? undefined,
    path: where.path ?? undefined,
    business: tenantOfHost(where.host ?? undefined, process.env.PLATFORM_DOMAIN),
  });
  return true;
}
