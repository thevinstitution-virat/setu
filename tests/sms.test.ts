import { afterEach, describe, expect, it, vi } from "vitest";
import { msg91Missing, msg91OtpRequest, sendMsg91Otp, smsNumber, SmsError } from "../src/lib/sms";

const env = { MSG91_AUTH_KEY: "key-123", MSG91_OTP_TEMPLATE_ID: "tpl-9" };

describe("MSG91 sign-in codes", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("writes Indian numbers with the country code", () => {
    expect(smsNumber("9876543210")).toBe("919876543210");
    expect(smsNumber("+91 98765 43210")).toBe("919876543210");
  });

  it("lists what is missing", () => {
    expect(msg91Missing({})).toEqual(["MSG91_AUTH_KEY", "MSG91_OTP_TEMPLATE_ID"]);
    expect(msg91Missing(env)).toEqual([]);
  });

  it("sends our own code, with the key in a header and not the URL", () => {
    const { url, init } = msg91OtpRequest("9876543210", "482913", "Sharma Distributors", env);
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://control.msg91.com/api/v5/otp");
    expect(Object.fromEntries(u.searchParams)).toEqual({ template_id: "tpl-9", mobile: "919876543210", otp: "482913", otp_length: "6", realTimeResponse: "1" });
    expect(url).not.toContain("key-123");
    expect(init.headers.authkey).toBe("key-123");
    expect(init.body).toBe("{}");
    expect(msg91OtpRequest("9876543210", "482913", "Sharma Distributors", { ...env, MSG91_BUSINESS_PARAM: "Param1" }).init.body).toBe('{"Param1":"Sharma Distributors"}');
  });

  it("returns the request id on success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"type":"success","request_id":"abc"}', { status: 200 })));
    await expect(sendMsg91Otp("9876543210", "123456", "X", env)).resolves.toBe("abc");
  });

  it("treats an error body as a failure even with HTTP 200, and never shows the key", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"type":"error","message":"Insufficient balance"}', { status: 200 })));
    const err = await sendMsg91Otp("9876543210", "123456", "X", env).catch((e) => e);
    expect(err).toBeInstanceOf(SmsError);
    expect(err.message).toContain("Insufficient balance");
    expect(err.message).not.toContain("key-123");
  });

  it("fails clearly when not set up or unreachable", async () => {
    await expect(sendMsg91Otp("9876543210", "123456", "X", {})).rejects.toThrow(/MSG91_AUTH_KEY/);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("timeout"); }));
    await expect(sendMsg91Otp("9876543210", "123456", "X", env)).rejects.toThrow(/did not answer/);
  });
});
