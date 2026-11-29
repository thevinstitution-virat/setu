# VBiz Pro: roadmap to a 10/10 rating

Written 27 Nov 2026 from the code on `master` (4c609d1) at `H:\Apps\VBiz Pro`. The trade-billing work in `H:\Apps\vbiz-trade-wt` (`feat/trade-billing`) and the Deoshree copy were read from their handoff notes.

## Where it stands

| Area | Now | Target | What decides it |
|---|---|---|---|
| Complexity | 8.5 | 9 | Already high. Grows with offline mode and branches. |
| Features | 8.5 | 10 | SMS sign-in, offline mode, real e-invoice, branches and godowns, Android app |
| Problem solved | 8 | 9 | Fixed by the market. Proof from Deoshree raises it. |
| Against competitors | 6 | 8 | Only customers, case studies and support move this. Code cannot. |
| Viability | 7 | 9 | First paying pilot, pricing, a second and third customer |
| Code quality | 8 | 10 | Phases 1 and 2 below |
| Architecture | 8 | 10 | Phase 3 below |

The code can honestly reach 10, and architecture can too. The market and viability scores move only with paying customers; their steps are in Phase 7.

## What is holding the code and architecture scores down

1. **Large files.** These are hard to review and easy to break:

   | File | Lines |
   |---|---|
   | `src/lib/ledger.ts` | 1,525 |
   | `src/app/admin/products/page.tsx` | 1,499 |
   | `src/app/admin/settings/page.tsx` | 1,464 |
   | `src/app/admin/khata/[retailerId]/page.tsx` | 1,433 |
   | `src/app/admin/bank/page.tsx` | 1,170 |
   | `src/lib/stock.ts` | 974 |
   | `src/lib/importers.ts` | 955 |
   | `src/app/admin/payments/page.tsx` | 940 |

   Sixteen files are over 800 lines.
2. **Two copies of the product.** VBiz Pro and the Deoshree copy get every feature through `git format-patch` and `git am`. Every change is made twice, and the copies drift.
3. **Tests share one demo business.** Different pairs of files fail at random in a full run (analytics, gst-check, landed-cost).
4. **Finished work is not live.** T4 onward (16 commits, 14 migrations) and custom roles (27 Nov) are local only. So is the SMS sign-in work: half-built MSG91 code, stashed.
5. **No offline mode.** Field staff lose work in weak signal.
6. **One server.** No staging, no failover, and the app's own nightly dump was broken (pg15 vs pg16).
7. **Old names inside the code.** The code still says `setu` and "Seller's Setu" in many places: the package, database, docs and repo name.
8. **No code formatter.** Owner rule: no formatter on existing files. Line endings are a CRLF mix.
9. **Unproven outside connections.** The GST e-invoice code has never run against the real portal. GSTR-1 and 3B file keys came from unofficial sources. Razorpay has no live keys.
10. **No outside penetration test or load test yet.**

---

## Phase 0: hours (do first)

| # | Task | Where | Done when | Effort |
|---|---|---|---|---|
| 0.1 | Get your go, then deploy T4 onward and custom roles. Follow the 7.3 checklist in `VBIZ-PRO-FULL-CONTEXT.md`: dump, restore drill, fast-forward, `golive:check`. | worktree → `master` | Coolify healthy, 14 migrations applied, books check clean on live | 3 to 4 h |
| 0.2 | Set `PLATFORM_SESSION_SECRET` in prod (security review open item). | Coolify env | `golive:check` passes the secret check | 15 min |
| 0.3 | Fix the app's nightly dump task (pg15 → pg16 client). | Coolify task | One successful dump file and a test restore | 1 h |
| 0.4 | Replace the 16 `console.log` in `src/jobs/handlers.ts` with the app logger, with job id and tenant id in each line. | `src/jobs/handlers.ts` | No `console.log` left in `src/` | 1 h |
| 0.5 | Remove the 10 remaining `any`, mostly API routes and `src/lib/cart-api.ts`. | listed files | Lint rule `no-explicit-any` set to error | 1 to 2 h |
| 0.6 | Make CI a required check on `master` in GitHub branch protection. Today it runs but nothing blocks a push. | GitHub settings | Direct push to `master` blocked; merges need a green CI | 15 min |

## Phase 1: days (code hygiene)

| # | Task | Detail | Done when | Effort |
|---|---|---|---|---|
| 1.1 | Split `ledger.ts` | Make `ledger/post.ts` (the only writer), `ledger/reverse.ts`, `ledger/queries.ts`, `ledger/tags.ts`, `ledger/books-check.ts`. Keep the public functions identical. | No file over 400 lines; all tests green without edits | 1 day |
| 1.2 | Split the big admin pages | Each page becomes a thin server component, `_components/` for the parts, `_actions.ts` for server actions, `_queries.ts` for reads. Start with products, settings, khata, bank, payments. | Each page file under 300 lines | 2 to 3 days |
| 1.3 | Split `stock.ts` and `importers.ts` | `stock/{receive,move,count,valuation}.ts`; `importers/{parties,items,bills,opening}.ts`, each with its own preview and validation | No file over 400 lines | 1 day |
| 1.4 | Tests that never share data | Each test file creates its own tenant in `beforeAll` and drops it in `afterAll` (or runs inside a transaction that rolls back). Remove "give each test its own past month". | 5 full parallel runs in a row are green | 2 days |
| 1.5 | One formatter, once | Add Prettier and `.editorconfig` (LF). Do one formatting-only commit, listed in `.git-blame-ignore-revs` so blame skips it. Then a format check in CI. This replaces the "no formatter" rule, so decide it first. | CI fails on unformatted code | 2 h + your decision |
| 1.6 | Lint rules that keep it clean | `no-explicit-any`, `no-console` (except scripts), `max-lines` 400 (warn) / 600 (error), `complexity` 15, import order | Lint clean with the rules on | 0.5 day |
| 1.7 | Rename `setu` to VBiz in the code | Package name, logger names, docs, env var prefixes (with a fallback for old names), the README. Keep database and table names: renaming them is risky for no gain. Rename the GitHub repo; old URLs redirect. | `git grep -i setu` shows only migrations and the DB name | 1 day |
| 1.8 | Test coverage report | Vitest coverage in CI, floors set at today's numbers, so coverage can only go up. Target 85% lines on `src/lib`. | Coverage badge; CI fails below the floor | 0.5 day |

## Phase 2: weeks (architecture)

| # | Task | Detail | Done when | Effort |
|---|---|---|---|---|
| 2.1 | **One codebase for VBiz and Deoshree** | Move every Deoshree difference into data: a **tenant pack** (logo, colours, wording, print layouts, report columns) stored per tenant, plus the per-tenant settings that already exist. Client data imports stay as scripts in a private `deoshree-pack` folder or repo that never enters VBiz. Then archive the Deoshree copy. | Deoshree runs on the VBiz build with its pack loaded; `tests/deoshree.test.ts` passes against VBiz | 1.5 to 2 weeks |
| 2.2 | Domain modules with enforced borders | Folders `src/domains/{platform,catalogue,sales,delivery,money,books,stock,field,engage}`. Each has an `index.ts` as its only public door. Enforce with `eslint-plugin-boundaries`: no domain imports another's insides. The ledger is reachable only through `money`. | Lint fails on a cross-domain import | 1 to 1.5 weeks |
| 2.3 | Idempotent writes | Every write from a phone (order, collection, delivery, attendance) takes an `Idempotency-Key`. A table stores the key and the response, so a retry never double-posts. | A test retries each write 3 times: one effect only | 3 days |
| 2.4 | **Offline mode for field staff** | Service worker caches the catalogue, beat list and shop khata. IndexedDB holds a queue of writes with idempotency keys. A sync screen shows pending, sent and failed items. Server-side conflict rules: price changed → re-confirm; credit limit crossed → hold for approval. | A salesman takes 10 orders and 5 collections in airplane mode, reconnects, and all post exactly once | 3 to 4 weeks |
| 2.5 | Outbox for messages | Notifications (WhatsApp, SMS, push, email) are written to an `outbox` table in the same transaction as the business change. pg-boss sends them. A failed send never rolls back a sale. | Kill the sender mid-run: no message is lost or sent twice | 3 days |
| 2.6 | Heavy reports off the request | Day book, year-long ledgers, GSTR files and the books check run as pg-boss jobs. The screen shows "preparing", then a download. Add materialised views for dashboards, refreshed by job. | No request over 2 s at p95 in the load test | 1 week |
| 2.7 | A written API contract | An OpenAPI file generated from the zod schemas for the routes the phone app and partners use. Version them under `/api/v1`. | `openapi.json` in CI; a breaking change fails a check | 3 days |
| 2.8 | Branch and godown scopes | Extend the area-scope design to branch and godown. A user limited to one godown sees and moves only its stock. | Scope tests for every stock and dispatch route | 1 week |

## Phase 3: product gaps (features buyers ask about)

| # | Task | Detail | Effort |
|---|---|---|---|
| 3.1 | SMS and WhatsApp sign-in | Finish the stashed MSG91 work, or switch to WhatsApp OTP. DLT registration for the SMS templates (1 to 3 weeks of waiting, not work). Keep email and Google. | 2 days of code |
| 3.2 | Real e-invoice and e-way bill | Choose a GST service provider, get sandbox keys, and run the existing code against it. Store the IRN and QR, and handle cancellation inside 24 hours. | 1 week |
| 3.3 | Check the GST file formats | Test the GSTR-1 and 3B upload files in the government's offline tool. Fix the key names. Record the tool version in a test fixture. | 2 days |
| 3.4 | Razorpay live | Live keys, webhook signature, auto-reconciliation against invoices, refunds | 2 days |
| 3.5 | Android wrapper | A thin Android shell (Capacitor or a TWA) for background location, reliable push and the camera. Publish on Play. | 1 week |
| 3.6 | Finish the trade steps | T1 interest (after the CA answers), T10 second firm and series, T9 cheque printing per bank, G10 2A/2B download through the provider | 2 to 3 weeks |
| 3.7 | Barcode and QR scanning | At the godown, van loading and returns | 1 week |
| 3.8 | Print layouts | Dot-matrix and thermal templates for counters | 3 days |

## Phase 4: proof and operations

| # | Task | Detail | Done when |
|---|---|---|---|
| 4.1 | Load test | Plan 9.2 in the full-context file: 1,500 shops, 50 staff, 3,000 products, 12 months of history, the 7 to 12 AM rush. Use k6 or the existing `setu_load` recipe. | p95 under 1.5 s on the catalogue; books check under 60 s; report written |
| 4.2 | Staging | A second Coolify app on a staging database restored nightly from an anonymised copy of prod. Every deploy goes to staging first. | One release shipped through staging |
| 4.3 | Monitoring | Error tracker (GlitchTip is already on the server), uptime checks (Kuma exists), slow-query log, pg-boss queue depth alert, disk alert | Alert reaches your phone in a test |
| 4.4 | Separate the database | Move VBiz's Postgres off the shared server, or give it fixed CPU and memory limits, so another product cannot starve it | Measured in the load test |
| 4.5 | Outside penetration test | CERT-In empanelled auditor; fix findings; keep the report for customers | Clean retest report |
| 4.6 | Restore drill each month | Script-driven restore into a scratch database, plus a books check on it | A log entry each month |
| 4.7 | Wildcard certificate | For white-label sub-domains | New tenant domains get HTTPS with no manual step |

## Phase 5: the engineering record (shows your decisions)

This phase makes it plain who decided what. It is about how a reviewer or buyer reads the project, and it is honest.

| # | Task | Detail |
|---|---|---|
| 5.1 | Decision records | `docs/decisions/NNNN-title.md`, one page each, written in your words: context, the choice, the options turned down, the consequences. Start with the 12 big ones: paise integers, append-only ledger, row-level security, the books check, settings off by default, one ledger for trade and books, pg-boss over Redis, the modular monolith, case-wise purchases, one sign-in, offline design, tenant packs. |
| 5.2 | Comments say why, briefly | Long narrative comments become one or two lines on *why*. The history of a decision moves to its decision record. |
| 5.3 | Small commits and pull requests | Conventional commit messages (`feat(books): …`). Every change goes through a pull request with a short description and your review, even when you are the only reviewer. A `CODEOWNERS` file names you. |
| 5.4 | Release notes | `CHANGELOG.md` per release, in customer language |
| 5.5 | Contributor guide | `CONTRIBUTING.md`: how to run it, the rules (money, ledger, tenancy, settings), the definition of done |
| 5.6 | Commit trailers | Whether new commits carry a co-author line is your setting to choose. Do **not** rewrite past history to remove them. In due diligence, describe the project as designed and owned by you and built with AI assistance. The decision records are your proof of the design work. |

## Phase 6: score check

| After phase | Code | Architecture |
|---|---|---|
| 0 | 8.3 | 8 |
| 1 | 9.2 | 8.3 |
| 2 | 9.5 | 9.6 |
| 4 | 9.7 | 10 |
| 5 | 10 | 10 |

## Phase 7: business items (outside the code)

- Deoshree cut-over on the dates already suggested (billing 1 Jan, purchases 1 Feb, full books 1 Apr 2027). Write a case study with their numbers: leakage stopped, days saved.
- A pricing page with three plans and a books add-on. Annual billing.
- A support desk and SLA, an onboarding checklist, and Hindi training videos (the 6-minute guide exists).
- Two more distributors in the Mau / Gorakhpur / Varanasi belt within 6 months; then a reseller model through accountants.

## Definition of done for every task

Tests added and the whole suite green; the books check clean; `tsc`, lint and build clean; a browser check at desktop and phone width; a decision record if a choice was made; a short entry in `CHANGELOG.md`.
