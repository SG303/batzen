# Batzen

Personal macro budget app named Batzen (single user, self-hosted, German UI, CHF). See README.md for features. Runs behind Traefik in my home network. Public repo.

Follows the SG303 baseline v2 (`sgstack/global/AGENTS.md`,
`sgstack/baseline/tools.md`). If you cannot read those: work on a branch,
open a PR, merge only with green checks (squash); never commit secrets or
personal data; English for everything in the repo; talk to me in German.

## Commands

- Setup: `npm ci`
- Dev server: `npm run dev -- --host 0.0.0.0`
- Type check: `npm run check`
- Lint: `npm run lint` (ESLint with the JS, TypeScript and Svelte recommended rules)
- Unit and server tests: `npm test`
- End-to-end tests: `npm run test:e2e` (Playwright, Chromium)
- Docker smoke test: `scripts/docker-smoke.sh` (with `IMAGE=<tag> SKIP_BUILD=1` for an image that is already built)
- Release: `npm run release -- <major|minor|patch>` (see "Versioning" below)

## Conventions

- UI text is German (Swiss: "ss" instead of "ß", CHF formatted with `de-CH`, e.g. 1’240). Code, comments, commits: English.
- Amounts are stored as integers in Rappen; months as `'YYYY-MM'` strings.
- All budget math lives in `src/lib/domain.ts` (pure, shared client/server). Year figures are averages over the 12 months, so mid-year changes are weighted.
- Costs, incomes and asset balances are timelines (`item_versions`, `income_versions`, `asset_versions`, unique per owner + month). Saving a version for an existing month replaces it. A balance carries forward until the next entry; an `ended` version closes the asset and drops it from the check-in.
- Assets: pillar 3a and pension fund are tied up, everything else is freely available; only accounts (`account`) count as cash for the emergency fund (cash / monthly fixed + variable costs). See `ASSET_TYPES` in `src/lib/domain.ts`.
- Item notes: `item_versions.note` (max `ITEM_NOTE_MAX`) is free text per version, so it follows the timeline (provider changes keep their history). Shown under the item in `/posten` and in the version history, not in the overview or the snapshot. The check-in does not ask for it: a new version written by the check-in inherits the note in effect, an existing version of that month keeps its own, an `ended` version has none.
- Saving items can feed an asset (`items.asset_id`, saving items only, set null when the asset is deleted). The check-in asks for the contributions since the previous check-in for every linked, open asset that was part of that check-in (`contributionPrompts`), prefilled with the budget estimate. The confirmed amounts are stored only in the snapshot (`Snapshot.assets[].contributions` with the month of the previous check-in); market performance = balance change minus contributions (`checkInPerformance`). Contributions are never negative.
- Due dates and reserves: item versions have an optional `dueMonth` (1–12, null for monthly; the other months follow the interval), items a `reserve` flag (default on). The monthly set-aside sums every reserved item that is not monthly, with or without due month (`reservePlan`); the calendar and the target balance (`reserveTarget`) need the due month. Like `counted`, `reserve` is a view setting and not part of the snapshot; the calendar is shown for the year, not for a check-in.
- Planning (`/planen`): goals (`goals`) have a target, a due month and either an asset (progress = its balance) or an amount saved by hand. The pace is the saving items that feed the asset; otherwise the free saving (saving items without asset plus what is left over), which goals share in order of due month (`goalStatuses`). Market gains are not projected. Scenarios (`scenarios.changes`, JSON of `ScenarioChange`) change, scale, drop or add items and incomes of the current month's budget (`scenarioData`, `compareScenario`) and never write to the budget; at most one change per item or income. Changes to deleted or inactive entries are kept but have no effect.
- Each check-in stores a frozen `Snapshot` (JSON in `check_ins.snapshot`) plus a free-text note. The overview shows a snapshot via `?jahr=YYYY&stand=<checkInId>` and compares it with the previous check-in. Check-ins without a snapshot are rebuilt from the history. `Snapshot.assets` is optional: snapshots from before assets existed have none. Whether an income counts (`income_sources.counted`) is treated as a view setting and always uses the current value.
- Money is only ever rendered through `chf`, `chfExact` and `chfDelta` (`src/lib/money.ts`): they return `HIDDEN` in privacy mode (`src/lib/privacy.svelte.ts`, cookie `privacy`, set on the server in `hooks.server.ts` and applied in the root layout before anything renders). Never format amounts another way. Percentages stay visible.
- The year review (`/verlauf/[jahr]`) is made for printing: the app layout hides header and navigation with `print:hidden`, and `app.css` forces the light palette in `@media print`.
- Login: every route except `/anmelden`, `/einrichten` and `/api/health` requires a session (checked in `src/hooks.server.ts`; static files bypass hooks). Auth logic lives in `src/lib/server/auth.ts` (scrypt hashes, sessions as SHA-256 of the cookie token, 30 days sliding). All users share one budget, there are no roles. Password checks (login, and the own password that changing the password and adding or deleting users require) go through the in-memory throttle `takeAttempt`: counted before the hash is checked, per client address and per username, because behind a reverse proxy every client has the proxy's address. `scripts/reset-password.js` duplicates the hash format; keep both in sync.
- Health: `/api/health` (`src/routes/api/health`) answers `{status, version}` without a login, 503 when the database fails, never data or error details. The hook skips the session lookup for it, otherwise a broken database would answer 500.
- Security headers: the Content-Security-Policy is `csp` in `vite.config.ts` (scripts only with SvelteKit's nonce, inline styles allowed for style attributes); the other headers are `SECURITY_HEADERS` in `src/hooks.server.ts`.
- Session cookies set `Secure` only when the form post's Origin is https, because the app also runs over plain http in the home network.
- Settings: `src/lib/server/config.ts` reads and checks every environment variable once; nothing else reads `process.env` (except `scripts/`). `src/instrumentation.server.ts` loads it before the web server and stops the start on an invalid value. Messages name the setting and what is allowed, never the value. A new setting also goes into `.env.example` and, if it is meant for `.env`, into `environment` in `compose.yaml`.
- Log: only through `src/lib/server/log.ts` (UTC time, level, one line per event), without personal content. The line "Listening on …" comes from adapter-node and has no time.
- Backups: `src/lib/server/backup.ts` writes nightly `VACUUM INTO` copies to `BACKUP_DIR`, started from `init` in `src/hooks.server.ts`. JSON restore lives in `src/lib/server/restore.ts`; it must keep accepting every export format the app has ever produced (see the export route).
- Release pipeline: `.github/workflows/ci.yml` checks, tests, builds and smoke-tests the image (`scripts/docker-smoke.sh`, which starts the real `compose.yaml`). The job names `test` and `image` are required checks; keep them. The `release` job follows `release-image.yml` from sgstack: only a new version on `main` is published, as `ghcr.io/sg303/batzen:<version>` and `:<major.minor>`, built without cache; no `latest`, no `sha-` tags. Dependabot (`.github/dependabot.yml`) updates npm, the base image and actions; `dependabot-auto-merge.yml` merges non-major updates once the required checks pass. Merged updates reach the server only with a release (patch). Deploying and updating the server is done by the user. Keep the Node version in the Dockerfile and `ci.yml` in sync. The repository is public: no personal data in code, tests, sample data or commits.
- Versioning: Semantic Versioning, `package.json` `version` is the single source (injected at build as `__APP_VERSION__`, plus `__APP_COMMIT__` from the `COMMIT` build arg, shown in the footer of `(app)/+layout.svelte` via `src/lib/version.ts`). `CHANGELOG.md` follows Keep a Changelog, in English, written for users. **With every change:** a user-visible change (feature, behaviour, fix, security) adds a line under `## [Unreleased]`; refactoring, tests, CI and Dependabot updates do not. A feature or fix is released in its own pull request with `npm run release -- <major|minor|patch>` (`scripts/release.js`: moves Unreleased into a dated section, updates the links, bumps `package.json` and the lock file and pins the version as the default image tag in `compose.yaml`); commit the four files with the change. Feature = minor, fix = patch, incompatible change (export format, manual migration) = major; stay on 0.x until the user decides on 1.0.0. Never edit the version by hand, never reuse or move a tag. CI publishes the image, then creates tag `v<version>` and the GitHub release (notes from the changelog) on the first push of a new version to `main`; a failed run can be re-run. `src/lib/version.test.ts` fails if package.json, the lock file, the changelog and `compose.yaml` disagree.
- Container hardening *(fixed rule)*: `compose.yaml` runs with a read-only file system, `/tmp` as tmpfs, no capabilities and `no-new-privileges`. The app may only write to `/data` and `/backups`; never weaken this to make something work.
- Before migrations run on an existing database, `src/lib/server/db/pre-update.ts` copies it to `BACKUP_DIR` (without it to `backups` next to the database; `batzen-before-update-*.db`, newest 5 kept); startup fails if the copy fails.
- Tests: `npm test` (Vitest, `*.test.ts` next to the code). Server tests get a fresh in-memory database per file (`DATABASE_PATH=:memory:` in `vite.config.ts`).
- App pages live in the `(app)` route group (header, navigation, budget data); the login pages use `AuthShell.svelte` without navigation.
- Category colours are a CVD-validated palette (`--cat-1..8` in `src/app.css`); keep the slot order when changing values.
- Design: elegant minimalism, one accent (fir green) for "what is left" and primary actions. Use the frontend-design skill for UI work.

## SvelteKit 3 specifics

- Internal imports use the package.json `imports` alias with file extensions: `#lib/domain.ts`, `#lib/components/X.svelte`.
- adapter-node has no `ORIGIN` env anymore and assumes https without a proxy header. The built-in CSRF check is disabled (`csrf.trustedOrigins: ['*']`) and replaced by a protocol-agnostic origin check in `src/hooks.server.ts`.
- Tailwind may miss classes from files created while the dev server runs; restart `npm run dev` if new classes have no effect.

## Deviations from baseline

Approved on 2026-12-29. The entries marked *(fixed)* are exceptions from fixed rules of the app standard.

- app-standard, styling: Tailwind, because every page uses it.
- app-standard, database *(fixed)*: Drizzle and better-sqlite3 instead of the built-in driver and plain SQL, because they work and a rewrite brings nothing. Migrations are tracked in Drizzle's table instead of `user_version`, and all pending ones run in one transaction.
- app-standard, configuration: `DATABASE_PATH` instead of `DATA_DIR` and `BATZEN_TAG` with a default instead of `APP_VERSION`, so existing installations keep working.
- app-standard, backup *(fixed)*: `/backups` on its own volume with 30 copies instead of `/data/backups` with 14, because existing installations and `BACKUP_PATH` use it.
- app-standard, security headers *(fixed)*: inline styles stay allowed in the Content Security Policy, because charts position and colour elements with style attributes. Scripts stay strict.
- app-standard, language: German URLs, because bookmarks point to them.
- app-standard, folders: the browser tests are in `tests/` instead of `e2e/`.
