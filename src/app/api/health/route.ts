import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Uptime check: GET /api/health -> 200 when the app and database answer.
 *
 * `startedAt` is when this container's process started, so a release can be
 * verified: after a deploy, wait for a startedAt later than the moment the
 * deploy was triggered, which the version being replaced can never report. A
 * bare 200 proves nothing, because the old container answers it too.
 *
 * `commit` is the build, when the deployment sets SOURCE_COMMIT.
 */
export async function GET() {
  const started = Date.now();
  const startedAt = new Date(Date.now() - process.uptime() * 1000).toISOString();
  const commit = (process.env.SOURCE_COMMIT ?? "").slice(0, 40) || null;
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "up", dbMs: Date.now() - started, commit, startedAt, at: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false, db: "down", commit, startedAt }, { status: 503 });
  }
}
