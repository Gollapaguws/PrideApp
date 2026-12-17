# PrideApp.Site build map

This page maps the two documents in this folder to what the code does today.
It is the honest state, not a plan that sounds finished.

- `Technology Plan for Pride 2027-2028.pdf` — the narrow v1: calendar, RSVP,
  moderated rooms, profiles, POPIA consent, admin tooling.
- `WorldPride_Full_App_Architecture_and_Financial_Options.pptx` — the wider
  WorldPride 2028 concept: 13-category directory, SOS, Pride Pass, fees.

## Stack used here

The 2027 plan names Supabase and Vercel. This build keeps:

- Next.js 16 (App Router) + TypeScript + Tailwind 4, one responsive codebase.
- Postgres 16 + Prisma 6 on the VPS, in Docker Compose.
- Mail over SMTP for sign-in links (already working).
- No payment rails, no native store builds.

Reason: the code and data already run here, and moving to another host would
cost weeks without making the safety features better.

## Done

| Area | State |
| --- | --- |
| Sign-in | Passwordless email link, single use, 30-day session; link requests are limited to 5 per email and 20 per IP address in 15 minutes (HTTP 429 over the limit) |
| Directory | 13 categories, 200 sample listings, trust labels, search, map |
| SOS | Cape Town numbers in the database, offline page, trusted contacts; the SOS page shows "Checked on DATE" for each number an admin confirmed after a real call, and "Not yet checked" with a warning note for the rest; `/admin?tab=sos` edits label, number, kind, source and visibility, and has an "I phoned this number today" tick that sets the check date and admin; every change needs a reason and writes an audit row (`sos.verify` / `sos.update`) |
| Listing submission | `/directory/submit`: a signed-in person who confirmed 18+ suggests a listing (name, category, optional description, address, phone, website) and may claim a trust label with a proof link or note; the listing starts `UNVERIFIED`, is a daily cap of 5 per person, is hidden from the public directory until an admin gives a public label, a claim adds a `PENDING` verification row that shows in `/admin` listings with the proof and submitter email, and each submission writes a `listing.submitted` audit row; your own submissions show in `/account` under "My suggestions" with their review state; an admin can edit listing details in `/admin` listings (name, category, description, address, phone, website; slug stays fixed; reason needed; `listing.update` audit row); when an admin sets a public label, `REJECTED` or `SUSPENDED` on a suggested listing, the submitter gets one short email when an active email exists (no admin reason in the mail) |
| Admin | Tabs: Overview (counts that need attention: suggested listings and events, open reports, age checks waiting, proof waiting, SOS numbers to check; latest admin actions), Listings and users, Reports, Rooms, Groups, SOS numbers, Events, Guides, Care, Age checks, and an Audit log tab (newest first, 25 per page, search by action, entity, entity id or actor id, actor email shown, before and after JSON in a fold-out); `/admin` opens on Overview; trust changes, verification checks and every change here writes an audit row |
| Calendar | `/events` with type and access filters, `/events/[slug]` detail |
| RSVP | Going / interested / cancelled, private by default, counts only |
| Profiles | Handle, pronouns, bio, suburb, privacy settings at `/welcome` and `/account` |
| Consent | Append-only rows with policy version and source, history shown in app |
| Age | 18+ attestation at signup; the dating gate needs a separate admin check |
| Age check | `/account#adult-check`: separate `age_check` consent, three live selfie frames after a random prompt, plus a photo of an ID document (front, back optional); admin reviews at `/admin?tab=age-checks` and confirms live selfie, ID photo match, date of birth 18+, and ID valid; pass sets `ageVerifiedAt`; photos live on a private volume, are served only to an admin with `no-store`, each view writes an audit row, and files are deleted when the decision is saved; ID number and date of birth are never stored; 3 tries a day; an admin cannot review their own check |
| Restricted rooms | A room can be marked age-restricted by an admin; entry needs a passed identity check (`canEnterRoom` on the room page, message read and write, join and delete), not only the signup attestation; clearing the age check locks the user out at once |
| Deletion | Self-service, clears public surfaces at once and ends sessions |
| Data export | `GET /api/account/export` and a "Download my data" button in More: signed-in user gets a JSON copy of their own data (account, profile, consents, trusted contacts, RSVPs, group and room memberships, own room messages with removed ones shown as `[removed]`, blocks, reports filed, age check decisions, push endpoints); never includes session tokens, push keys, ID photos or other people's rows; writes a `user.data_export` audit row |
| Groups | `/groups` and `/groups/[slug]`: one group per seeded country (South Africa, United Kingdom, Germany, United States); join or leave from the group page needs sign-in and the 18+ attestation; total member count only, no member list; no group chat in the pilot (links to Rooms); `/admin?tab=groups` creates and edits groups without touching the database: country and slug stay fixed after create, state is open, readonly (no new joins) or closed (hidden), every change needs a reason and writes an audit row |
| Verification expiry | A passed check can carry a `validUntil` date (set in the admin check form); `POST /api/cron/verifications` with the cron secret (server cron at 04:10, `/etc/cron.d/prideapp-verifications`) drops a labelled listing to `UNVERIFIED` when its last valid passed check has ended, writes a `listing.verification_expired` audit row and a `trust.expired` moderation row with no actor, and emails the listing owner for a new check when an active owner email exists; labels with no passed check on file are left alone |
| Rooms | `/rooms` and `/rooms/[slug]`: member cap, slow mode, hourly cap, no DMs, remove own message; admin remove writes an audit row |
| Reports | Report a message in a room, a person, a public listing or a public event; reports go to the admin queue only, duplicates blocked; the queue shows the listing or event name and link, gives "Suspend listing" and "Unpublish event" quick actions on an open report (same routes, reason rule and audit rows as the Listings and Events tabs), and closing a report writes a moderation row with the matching target type |
| Blocks | Block a message author; hides each side's messages from the other; undo in `/account` |
| Moderation | `/admin?tab=reports` queue: review, resolve, dismiss with a note, remove message, mute (1h/24h/7d) or suspend a user; audit and moderation rows written |
| Moderation runbook | `docs/moderation-runbook.md`: internal guide for admins on reports, trust labels and checks, age checks, accounts, rooms and groups, SOS and care entries, sample data, incidents and what not to do |
| Room admin | `/admin?tab=rooms`: create, edit and archive rooms without touching the database; status OPEN, READ_ONLY or CLOSED (archived, hidden from the public list, rows kept); slug stays fixed after create; every change needs a reason and writes an audit row |
| Event submission | `/events/submit` (link on the Events page): a signed-in person who confirmed 18+ suggests an event using the same checks as the admin form; the slug is made on the server and the event is always saved as a draft, never a sample, so it stays off the calendar until an admin reviews and publishes it; the app never sells tickets (FREE or EXTERNAL link only); a person can suggest 5 events a day; each submission writes an `event.submitted` audit row; your own suggestions show in `/account` under "My suggestions" with their review state; when an admin publishes a suggested event or moves it back to draft, the organiser gets one short email when an active email exists (no admin reason in the mail) |
| Event admin | `/admin?tab=events`: create, edit, draft/publish and bulk import events from CSV or JSON without touching the database; slug stays fixed after create; the app never sells tickets (FREE or EXTERNAL ticket link only); import uses the same checks as the create form, skips bad rows with the row number, updates events by slug, and never overwrites a sample event; every change needs a reason and writes an audit row |
| Guides | `/guides` and `/guides/[slug]`: short guides, draft or published, optional named source; `/admin?tab=guides` creates and edits them without touching the database; slug stays fixed after create; every change needs a reason and writes an audit row; 5 sample guides are labelled Sample on every screen and in admin |
| Care resources | `/care`: 10–15 entries target, each with a named source, a source link when there is one, and the date it was last checked; grouped by type (crisis line, mental health, sexual health, clinic, legal, shelter, community, other); no claim of vetting or endorsement; `/admin?tab=care` creates and edits entries, and requires a source name, a check date and at least one contact method; every change needs a reason and writes an audit row; sample entries are labelled Sample |
| POPIA drafts | `docs/popia/`: draft privacy policy, PAIA section 51 manual, Information Officer registration guide, processor register, retention schedule and security safeguards description, written to match the code; marked DRAFT and not published or linked in the app until a South African privacy lawyer reviews them |
| Policy pages | `/policies`, `/policies/privacy` and `/policies/paia` render the reviewed `privacy-policy.md` and `paia-manual.md` from `docs/popia/` (`src/lib/policy.ts`, `src/lib/policy-markdown.tsx`); off by default: routes return 404 and no links show while `POLICY_PUBLISHED` is not `1`; even when `1`, a document with a `DRAFT` notice or `[bracket]` placeholders shows only a short "not ready" message; when ready, links show in the footer, the signup consent step and More → Consent; `npm run policy:check` lists what still blocks publication |
| Retention purge | Daily job (`src/lib/retention.ts`, `POST /api/cron/purge` with the cron secret, `/etc/cron.d/prideapp-purge` at 03:40): deletes pending age checks older than 24 hours with their files, expired sessions, rows of accounts deleted more than 30 days ago (RSVPs, blocks, room and group membership, tickets, bookings, age-check rows, profile, trusted contacts, push subscriptions, sessions) while keeping the anonymised user shell and consent rows, reports/moderation/audit older than 36 months, and messages older than 24 months except those named in a kept report or moderation record; each run writes one `system.retention_purge` audit row with the counts |
| Event extras | Each published event page has an "Add to calendar" link that downloads an `.ics` file (`/api/events/[slug]/ics`; no ticket or payment), an "Open in maps" link on the venue, and a Share button (phone share sheet, else copy link); the listing page has "Open in maps" on the address, the same Share button, and shows the last passed check date as a readable date (with the valid-to date when set); guide "Last updated" dates use the same readable format |
| Push notifications | Web Push (VAPID) for two things only: a reminder for a GOING RSVP in the 24 hours before the event starts (sent once per RSVP by `POST /api/cron/reminders` with the cron secret), and a note to admins with push on when a new report is filed; `/account` has a turn on / turn off control that saves the `push` consent and the browser subscription, and says when the browser or server cannot do push; withdrawing push consent, account deletion, suspension, a gone endpoint (404/410) and sign-out of a device remove subscriptions; the service worker shows the notification and opens its page on tap; works without push keys set (push stays off and the screen says so) |

## Not built yet

1. Policy text and publication: the drafted pages are built and ready in the app (`/policies/privacy`, `/policies/paia`) but off by default. They wait for a South African privacy lawyer, the legal entity details, the Information Officer registration, the operator agreements, then filled placeholders, `npm run policy:check`, `POLICY_PUBLISHED=1` and a rebuild. See `docs/popia/README.md`.
2. Lawyering open points in the retention schedule (consent retention period, reported-message rule, open reports older than 36 months, backups and log retention).
3. An adult dating feature (working name Pride Connect) has a design spec in `docs/dating-connect-spec.md`. It is a proposal only, off by default, and needs owner sign-off, a scope change and a lawyer review before any build starts.

## Rules that stay true in code

- Verification can never be bought; a passed check is needed before a label.
- No fee for emergency help and no adverts on the SOS page.
- Adult-only dating, and the check runs on the server.
- An ID document is collected only for the age check and only with its own consent. It is never stored in the database, only the decision stays, and the photos are deleted after the decision.
- Attendance counts are totals; the app never shows who is going.
- Consent is explicit, unbundled and never pre-ticked.
- Sample data is labelled as sample data on every screen.
