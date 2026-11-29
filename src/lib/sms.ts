/**
 * SMS through MSG91, for sign-in codes only.
 *
 * We make the code ourselves and store it hashed (lib/otp.ts), so MSG91 is only the courier: its OTP
 * endpoint is given our code and a DLT-approved template. Other texts (reminders, receipts) are not sent
 * from here: each message type needs its own DLT template first (see lib/outbox.ts).
 *
 * Env: MSG91_AUTH_KEY, MSG91_OTP_TEMPLATE_ID, and optionally MSG91_BUSINESS_PARAM (the template variable
 * that receives the business name).
 */

export class SmsError extends Error {}

type Env = Record<string, string | undefined>;

const ENDPOINT = "https://control.msg91.com/api/v5/otp";
const TIMEOUT_MS = 10_000;

/** What is not set yet, so the go-live check and the error can name it. */
export function msg91Missing(env: Env = process.env): string[] {
  return ["MSG91_AUTH_KEY", "MSG91_OTP_TEMPLATE_ID"].filter((k) => !env[k]?.trim());
}

/** An Indian mobile written the way MSG91 wants it: country code, digits only. */
export function smsNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

/** The request, built apart from the sending so a test can read it. The key goes in a header, never the URL. */
export function msg91OtpRequest(phone: string, code: string, businessName: string, env: Env = process.env) {
  const params = new URLSearchParams({
    template_id: env.MSG91_OTP_TEMPLATE_ID?.trim() ?? "",
    mobile: smsNumber(phone),
    otp: code,
    otp_length: String(code.length),
    realTimeResponse: "1",
  });
  const param = env.MSG91_BUSINESS_PARAM?.trim();
  return {
    url: `${ENDPOINT}?${params.toString()}`,
    init: {
      method: "POST",
      headers: { authkey: env.MSG91_AUTH_KEY?.trim() ?? "", "Content-Type": "application/json", accept: "application/json" } as Record<string, string>,
      body: JSON.stringify(param ? { [param]: businessName } : {}),
    },
  };
}

/** Sends the code. Returns MSG91's request id. MSG91 can answer HTTP 200 with an error body, so the body decides. */
export async function sendMsg91Otp(phone: string, code: string, businessName: string, env: Env = process.env): Promise<string> {
  const missing = msg91Missing(env);
  if (missing.length) throw new SmsError(`MSG91 is not set up: missing ${missing.join(", ")}`);

  const { url, init } = msg91OtpRequest(phone, code, businessName, env);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new SmsError("MSG91 did not answer (network error or timeout)");
  }

  const text = await res.text();
  let body: { type?: string; message?: string; request_id?: string } = {};
  try {
    body = JSON.parse(text);
  } catch {
    /* not JSON: handled below */
  }
  if (!res.ok || body.type === "error") {
    throw new SmsError(`MSG91 refused the SMS: ${body.message ?? `HTTP ${res.status}`}`);
  }
  return body.request_id ?? "";
}
