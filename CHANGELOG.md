# Changelog

All notable changes to Batzen are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), the version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). See "Versioning" in the README.

## [Unreleased]

## [0.6.2] - 2026-12-30

### Changed

- The app now copies the database before the first start of every new version, not only when the update changes the structure of the database. The newest 3 of these copies are kept in the backup folder; the nightly backups and the copies made before structural changes stay as they were.

## [0.6.1] - 2026-12-29

### Fixed

- Taking back the deletion of the last category also deleted categories that were added or changed in the meantime, for example on another device. The app now says that something has changed and leaves everything as it is.
- Taking back a deletion could leave a scenario with a category that no longer exists. This is now refused as well.

## [0.6.0] - 2026-12-29

### Added

- Other programs can read from Batzen with a key: what is left per month, the next bills and whether a check-in is due. Create and revoke keys under Settings > API-Schlüssel. A key cannot change anything and never sees your income, assets or notes. The README describes the addresses.

## [0.5.0] - 2026-12-29

### Changed

- **You have to log in once more after the update**, on every device, with the same username and password. Account and data stay as they are.
- You now stay logged in as long as you open the app at least every 90 days on a device, instead of 30.
- A new installation needs a one-time code from the server for the first account, so nobody else in the network can create it before you. It is in the file `setup-code` next to the database: `docker compose exec batzen cat /data/setup-code`. Existing installations are not affected.

### Added

- When your login has expired, you now log in over the open page and continue right there: a half finished check-in or an open form is kept and then saved once. Until now what you had typed was lost.
- "Andere Geräte abmelden" under Settings > Konto logs out every other device at once.

### Fixed

- A quick double click on a button such as "Posten erfassen" or "Check-in abschliessen" saved the entry twice. It is now saved once.
- With an expired login the export saved the login page as a file. It now asks for the login first.
- When a check-in note could not be saved, the app left the page and the text was gone. It now stays.

### Security

- If the password is changed or reset at the very moment someone logs in with the old one, the old one no longer gets in. The same goes for changing the password and adding or deleting users.
- The cookie of the login has its own name, so other apps on the same server address can no longer overwrite it.

## [0.4.0] - 2026-12-29

### Added

- The app now speaks English as well. Switch between "Deutsch" and "English" under Settings, on the phone also under "Mehr", and on the login page. The choice is kept per device. Without a choice nothing changes for you: a budget started in 2026 or earlier stays German; new ones follow the language of the browser.
- A new budget that is started in English gets English names for its first categories. Existing categories and everything else you entered stay as they are. The sample data keeps its German names.

### Changed

- Amounts may be typed with commas between thousands, as is common in English: `1,234.50` is read as 1234.50. Until now `1,234` was read as 1.23. `12,50` still means 12.50.

## [0.3.0] - 2026-12-29

### Added

- `/api/health` for monitoring: answers without a login with the status and the version, and with 503 when the database does not respond. The container health check uses it. Nothing to change on the server.
- `HOST_PORT` in `.env` sets the port on the server (default 3000, as before; needs the new `compose.yaml`).
- Deleting an entry no longer asks first but offers "Rückgängig", which brings it back exactly, with its whole history, notes and links. The offer stays until you use it, close it or go to another page. Loading sample data, restoring an export, deleting all data and deleting a user still ask.
- A short message confirms that something was saved.
- Every entry has its own address, so the back button closes it and links to it work.
- `.env.example` lists every setting with its allowed values. `BACKUP_HOUR` and `BACKUP_KEEP` can now be set in `.env` (needs the new `compose.yaml`).

### Changed

- New look on every page: one column with one large number and a lot of space. Each further subject is a line with its short answer and opens with one tap.
- On a PC there is a sidebar, and items, assets, goals and scenarios open beside the list. On the phone they open as a page of their own with the buttons at the bottom.
- The tab bar on the phone has five entries. History, planning and settings are under "Mehr", together with the switch for light and dark, which is at the bottom of the sidebar on a PC.
- In the overview, month or year is switched right at the number, and fixed costs, variable costs and saving stand below the colour band. The saving rate and what is not counted are folded below them. The year and the check-in to look at are behind the year at the top. "Wohin es fliesst" offers the list and the flow diagram: a new device starts with the list, a device that has used the app before keeps its view (the flow diagram, unless you chose the list). The share of your income is shown per category, no longer for every single item.
- The categories in the items list are folded. The note, your share and the original amount of an item show when you open it, where the new amount comes first and the details and the history are folded.
- The check-in hides the navigation while you go through the entries. On a PC, Enter confirms and Esc goes back.
- Before unsaved changes are lost the app now also asks for an unfinished amount in the history, the name and note of a scenario, the note of a check-in and a running check-in.
- Your own share is a number field and takes any whole percentage, e.g. 33 %, instead of steps of five.
- The app checks its settings at startup and **does not start with an invalid one**. Until now a wrong `BACKUP_HOUR` or `BACKUP_KEEP` was silently replaced by the default, and an unknown `TZ` by UTC. The log names the setting and what is allowed. Before updating, compare your settings with `.env.example`; `BACKUP_KEEP=0` is no longer allowed.
- An empty `BACKUP_HOUR` or `BACKUP_KEEP` now means the default instead of 0.
- Log lines start with the UTC time and the level (`INFO`, `WARN`, `ERROR`), one line per event.

### Fixed

- Saving the note of a check-in no longer leads to the check-in page.
- Backups are now checked completely, including the indexes (`integrity_check` instead of `quick_check`).
- Before an update changes the database, a copy is now always made. Without `BACKUP_DIR` it goes to the folder `backups` next to the database; until now there was none in that case.

### Security

- `compose.yaml` now runs the container hardened: read-only file system except for the data and backup folders, no special rights. To get it, copy the new `compose.yaml` to the server and run `docker compose up -d`; a new image alone does not change it. Data and backups stay where they are.

## [0.2.5] - 2026-12-29

### Changed

- Docker images are now published only for releases, as `<version>` (e.g. `0.3.0`) and `<major.minor>` (e.g. `0.3`, always the newest 0.3.x). The tag `latest` is no longer updated and there are no new `sha-…` tags; existing tags stay available. If your `.env` has `BATZEN_TAG=latest`, set a version instead, otherwise you get no more updates.
- Updated the libraries the app is built on, including SQLite (via better-sqlite3 13.2) and SvelteKit 3.5. No changes to features or stored data.

## [0.2.4] - 2026-11-15

### Changed

- `compose.yaml` now runs the release it belongs to instead of `latest`, so updates on the server only happen when you set a new version (`BATZEN_TAG` in `.env`). Set `BATZEN_TAG=latest` to keep following every change.

## [0.2.3] - 2026-11-03

### Fixed

- Switching directly between history entries now loads the selected entry's own amount, interval, share and note before saving.
- Categories used by scenarios can no longer be deleted, keeping JSON exports restorable.
- Savings goals now deduct budget deficits from unlinked savings instead of showing money that is not available.
- Historical check-ins and asset-only years remain accessible in the overview and year review, even without cost or income entries.

## [0.2.2] - 2026-11-03

### Fixed

- On phones, the "Zahlen pro Jahr" table in the history now fits the screen, so you no longer have to scroll sideways to see the figures.

## [0.2.1] - 2026-11-01

### Fixed

- The installed Android app no longer shows a green bar below the navigation; the system bar now matches the dark background. Chrome picks this up within a day or two, or after reinstalling the app.

## [0.2.0] - 2026-11-01

### Changed

- The monthly view of the overview no longer counts the 13th salary: income, free amount, saving rate and flow diagram show what is available month by month, and the 13th is listed as an extra line. The yearly view still includes it.

## [0.1.0] - 2026-10-28

First versioned release. The app already covered:

### Added

- Budget overview per month and year with costs, income, saving rate and a flow diagram
- Items and income as timelines, shared costs, due months with a reserve plan and bill calendar
- Item notes per version
- Assets with balance timelines, emergency fund and year-end totals
- Check-in with snapshots, contributions to linked assets and a reminder after six months of use
- Planning with savings goals and "what if" scenarios
- History with year comparison and a printable year review
- Login with several accounts, throttled password checks and security headers
- Nightly backups, copy before database updates, JSON export and restore
- Privacy mode, light and dark theme
- The current version at the bottom of every page

[Unreleased]: https://github.com/SG303/batzen/compare/v0.6.2...HEAD
[0.6.2]: https://github.com/SG303/batzen/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/SG303/batzen/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/SG303/batzen/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/SG303/batzen/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/SG303/batzen/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/SG303/batzen/compare/v0.2.5...v0.3.0
[0.2.5]: https://github.com/SG303/batzen/compare/v0.2.4...v0.2.5
[0.2.4]: https://github.com/SG303/batzen/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/SG303/batzen/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/SG303/batzen/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/SG303/batzen/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/SG303/batzen/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/SG303/batzen/releases/tag/v0.1.0
