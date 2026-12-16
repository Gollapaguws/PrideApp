# GlimmerTrail build map

This page maps the two documents in this folder to what the code does today.
It is the honest state, not a plan that sounds finished.

- `Technology Plan for Pride 2027-2028.pdf` — the narrow v1: calendar, RSVP,
  moderated rooms, profiles, POPIA consent, admin tooling.
- `WorldPride_Full_App_Architecture_and_Financial_Options.pptx` — the wider
  WorldPride 2028 concept: 13-category directory, SOS, Pride Pass, fees.

## Stack used here

The 2027 plan names Supabase and Vercel. This build keeps:

- Next.js 15 (App Router) + TypeScript + Tailwind 4, one responsive codebase.
- Postgres 16 + Prisma 6 on the VPS, in Docker Compose.
- Mail over SMTP for sign-in links (already working).
- No payment rails, no native store builds.

Reason: the code and data already run here, and moving to another host would
cost weeks without making the safety features better.

## Done

| Area | State |
| --- | --- |
| Sign-in | Passwordless email link, single use, 30-day session |
| Directory | 13 categories, 200 sample listings, trust labels, search, map |
| SOS | Cape Town numbers in the database, offline page, trusted contacts |
| Admin | Listings and users, trust changes, verification checks, audit rows |
| Calendar | `/events` with type and access filters, `/events/[slug]` detail |
| RSVP | Going / interested / cancelled, private by default, counts only |
| Profiles | Handle, pronouns, bio, suburb, privacy settings at `/welcome` and `/account` |
| Consent | Append-only rows with policy version and source, history shown in app |
| Age | 18+ attestation at signup; the dating gate needs a separate admin check |
| Deletion | Self-service, clears public surfaces at once and ends sessions |
| Rooms | `/rooms` and `/rooms/[slug]`: member cap, slow mode, hourly cap, no DMs, remove own message; admin remove writes an audit row |
| Reports | Report a message in a room; reports go to the admin queue only, duplicates blocked |
| Blocks | Block a message author; hides each side's messages from the other; undo in `/account` |
| Moderation | `/admin?tab=reports` queue: review, resolve, dismiss with a note, remove message, mute (1h/24h/7d) or suspend a user; audit and moderation rows written |
| Room admin | `/admin?tab=rooms`: create, edit and archive rooms without touching the database; status OPEN, READ_ONLY or CLOSED (archived, hidden from the public list, rows kept); slug stays fixed after create; every change needs a reason and writes an audit row |

## Not built yet

1. Push notifications (service worker exists for offline SOS only).
2. Event admin: create, edit and bulk import without touching the database.
3. Privacy policy, PAIA manual and the other POPIA documents (drafts only).
4. Guides and the care resource list with named sources.

## Rules that stay true in code

- Verification can never be bought; a passed check is needed before a label.
- No fee for emergency help and no adverts on the SOS page.
- Adult-only dating, and the check runs on the server.
- Attendance counts are totals; the app never shows who is going.
- Consent is explicit, unbundled and never pre-ticked.
- Sample data is labelled as sample data on every screen.
