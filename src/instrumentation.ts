import type { Instrumentation } from "next";

/**
 * Refuse to start in production with a missing, short or development session
 * secret: several places (the proxy, OTP and invoice links) would otherwise
 * fall back to the development value and sign cookies anyone could forge.
 */
export async function register() {
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { platformSecretProblem, secretProblem } = await import("@/lib/security");
  const problem = secretProblem(process.env.SESSION_SECRET) ?? platformSecretProblem({ SESSION_SECRET: process.env.SESSION_SECRET, PLATFORM_SESSION_SECRET: process.env.PLATFORM_SESSION_SECRET });
  if (problem) throw new Error(`${problem}. Set it in the server's environment (any random string of 32+ characters) and start again.`);
}

/**
 * Server errors → GlitchTip (SENTRY_DSN) and the Telegram alert (when
 * configured). Only the path, method and host are sent — never headers,
 * cookies or bodies, which may hold personal data or session tokens.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const [{ sendAlert }, { reportServerError }, { errorFields, log }, { scrubText, tenantOfHost }] = await Promise.all([
    import("@/lib/alerts"),
    import("@/lib/error-report-server"),
    import("@/lib/log"),
    import("@/lib/error-report"),
  ]);
  const message = scrubText(err instanceof Error ? err.message : String(err), 160);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : "";
  const host = request.headers["host"] ?? "";
  const rid = request.headers["x-request-id"];
  const requestId = Array.isArray(rid) ? rid[0] : rid;
  try {
    log("error", "request error", {
      ref: requestId,
      digest: digest || undefined,
      method: request.method,
      path: context.routePath,
      routeType: `${context.routerKind} ${context.routeType}`,
      business: tenantOfHost(String(host), process.env.PLATFORM_DOMAIN),
      ...errorFields(err),
    });
  } catch {
    // Logging must never break a request.
  }
  await reportServerError(err, {
    source: "request",
    method: request.method,
    host: String(host),
    path: request.path,
    route: context.routePath,
    routeType: `${context.routerKind} ${context.routeType}`,
    requestId,
  });
  await sendAlert(
    `Server error: ${message}`,
    [
      `${request.method} ${String(host)}${request.path}`,
      `${context.routerKind} ${context.routeType} ${context.routePath}`,
      digest && `digest ${digest}`,
      requestId && `ref ${requestId}`,
    ]
      .filter(Boolean)
      .join("\n")
  );
};
