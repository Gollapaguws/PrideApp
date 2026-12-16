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
| Age check | `/account#adult-check`: separate `age_check` consent, three live selfie frames after a random prompt, plus a photo of an ID document (front, back optional); admin reviews at `/admin?tab=age-checks` and confirms live selfie, ID photo match, date of birth 18+, and ID valid; pass sets `ageVerifiedAt`; photos live on a private volume, are served only to an admin with `no-store`, each view writes an audit row, and files are deleted when the decision is saved; ID number and date of birth are never stored; 3 tries a day; an admin cannot review their own check |
| Restricted rooms | A room can be marked age-restricted by an admin; entry needs a passed identity check (`canEnterRoom` on the room page, message read and write, join and delete), not only the signup attestation; clearing the age check locks the user out at once |
| Deletion | Self-service, clears public surfaces at once and ends sessions |
| Rooms | `/rooms` and `/rooms/[slug]`: member cap, slow mode, hourly cap, no DMs, remove own message; admin remove writes an audit row |
| Reports | Report a message in a room; reports go to the admin queue only, duplicates blocked |
| Blocks | Block a message author; hides each side's messages from the other; undo in `/account` |
| Moderation | `/admin?tab=reports` queue: review, resolve, dismiss with a note, remove message, mute (1h/24h/7d) or suspend a user; audit and moderation rows written |
| Room admin | `/admin?tab=rooms`: create, edit and archive rooms without touching the database; status OPEN, READ_ONLY or CLOSED (archived, hidden from the public list, rows kept); slug stays fixed after create; every change needs a reason and writes an audit row |
| Event admin | `/admin?tab=events`: create, edit, draft/publish and bulk import events from CSV or JSON without touching the database; slug stays fixed after create; the app never sells tickets (FREE or EXTERNAL ticket link only); import uses the same checks as the create form, skips bad rows with the row number, updates events by slug, and never overwrites a sample event; every change needs a reason and writes an audit row |

## Not built yet

1. Push notifications (service worker exists for offline SOS only).
2. Privacy policy, PAIA manual and the other POPIA documents (drafts only).
3. Guides and the care resource list with named sources.

## Rules that stay true in code

- Verification can never be bought; a passed check is needed before a label.
- No fee for emergency help and no adverts on the SOS page.
- Adult-only dating, and the check runs on the server.
- An ID document is collected only for the age check and only with its own consent. It is never stored in the database, only the decision stays, and the photos are deleted after the decision.
- Attendance counts are totals; the app never shows who is going.
- Consent is explicit, unbundled and never pre-ticked.
- Sample data is labelled as sample data on every screen.
