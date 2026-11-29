import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLine, errorFields } from "../src/lib/log";
import { newRequestId, requestIdFrom } from "../src/lib/request-id";
import { noteIfSlow } from "../src/lib/slow-request";
import { buildEvent, scrubText } from "../src/lib/error-report";

describe("request ids", () => {
  it("makes a 16-character id and keeps a sane upstream one", () => {
    expect(newRequestId()).toMatch(/^[0-9a-f]{16}$/);
    expect(requestIdFrom("abc12345-def")).toBe("abc12345-def");
  });
  it("replaces a missing, short or hostile upstream id", () => {
    for (const bad of [null, undefined, "", "short", "has space in it", "x".repeat(80), "<script>alert(1)</script>", "a\r\nSet-Cookie: x=1"]) {
      expect(requestIdFrom(bad)).toMatch(/^[0-9a-f]{16}$/);
    }
  });
});

describe("structured logs", () => {
  it("builds one flat line with a time, level and message", () => {
    const line = buildLine("warn", "slow request", { ms: 2300, status: 200, ref: "abc", skipped: undefined });
    expect(line).toMatchObject({ level: "warn", msg: "slow request", ms: 2300, status: 200, ref: "abc" });
    expect("skipped" in line).toBe(false);
  });
  it("keeps emails, phone numbers and GSTIN digits out of error fields and other fields", () => {
    const f = errorFields(new Error("Unique constraint failed for ravi@example.com phone 9876543210 gst 27AAPFU0939F1ZV 123456"));
    expect(JSON.stringify(f)).not.toMatch(/ravi|example\.com|9876543210|123456/);
    const line = buildLine("info", "x", { note: "call 9876543210 or a@b.co", long: "y".repeat(1000) });
    expect(JSON.stringify(line)).not.toMatch(/9876543210|a@b\.co/);
    expect(String(line.long).length).toBeLessThanOrEqual(300);
  });
  it("keeps ids exactly, even ones that start with digits, but strips odd characters", () => {
    const line = buildLine("error", "x", { ref: "56856388f1d34c18", digest: "2459263478", method: "GET", routeType: "app route" });
    expect(line).toMatchObject({ ref: "56856388f1d34c18", digest: "2459263478", method: "GET", routeType: "app route" });
    const odd = buildLine("error", "x", { ref: "ab<script>alert(1)</script>" + "z".repeat(200) });
    expect(String(odd.ref)).not.toMatch(/[<>()]/);
    expect(String(odd.ref).length).toBeLessThanOrEqual(100);
  });
});

describe("error reports are scrubbed", () => {
  it("masks emails and long digit runs in the message sent to GlitchTip", () => {
    expect(scrubText("bad ravi@example.com 9876543210 ok 12345")).toBe("bad [email] [num] ok 12345");
    const e = buildEvent({ error: new Error("fail for 9876543210"), platform: "node" });
    expect(e.exception.values[0].value).toBe("fail for [num]");
  });
});

describe("slow-request warning", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.SLOW_REQUEST_MS;
  });
  it("warns once with id, method, path and business, no query", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.PLATFORM_DOMAIN = "ss.example.com";
    expect(noteIfSlow(1000, { ref: "56856388f1d34c18", method: "POST", path: "/api/orders", host: "sharma.ss.example.com" }, 3500)).toBe(true);
    const line = JSON.parse(String(warn.mock.calls[0][0]));
    expect(line).toMatchObject({ level: "warn", msg: "slow request", ms: 2500, ref: "56856388f1d34c18", method: "POST", path: "/api/orders", business: "sharma" });
  });
  it("stays quiet under the limit and honours SLOW_REQUEST_MS", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(noteIfSlow(1000, {}, 2500)).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    process.env.SLOW_REQUEST_MS = "100";
    expect(noteIfSlow(1000, {}, 1200)).toBe(true);
  });
});
