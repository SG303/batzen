<p align="center"><img src="assets/icon.svg" alt="Batzen logo" width="160"></p>
<h1 align="center">Batzen</h1>
<p align="center"><b>A self-hosted budget app for the big picture</b></p>

![Batzen budget overview (sample data)](assets/screenshot.png)

<p align="center"><sub>The user interface speaks German and English (this picture: German).</sub></p>

> [!NOTE]
> Personal project, built with AI coding agents under my supervision. Review the code carefully before you use it.

## Table of Contents

- [Overview](#overview)
- [Stack](#stack)
- [Development](#development)
- [Deployment](#deployment)
- [Versioning](#versioning)
- [Automation](#automation)
- [API](#api)
- [Backups](#backups)
- [Status](#status)
- [License](#license)

## Overview

A personal, self-hosted budget app for the big picture. Instead of logging every transaction, you record recurring costs (rent, insurance, subscriptions, taxes), rough estimates for variable costs (groceries, train tickets) and your income. A short check-in a few times a year keeps the numbers current.

- **Overview**: what is left of your income as one number, per month or per year, with a band and the figures for fixed costs, variable costs and saving. Everything else opens with one tap: the categories as a list or a flow diagram (income → spending, saving, left over → categories and saving items), assets, bills and the comparison with last year. The saving rate is split into what you save on purpose (saving items) and what is simply left over
- **Items**: every cost and income keeps a history ("from March 2025: 2'560.–"), so changes and past years stay comparable
- **Shared costs**: record the total and your own share in percent (e.g. rent split with a partner)
- **Income**: salary incl. 13th month; bonus and expenses (Spesen) are tracked separately and not counted in the budget
- **Assets**: accounts, pillar 3a, pension fund, securities and crypto as balances (no transactions). Shows total, freely available and tied-up money, a split by type and provider, the emergency fund in months of spending, and the total at every year end (for the tax return)
- **Contributions and market**: link a saving item (e.g. pillar 3a) to the asset it feeds. The check-in asks how much you actually paid in since the last check-in (prefilled with the budget estimate) and splits the balance change into your contributions and the market
- **Bills over the year**: give quarterly, semiannual and yearly items an optional due month. The overview shows which bills fall due in which month, how much to set aside every month so none comes as a surprise, and how much should be set aside by now. Each item can be left out of the reserve
- **Item notes**: add a note to every amount of a cost, for example the provider of a mobile plan or what an insurance bundle includes. Notes follow the amount history, so after a change of provider the earlier notes stay with the earlier entries. They show when you open the item.
- **Planning**: savings goals with a target amount and date, measured on an asset's balance or an amount entered by hand, and checked against what you save each month. "What if" scenarios apply changes such as a smaller workload or a move to a copy of today's budget and compare both side by side; the budget itself stays untouched
- **History**: year-over-year chart, lifestyle check (does spending grow faster than income?), table per year, and a printable year review (income, spending, saving rate, assets, biggest changes, check-in notes) to print or save as PDF
- **Check-in**: a reminder in the overview and a dot in the navigation once the last check-in is five months old. Walk through all items and asset balances, confirm or change them, and confirm the contributions to linked assets; pick a past month to backfill earlier years
- **Backups**: a copy of the database every night, the last 30 are kept; JSON export and restore under Settings
- **Login**: on first start you create an account with a one-time code from the server; further accounts can be added under Settings. All accounts share the same budget. You stay logged in on a device as long as you open the app at least every 90 days; when the login has expired, you log in over the open page and nothing you typed is lost. Other devices can be logged out under Settings > Konto
- **API for other programs**: read-only, with a key per program (see [API](#api))
- **Undo**: deleting an entry offers "Rückgängig", which brings it back with its whole history and links
- **Privacy mode**: one tap on the eye at the top of the page hides every amount, e.g. when someone looks at your phone. Kept per device
- **German and English**: switch under Settings, on the phone under "More", and on the login page. Without a choice the app follows the browser; a budget started in 2026 or earlier, when there was only German, stays German. What you enter yourself, the addresses of the pages and the sample data are not translated
- Light and dark mode, made for phone and PC (entries open beside the list), installable as a home screen app

## Stack

SvelteKit 3 (Svelte 5, TypeScript), Tailwind CSS 4, SQLite via better-sqlite3 and Drizzle ORM, adapter-node. Charts are plain SVG.

## Development

```sh
npm install
npm run dev          # http://localhost:5173
npm run check        # type check
npm test             # unit tests (Vitest)
npx playwright install chromium  # once, for browser tests
npm run test:e2e     # browser regression tests (isolated in-memory database)
scripts/docker-smoke.sh  # builds the image, starts it with compose.yaml and checks it (own project and volumes)
```

The database lives in `data/batzen.db` (override with `DATABASE_PATH`). Before a migration changes it, a copy goes to `data/backups/` (or to `BACKUP_DIR` if set). Migrations in `drizzle/` run automatically on startup. Sample data can be loaded under Settings.

After changing `src/lib/server/db/schema.ts`:

```sh
npx drizzle-kit generate --name <change>
```

## Deployment

Every release is published as a Docker image to `ghcr.io/sg303/batzen` (tags `<version>` and `<major.minor>`, see [Versioning](#versioning)). Copy [`compose.yaml`](compose.yaml) to the server and run:

```sh
docker compose pull && docker compose up -d   # serves on port 3000, data in the volume "batzen-data"
```

To use another port on the server, put e.g. `HOST_PORT=8080` into a file `.env` next to `compose.yaml`. The container runs hardened: its file system is read-only except for `/data`, `/backups` and a temporary `/tmp`, and it has no special rights (`cap_drop`, `no-new-privileges`). If your `compose.yaml` is from 0.2.5 or older, copy the current one to get this; new images alone do not change it. Data and backups stay where they are.

`compose.yaml` runs the release it belongs to, so the server stays on that version until you change it. To update, put the new version, e.g. `BATZEN_TAG=0.3.0`, into a file `.env` next to `compose.yaml` (or copy the current `compose.yaml`) and run the same command again. The same way, `BATZEN_TAG=0.1.0` goes back to an earlier version, and `BATZEN_TAG=0.3` follows the newest 0.3.x. The old tags `latest` and `sha-<commit>` still exist but are no longer updated. Before the first start of another version, the app writes a copy of the database to `/backups` (see [Restore](#restore)): `batzen-before-update-<date>T<time>.db` if the update changes the structure of the database (the newest 5 are kept), otherwise `batzen-before-update-<date>T<time>-to-<version>.db` (the newest 3). Without the first kind of copy the app does not start; if the second kind fails, for example because the disk is full, it starts, writes an error to the log and tries again on the next start.

The app checks its settings at startup. With an invalid one it does not start, and `docker compose logs batzen` names the setting and what is allowed. All settings are listed in [`.env.example`](.env.example).

To build the image from a checkout instead: `docker compose -f compose.yaml -f compose.build.yaml up -d --build`.

On first start the app asks you to create an account. So that nobody else in the network can do it before you, this needs a one-time code from a file next to the database, which is deleted afterwards:

```sh
docker compose exec batzen cat /data/setup-code
```

The login keeps other people in your network out; it is not meant for the open internet. Run the app only inside a private network (e.g. Tailscale).

For monitoring, `GET /api/health` needs no login and answers `{"status":"ok","version":"1.2.3"}`, or status 503 when the database does not respond. The container health check uses it too.

Forgot your password? This sets a new random one and prints it:

```sh
docker compose exec batzen node scripts/reset-password.js <username>
# without Docker: node scripts/reset-password.js <username>
```

## Versioning

Batzen follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html) and keeps a [changelog](CHANGELOG.md) in the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format. The version is shown at the bottom of the sidebar and, on the phone, under "Mehr" (with the short commit hash of the image, e.g. `v0.1.0+abcdef1`).

- `package.json` is the single source of truth for the version. Version 0.x means the app is still evolving; bump to 1.0.0 once the data format and the export are considered stable.
- **MAJOR**: incompatible change (e.g. an export format that older versions cannot read, a manual migration step). **MINOR**: new feature. **PATCH**: bug fix or small improvement.
- Every user-visible change adds a line under `## [Unreleased]` in `CHANGELOG.md` (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`), written for users. Refactoring, tests, CI and automatic dependency updates stay out. For a patch release that only ships merged updates, add one line that says so.
- To release, run `npm run release -- <major|minor|patch>`. It moves `[Unreleased]` into a dated section, updates the compare links and bumps `package.json` and `package-lock.json` and sets the new version as the default image tag in `compose.yaml`. Commit the four files in the pull request that contains the change.
- When that pull request reaches `main`, CI publishes the image as `ghcr.io/sg303/batzen:<version>` and `:<major.minor>`, then creates the git tag `v<version>` and a GitHub release with the changelog section as notes. A version is released once; its git tag is never moved. If the run fails, re-run it.
- A test fails if `package.json`, `package-lock.json`, `CHANGELOG.md` and `compose.yaml` disagree about the current version.

## Automation

- **CI** (`.github/workflows/ci.yml`): every push and pull request runs the type check and the tests, builds the image and runs [`scripts/docker-smoke.sh`](scripts/docker-smoke.sh) with it (see [Development](#development)). On `main` a new version in `package.json` is released; without one nothing is published.
- **Dependabot** (`.github/dependabot.yml`): checks npm packages, the base image and the GitHub Actions every Sunday evening. Minor and patch updates are merged automatically once the required checks pass (`.github/workflows/dependabot-auto-merge.yml`). They reach the server with the next release. Major updates stay open as pull requests and need a manual look.

## API

Other programs, for example a dashboard, can read a little from Batzen. Create a key for each of them under Settings > API-Schlüssel; it is shown only once and can be revoked at any time.

```sh
curl -H "Authorization: Bearer batzen_..." https://batzen.example.com/api/v1/overview
```

| Address | Answer |
|---|---|
| `/api/v1/overview` | what is left per month |
| `/api/v1/bills?months=3` | the next bills that are not monthly: name, month, your share |
| `/api/v1/check-in` | whether a check-in is due |
| `/api/v1/openapi.json` | description of the API, also in [`docs/openapi.json`](docs/openapi.json) |

Amounts are in Rappen. A key cannot change anything and never sees income, assets, sums, notes or the account. A key ends when it is revoked or when the user who created it is deleted, not when the password changes. Use it only over HTTPS or Tailscale, because it can be read on the way otherwise.

Batzen stores only a hash of each key. If you restore an old backup, keys that were revoked since then are valid again: revoke them once more.

## Backups

Every night after 03:00 (Swiss time) the app writes a consistent copy of the database to `/backups/batzen-YYYY-MM-DD.db` and keeps the newest 30. Under Settings > Daten you see when the last backup ran, whether it failed, and can start one by hand ("Jetzt sichern"). A backup contains everything, including accounts and passwords.

Without further setup the backups go to the Docker volume `batzen-backups` on the same machine. To keep them on a second device, pick one of these:

- **NAS**: mount a NAS share on the server (e.g. at `/mnt/nas/batzen`), make it writable for user ID 1000 (`sudo chown 1000:1000 /mnt/nas/batzen`, or `uid=1000` in the mount options), then put `BACKUP_PATH=/mnt/nas/batzen` into a file `.env` next to `compose.yaml` and run `docker compose up -d`.
- **Proxmox Backup Server**: keep the default volume and back up the whole VM with PBS. The nightly files are complete copies, so they are safe to restore even if the live database was being written during the VM backup.

`BACKUP_HOUR` (0 to 23, default 3) and `BACKUP_KEEP` (1 or more, default 30) in `.env` change when the backup runs and how many are kept. [`.env.example`](.env.example) lists every setting with its allowed values.

### Restore

**From a JSON export** (budget data only, accounts stay as they are): Settings > Daten > "Exportdatei wählen" > "Wiederherstellen".

**From a nightly backup** (everything, including accounts):

```sh
docker compose exec batzen ls /backups          # pick a file
docker compose stop batzen
docker compose run --rm --no-deps batzen sh -c 'cp /backups/batzen-2026-10-27.db /data/batzen.db && rm -f /data/batzen.db-wal /data/batzen.db-shm'
docker compose start batzen
```

**After an update that went wrong**: pin the previous image first (e.g. `BATZEN_TAG=0.2.4` in `.env`, see [Deployment](#deployment)), otherwise the new version migrates the database again on start. Then restore the copy from before the update with the commands above, using `batzen-before-update-….db` instead of the nightly file.

## Status

Personal project, built with AI coding agents under my supervision. There is
no support and no stability guarantee; review the code carefully before you
rely on it. See [LICENSE](LICENSE) for the warranty terms.

## License

MIT, see [LICENSE](LICENSE).
