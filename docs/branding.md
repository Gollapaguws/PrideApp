# Branding

- **App name:** PrideApp.Site
- **Public host:** https://prideapp.site
- **Hosting:** nginx on the VPS, TLS on port 8443, proxy to the Docker app on `127.0.0.1:3002`
- **Event context:** a Cape Town flagship launch for WorldPride 2028. PrideApp.Site is the app name.

The name in the code lives in `src/app/layout.tsx` (title and header) and in `package.json`.
The host lives in `.env` / `docker-compose.yml` (`NEXT_PUBLIC_SITE_URL`) and
`scripts/enable-public-host.sh`.

The certificate is for `prideapp.site` and `www.prideapp.site` and renews automatically with certbot. The old host `glimmertrail.refraktapps.com` redirects to `https://prideapp.site` with a 301.

## Mail

- Hostinger mailbox: `admin@prideapp.site` (checked with the Hostinger email MCP
  tool `account_current`). `notifications@prideapp.site` is an alias, not a
  mailbox.
- Hostinger SMTP rejects `From: notifications@prideapp.site` when the login is
  `admin@prideapp.site` (`553 Sender address rejected: not owned by user`).
  SMTP login as `notifications@prideapp.site` also fails (`535`). So the app
  sends as `PrideApp.Site <admin@prideapp.site>` with the `admin@prideapp.site`
  mailbox password.
- To send from `notifications@prideapp.site` directly, make it a real Hostinger
  mailbox (not only an alias) and put its password in `.env`.
- The Hostinger email MCP details are in `/root/.mcp.json` (token works, sent as
  `Authorization: Bearer ...`). The MCP can read and send mail from
  `admin@prideapp.site` only; it can not create mailboxes or aliases.

## Backup and restore

- `/usr/local/sbin/backup-cron.sh` (nightly 03:15, restic) now dumps
`prideapp-db-1` and includes the PrideApp compose, `.env`, schema and nginx
site in the snapshot.
- Restore test on 2026-12-17: took a dump from `prideapp-db-1`, loaded it into a
scratch `postgres:16-alpine` container, and got the same 33 tables and the same
row counts (User 1, Event 14, Listing 200, Guide 5, Session 5, Consent 6).
- The offsite restic upload currently fails with S3 Access Denied (IDrive e2
keys in `/etc/restic/env`), so no new offsite snapshots are made. This needs
new keys.

## Server limits and logs

- nginx limits `/admin` and `/api/admin` to 30 requests a minute per IP address,
  with a burst of 20 (`/etc/nginx/conf.d/glimmertrail-ratelimit.conf` and the
  site config). Over the limit returns HTTP 429. The app also has its own
  limits for sign-in links (5 per email, 20 per IP in 15 minutes) and for
  daily listing and event suggestions (5 a day).
- The app container writes JSON logs with rotation at 10 MB and keeps 3 files
  (`docker-compose.yml`). nginx logs rotate daily through the system logrotate.

## Stack updates

- Next.js upgraded from 15 to 16.5.2 (fixes the `next` and bundled `postcss`
  audit items). Build, typecheck and live smoke checks passed on 2026-12-17:
  home, directory, events, rooms, groups, guides, care, signin, sos, admin,
  event and listing pages, and the export API all responded as expected.
- The 4 high `npm audit` items in Prisma 6 tooling (`prisma`,
  `@prisma/config`, `deepmerge-ts`, `effect`) are fixed with npm overrides in
  `package.json`: `effect` 3.22.6 and `deepmerge-ts` 8.0.2. `npm audit` now
  reports 0 vulnerabilities. A Prisma 7 upgrade is not needed for this.
- After the override deploy (2026-12-17), the container entrypoint completed
  schema push and seed, health is 200, and home, directory, events, guides,
  rooms, signin, admin and a listing page returned 200.

## Landing page

- `/` is a new dark obsidian / warm chalk landing page with the Prism Pin logo:
  sticky header, hero with city/dates/category search and city chips, five-city
  grid, safe-spaces map preview with category filter, events strip with
  "Save to Trip", mobile app showcase with QR code, founding partners strip and
  a four-column footer with a Horizon gradient top line.
- Fonts: Plus Jakarta Sans (headings) and Inter (body) through `next/font`.
- Styles live in `src/app/landing.css` under `.lp`. Other pages keep the pastel
  design through `src/components/chrome-gate.tsx`, which hides the app header
  and footer only on `/`.
- Artwork: `public/landing/hero-cape-town.jpg`, `cape-town.jpg`, `berlin.jpg`,
  `sao-paulo.jpg`, `tokyo.jpg`, `bangkok.jpg` and `qr.png` (QR points to
  `https://prideapp.site`).

## Logo (latest)

- The logo is the Prism Pin: a rainbow-gradient map pin with a "P" cut-out,
  with the "PrideApp.Site" wordmark under it.
- Files: `public/logo-mark.png` (pin only, transparent, used in the header,
  phone mockup and map pins), `public/logo.png` (full pin and wordmark on
  transparent, for light backgrounds), `src/app/icon.png` and
  `src/app/apple-icon.png` (pin on a transparent square).

## Theme across the site

- `src/app/globals.css` now uses the front page palette for the whole app:
  obsidian `#0E0E14` ground, `#16161F` cards, chalk `#F8F7F4` text, magenta
  `#E62A76` buttons and tags, coral `#FF6B4A` tags, indigo `#3B28CC` trust
  colours, and the Horizon gradient on the header line and footer top line.
- Headings use Plus Jakarta Sans 800 and body text uses Inter, through the fonts
  loaded in `src/app/layout.tsx`.
- Inner pages share a sticky dark header with the Prism Pin logo and a magenta
  Sign in button, and a dark footer with a 2px Horizon line. The pastel plum
  tokens (`--plum`, `--cream`, `--pink`, `--cyan`) were remapped, so existing
  pages picked up the new look without per-page edits.

## One shared header and footer

- `src/components/site-chrome.tsx` holds `SiteHeader` and `SiteFooter`, used
  once in `src/app/layout.tsx` for every page, including the front page.
- The front page no longer has its own header or footer, and `ChromeGate` was
  removed. `landing.css` is imported in the layout so the shared chrome styles
  load on every page.
- Header links: Explore Cities (`/#cities`), Directory, Events, Rooms, Guides,
  Care, SOS and the magenta Get the App button (`/#app`). On screens up to
  920px a scrollable link row shows below the header.
- Footer has four columns (brand, Explore, Trust & safety, Get involved) and the
  horizon top line, plus the policy links when policies are published.

## Directory page design

- `src/app/directory/page.tsx` and `src/app/directory/directory.css` use a chalk
  top band with the title, a white pill search bar (text field, category
  select, magenta Search button) and scrollable filter pills.
- Below is an obsidian workspace: a 44% column of dark listing cards with trust
  pills, and a 56% sticky dark map. The map tiles use a CSS filter to match the
  dark theme. On screens up to 920px the map moves above the list.
- `TrustBadge` now uses solid pills: indigo for LGBTQ+-owned, teal for
  LGBTQ+-friendly, orange for Community supporter.

## Inner pages use the directory design

Every inner page now uses the same two-part layout as `/directory`: a warm chalk
top band (eyebrow, Plus Jakarta Sans 800 title, lead, white filter pills with
magenta active state) above an obsidian body with dark cards. Shared classes
live in `src/app/pages.css` (`.pg`, `.pg-band`, `.pg-container`, `.pg-pill`,
`.pg-body`, `.pg-card`, `.pg-info-grid`, `.pg-notice`, `.pg-note`, `.pg-prose`).
Pages: events (list, detail, submit), rooms (list, detail), groups (list,
detail), guides (list, detail), care, sos, policies (list, detail), sign-in,
welcome, account, admin, directory (detail, submit).
