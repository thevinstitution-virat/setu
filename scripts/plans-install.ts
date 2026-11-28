/**
 * Put the default plans into the database, without any demo data.
 *
 *   npm run plans:install            # add anything missing, leave prices alone
 *   npm run plans:install -- --reset # also push every plan back to the defaults
 *
 * A fresh production instance has no plans at all: `lib/plans.ts` calls
 * DEFAULT_PLANS "the plans the seed and a fresh platform start with", but the
 * only thing that ever wrote them was `prisma/seed-saas.ts`, which also creates
 * demo businesses and test console logins and so must never run in production.
 * Without plans, no business can be created on one and the shop limit falls
 * back to the trial's.
 *
 * By default this only *adds* plans, because the platform owner edits prices in
 * the console (Plans) and a deploy must not quietly undo that. --reset is for
 * putting a plan that was edited by mistake back the way it shipped.
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { DEFAULT_PLANS } from "../src/lib/plans";

const reset = process.argv.includes("--reset");

async function main() {
  let added = 0;
  let updated = 0;
  let kept = 0;

  for (const p of DEFAULT_PLANS) {
    const data = { ...p, features: [...p.features], limits: { ...p.limits } };
    const existing = await prisma.plan.findUnique({ where: { code: p.code }, select: { code: true } });
    if (!existing) {
      await prisma.plan.create({ data });
      added += 1;
      console.log(`  + ${p.code} (${p.name})`);
    } else if (reset) {
      await prisma.plan.update({ where: { code: p.code }, data });
      updated += 1;
      console.log(`  = ${p.code} (${p.name}) put back to the default`);
    } else {
      kept += 1;
    }
  }

  const parts = [`${added} added`];
  if (reset) parts.push(`${updated} reset`);
  if (kept) parts.push(`${kept} left as they are`);
  console.log(`✔ Plans: ${parts.join(", ")}`);
  if (kept && !reset) console.log("  (prices set in the console were left alone; --reset overrides them)");
}

main()
  .catch((e) => {
    console.error(`✖ ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
