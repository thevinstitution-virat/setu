/**
 * A short id for every request (header x-request-id). It is put on the response, in the logs and in
 * error reports, so "ref 3f9a..." from a user leads straight to the cause.
 */

const VALID = /^[A-Za-z0-9._-]{8,64}$/;

/** 16 random hex characters. */
export function newRequestId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, "").slice(0, 16);
  let s = "";
  for (let i = 0; i < 16; i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
}

/** An id sent by an upstream proxy is kept if it looks like an id; anything else gets a new one. */
export function requestIdFrom(incoming: string | null | undefined): string {
  return incoming && VALID.test(incoming) ? incoming : newRequestId();
}

/** The id of the request being served (route handlers and server components); undefined elsewhere. */
export async function currentRequestId(): Promise<string | undefined> {
  try {
    const { headers } = await import("next/headers");
    return (await headers()).get("x-request-id") ?? undefined;
  } catch {
    return undefined;
  }
}
