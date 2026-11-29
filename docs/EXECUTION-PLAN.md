# VBiz Pro: execution plan (session by session)

How to carry out `docs/ROADMAP-TO-10.md`. One session is one sitting with one goal, local commits and a done check. Open each new Claude Code session at `"H:\Apps\VBiz Pro"`. Quote the path: it has a space. Then paste the opening prompt.

## Start state (27 Nov 2026)

- **Branch:** `master` at 4c609d1. Clean except for `docs/ROADMAP-TO-10.md` and this file.
- **Other copies:**
  - `H:\Apps\vbiz-trade-wt` (`feat/trade-billing`, the T-series work);
  - the client copy `"H:\Apps\VBiz Pro for Deoshree Group"` (branch `deoshree/main`, push disabled).
- **CI:** `ci.yml`, not required.
- **Live:** vbiz.vpd.ceo (Coolify app `wlsumbp60d7lhtiycwsofkzt`).
- **Not live yet:** T4 onward and custom roles.
- **Stashed:** SMS (MSG91) work.

## Rules for every session

1. **Two-copies rule.** Every feature change also goes into the Deoshree copy, using `git format-patch` / `git am` (the recipe is in memory). Branding, Marg data and client data stay **only** in Deoshree. Keep `docs/SYNC-QUEUE.md` with the commits not yet carried over.
2. **No push and no deploy** without the owner's go in that session.
3. **Never change `.env` values.** Tests use their own database (`setu_*` test databases; see the load-test recipe).
4. **Money and books rules:**
   - money is integer paise;
   - the ledger is append-only, reversals only;
   - RLS;
   - settings are off by default;
   - the books check stays clean.
5. **Formatter decision:** the owner rule today is "no formatter on existing files". Session 4 asks the owner to change that.
   - A whole-repo format commit would break `format-patch` syncing to Deoshree **unless both copies are formatted in the same session with the same config**.
   - Until Phase 2.1 (one codebase) is done, either format both copies the same day or do not format at all.
6. **Traps:**
   - shadow database wipe;
   - `req.url` is localhost behind the proxy;
   - stale `.next` and Tailwind;
   - proxy absolute redirects.
7. **No competitor or reference-app names**, and nothing from the decompiled vendor code in `Resources`. Never rewrite pushed history.
8. **End of each session:**
   - full suite green;
   - books check clean;
   - tsc, lint and build clean;
   - a browser check at desktop and phone width for UI changes;
   - a `CHANGELOG.md` line;
   - a conventional commit;
   - a sync-queue entry.

---

## Session 1: line up the copies, take a baseline (1 to 2 h)

1. Compare `master`, `feat/trade-billing` in the worktree, and `deoshree/main`. List which commits are where in `docs/ops/BRANCHES.md`.
2. Check what live runs (from the Coolify deploy log or memory). Write `docs/ops/DEPLOYMENTS.md`.
3. Baseline in `docs/ops/BASELINE-2026-11.md`:
   - 5 full parallel test runs, with the names of the tests that fail at random;
   - files over 400 / 800 lines;
   - `any` (10 expected);
   - `console.log` in `src/`.

> Opening prompt: "Read AGENTS.md and docs/EXECUTION-PLAN.md, do Session 1 only. No push, no deploy."

## Session 2: Phases 0.4 and 0.5, logger and the last `any` (2 to 3 h)

1. Replace the 16 `console.log` in `src/jobs/handlers.ts` with the app logger. Each line carries `jobId` and `tenantId`.
2. Remove the 10 `any` (API routes, `src/lib/cart-api.ts`). Set `no-explicit-any` and `no-console` (outside `scripts/`) to error.
3. Carry both changes to Deoshree.

## Session 3: Phase 1.4, tests that never share data (2 days)

1. Add a test helper `makeTenant()`. It creates a business with its own users, products and parties in `beforeAll`. `afterAll` drops it, or the test file runs inside a rolled-back transaction where that is possible.
2. Move the random-failure files first (analytics, gst-check, landed-cost), then all the others.
3. Remove the "give each test its own past month" workaround.

**Done when:** 5 full parallel runs in a row are green. Carry the change to Deoshree; its `tests/deoshree.test.ts` must pass too.

## Session 4: Phases 1.5, 1.6 and 0.6, formatter decision, lint rules, required checks (half a day)

1. **Ask the owner** whether to replace the no-formatter rule.
   - **If yes:** add Prettier and `.editorconfig` (LF), then run a formatting-only commit in **both** VBiz and Deoshree in this session. Add the hash to `.git-blame-ignore-revs` in both and confirm `format-patch` still applies afterwards.
   - **If no:** skip the formatter. Add only `.editorconfig` for new files.
2. Lint rules:
   - `max-lines` 400 warn / 600 error;
   - `complexity` 15;
   - `import/order`.
3. Write `docs/ops/REQUIRED-CHECKS.md`. The owner sets them in GitHub.

## Sessions 5a to 5g: Phases 1.1 to 1.3, split the big files (4 to 5 days)

| Session | File | Split |
|---|---|---|
| 5a | `src/lib/ledger.ts` (1,525) | `ledger/post.ts` (the only writer), `reverse.ts`, `queries.ts`, `tags.ts`, `books-check.ts`; `ledger.ts` re-exports the same names |
| 5b | `src/lib/stock.ts` (974), `src/lib/importers.ts` (955) | `stock/{receive,move,count,valuation}.ts`; `importers/{parties,items,bills,opening}.ts` |
| 5c | `admin/products/page.tsx` (1,499) | thin server page + `_components/` + `_actions.ts` + `_queries.ts` |
| 5d | `admin/settings/page.tsx` (1,464) | the same |
| 5e | `admin/khata/[retailerId]/page.tsx` (1,433) | the same |
| 5f | `admin/bank/page.tsx` (1,170), `admin/payments/page.tsx` (940) | the same |
| 5g | the other files over 800 lines | the same |

**Rules:**
- A move-only commit first: **the tests must pass with no edits**. Then a tidy commit.
- The books check must stay clean.
- Do a browser walk of each admin page.
- Carry each split to Deoshree straight after. A split there conflicts with Deoshree's own layer, so resolve it with the Deoshree layer kept.

**Done when:** no file over 400 lines; page files under 300.

## Session 6: Phases 1.7 and 1.8, rename `setu` in the code, coverage floors (1 day)

1. Rename the package name, logger names, docs, README and env prefixes (the old names stay as a fallback for one release).
2. **Keep** the database and table names, and the migrations.
3. Turn on Vitest coverage in CI. The floor is today's level; the target is 85% on `src/lib`.

**Done when:** `git grep -i setu` shows only migrations, the database name and the fallback. Renaming the GitHub repo is an owner task.

## Sessions 7 to 9: Phase 2.1, one codebase for VBiz and Deoshree (1.5 to 2 weeks; most valuable)

1. **Decision record first** (`docs/decisions/`): the tenant pack design.
2. **Session 7:**
   - list every difference between the copies with `git diff master deoshree/main --stat`, then by file;
   - sort them into: branding → pack; wording → pack; print layouts → pack; report columns → pack; client data and Marg → a private `deoshree-pack` folder or repo, outside VBiz; real feature drift → bring into VBiz.
3. **Session 8:**
   - a `TenantPack` model (logo, colours, wording keys, print templates, report column sets);
   - loader and admin screen;
   - Deoshree's pack as seed data in the private pack repo.
4. **Session 9:**
   - run Deoshree's tests (`tests/deoshree.test.ts`) against the VBiz build with the pack loaded;
   - write the cut-over steps.

   **Archiving the Deoshree copy is the owner's call** after a parallel run.

After this, the two-copies rule and `SYNC-QUEUE.md` end.

## Phase 2 sessions (the rest)

| Session | Roadmap | Work | Done when |
|---|---|---|---|
| 10–11 | 2.2 domains | `src/domains/{platform,catalogue,sales,delivery,money,books,stock,field,engage}` with one `index.ts` each; `eslint-plugin-boundaries`; the ledger only through `money` | Lint fails on a reach-in |
| 12 | 2.3 idempotency | An `Idempotency-Key` on order, collection, delivery and attendance writes; a key table storing the response | 3 retries, one effect |
| 13 | 2.5 outbox | An outbox table in the business transaction; a pg-boss sender | Kill the sender: nothing lost, nothing doubled |
| 14 | 2.6 heavy reports | Day book, year ledgers, GSTR files and the books check as jobs; materialised views for dashboards | p95 under 2 s in the load test |
| 15 | 2.7 API contract | OpenAPI from the zod schemas under `/api/v1`; a breaking-change check in CI | `openapi.json` in CI |
| 16–17 | 2.8 branch and godown scope | Extend the area scope; scope tests on every stock and dispatch route | Tests green |
| 18–22 | 2.4 offline field mode | Decision record (conflict rules); service worker cache; IndexedDB queue with idempotency keys; sync screen; server rules (price changed → re-confirm, credit crossed → hold) | 10 orders and 5 collections in airplane mode post once each |

## Phase 3 (product) sessions

- 3.1 SMS / WhatsApp sign-in: unstash the MSG91 work. DLT registration is owner waiting time.
- 3.3 GST file checks against the government offline tool.
- 3.7 Barcode and QR scanning.
- 3.8 Dot-matrix and thermal print layouts.
- 3.5 Android wrapper.

Each one is 1 to 3 sittings. 3.2 (e-invoice), 3.4 (Razorpay live) and 3.6 T1 (interest) wait on outside keys or the CA.

## Owner-only tasks

- **The deploy of T4 onward and custom roles** (0.1, the 7.3 checklist).
- `PLATFORM_SESSION_SECRET` on prod (0.2).
- Fix the nightly dump task, pg15 → pg16 (0.3).
- Required checks (0.6).
- The formatter decision.
- Rename the GitHub repo.
- Archive the Deoshree copy after the parallel run.
- Keys: GST service provider, Razorpay, MSG91 / DLT.
- Staging, monitoring, database isolation, pen test, wildcard certificate (Phase 4).
- Rewrite the decision-record drafts in your own words.

## Order and effort

| Sessions | Roughly | Code score |
|---|---|---|
| 1–4 | 3 days | 8.3 |
| 5–6 | 1 week | 9.2 |
| 7–9 | 2 weeks | 9.4 |
| 10–22 | 8 to 10 weeks | 9.7 (architecture 10) |
