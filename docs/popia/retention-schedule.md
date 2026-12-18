# Retention schedule

> **DRAFT — 16 December 2026.** Not legal advice. Review with a South African
> privacy lawyer. See [README.md](README.md).

This schedule says how long we keep each record and what the code does today.
A daily purge job runs the schedule: `POST /api/cron/purge` with the cron
secret, called from `/etc/cron.d/prideapp-purge` at 03:40 server time. Each
run writes one `system.retention_purge` audit row with the counts.

## Schedule

| Record | What it contains | Retention target | What the code does today (16 Dec 2026) | Open action |
| --- | --- | --- | --- | --- |
| Account and sign-in email | Email address, status, role, home country, locale, flags | While the account is active | Kept. On self-service deletion the email is replaced with `deleted-<id>@deleted.invalid`, status becomes `deleted`, phone and home country are cleared, and the row stays. The daily purge clears the remaining profile fields 30 days after deletion and removes rows tied to the account (see below). The anonymised `User` row stays as a shell because consent records and room messages point to it; it holds no name, email or other personal detail | Lawyer to confirm how long the shell row and consent rows stay |
| Session records | Hashed token, expiry, IP address, user-agent string | Session ends at sign-out or after 30 days; sign-in link expires after 15 minutes | Sign-out and deletion remove sessions. The daily purge deletes expired sessions | None |
| Profile | Display name, handle, pronouns, bio, suburb, avatar link, settings | While the account is active | Deleted at self-service account deletion. The daily purge also deletes any profile row left for an account deleted more than 30 days ago | None |
| Trusted contacts | Name and phone number saved on the SOS page | While the account is active | Deleted at self-service account deletion. The daily purge removes any left for an account deleted more than 30 days ago | None |
| RSVPs | Event, status, visibility | While the account is active | Set to `CANCELLED` at account deletion. The daily purge deletes them 30 days after deletion | None |
| Blocks and relationships | Who blocked whom | While the account is active | Not removed at account deletion. The daily purge deletes them 30 days after deletion | None |
| Room membership | Room, user, role, join date, last read | While the account is active | Not removed at account deletion. The daily purge deletes membership 30 days after deletion | None |
| Room messages | Room, author id, message body, timestamps, soft-delete flag | Messages: 24 months, unless under a report or moderation record. A reported message stays until its report or record is purged at 36 months | Message rows stay after account deletion; the author row is an anonymised shell with no personal detail and shows as "Member". The daily purge deletes messages older than 24 months, except messages named in a report or moderation record that is still kept | Lawyer to confirm the reported-message rule |
| Reports | Reporter, target, reason, detail, state, handling note, handled by, dates | 36 months | The daily purge deletes reports older than 36 months, whatever their state | Lawyer to confirm that open reports older than 36 months also go |
| Moderation records | Moderator action, target, reason, dates | 36 months | The daily purge deletes records older than 36 months | None |
| Audit records | Actor, action, entity, before/after values, reason, date | 36 months | The daily purge deletes records older than 36 months, including its own past run rows. It writes one new `system.retention_purge` row per run | None |
| Consent records | Kind, policy version, granted/revoked times, source | Kept for as long as needed to show that consent was given or withdrawn; keep after account deletion | Kept when the rest of the account is purged; the anonymised user shell stays so the rows remain linked | Lawyer to confirm the maximum period and add a purge date |
| Identity and age check photos | Three live selfie frames, ID photo page, optional back | Deleted as soon as an admin saves a decision. Stale pending check deleted after 24 hours. A new attempt replaces older photos | Done: files and file rows are deleted on save and on stale cleanup. The daily purge deletes any pending check older than 24 hours and its files, including checks left by an account deleted more than 30 days ago | None |
| Identity and age check decision | State, reason, the four check flags, reviewing admin, time; no ID number, no date of birth | While the account is active, then as part of the audit trail for the same period as audit records | Deleted by the daily purge 30 days after account deletion. The related audit row (`age_check.passed` / `age_check.failed`) stays under the 36-month rule | Lawyer to confirm |
| Push subscriptions | Endpoint address, encryption keys, user id, dates | Until push is turned off, consent is withdrawn, the browser rejects the endpoint, or the account is deleted | Removed on opt-out, consent withdrawal, delivery failure (404/410), suspension and account deletion. The daily purge removes any left for an account deleted more than 30 days ago | None |
| Pride Connect profile and photos (only when Pride Connect is on) | Display name, bio, area from a fixed list, fixed tags, optional relationship style and prompt answers, one to three photos on the private volume. No age, date of birth, coordinates or last-active field | While the account is active. Photos and profile removed at once when you remove them, withdraw dating consent or delete your account | Withdrawal of dating consent hides the profile and closes chats at once. Account deletion deletes the profile and photo files at once. The daily purge deletes any Connect profile, photos and related rows left for an account deleted more than 30 days ago | Lawyer to review before Pride Connect is switched on |
| Pride Connect interests and matches (only when Pride Connect is on) | Who tapped Interested, matches (two user ids), closed time and who closed it | While the account is active; closed matches are kept for moderation | Matches close when either person unmatches, blocks, withdraws dating consent, loses Pride+ or deletes the account. The daily purge deletes them for accounts deleted more than 30 days ago | Lawyer to review before Pride Connect is switched on |
| Pride Connect messages (only when Pride Connect is on) | Match, sender, message kind, body, photo or voice file on the private volume, read mark, timestamps, soft-delete flag | Messages: 24 months, unless under a Connect report or moderation record. A reported message stays until that report or record is purged at 36 months | Text, one photo or one voice note per message. Soft delete keeps the row for moderators and shows `[removed]`. The daily purge deletes Connect messages older than 24 months, except those named in a kept Connect report or moderation record | Lawyer to confirm the reported-message rule |
| Sign-in mail content | Email address, link | Not stored by us; the operator keeps delivery logs for [PERIOD] | Sent over SMTP | Confirm the mail operator's log retention |
| Server and access logs | IP addresses, request paths, errors, at the host or proxy level | [PERIOD — keep short, for example 14 to 30 days] | [Confirm whether the proxy keeps logs and for how long] | Confirm with the hosting provider and write the period here |
| Backups | Copies of the database and private volume | [PERIOD] | [Confirm whether backups run and where they are kept] | Confirm and write the period here. Note that deleted data can stay in backups until they rotate |

## Rules

- Delete or anonymise personal information when the retention period ends,
  unless a law requires us to keep it longer or a report or legal matter
  needs it. The purge job keeps reported messages until their report ages out.
- A user can ask for deletion sooner. We clear public surfaces at once (see
  the privacy policy, section 10) and the daily purge finishes the rest within
  30 days.
- Keep a record of purges (date, type, count) without keeping the deleted
  personal information. The audit row for each run does this.

## What the purge job does each day (in order)

1. Deletes pending identity checks older than 24 hours, with their files and
   rows.
2. Deletes expired sessions.
3. For accounts deleted more than 30 days ago: deletes RSVPs, blocks and
   relationships, room memberships, group memberships, tickets, bookings,
   age-check rows (and any leftover files), Pride Connect profiles, photos
   and files, interests, matches and messages, profiles, trusted contacts,
   push subscriptions and sessions, clears phone, home country and
   age-verified fields, and keeps the anonymised user shell and consent rows.
4. Deletes reports, moderation records and audit records older than 36 months.
5. Deletes messages older than 24 months, except messages named in a report or
   moderation record that is still kept.
6. Deletes Pride Connect messages older than 24 months, except those named in
   a kept Connect report or moderation record.
7. Deletes audit records older than 36 months, then writes one
   `system.retention_purge` audit row with the counts (including
   `expiredConnectMessages`).

The code is in `src/lib/retention.ts` and the endpoint is
`/api/cron/purge` (header `x-cron-secret`). It runs daily from
`/etc/cron.d/prideapp-purge`.

## Open actions

1. Lawyer to confirm the consent retention period, the reported-message rule,
   whether open reports older than 36 months should also be purged, and the
   age-check decision row.
2. [Confirm whether the server has backups, where they are kept and their
   rotation period, and write the period here.]
3. [Confirm the proxy/server log retention and write the period here.]
4. Confirm the mail operator's delivery-log retention.
5. When a new table with personal information is added, add it to this
   schedule and to the purge job.
