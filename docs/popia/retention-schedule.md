# Retention schedule

> **DRAFT — 16 December 2026.** Not legal advice. Review with a South African
> privacy lawyer. See [README.md](README.md).

This schedule says how long we keep each record and what the code does today.
Where the code does not yet do what the schedule promises, the last column
says so. **Do not publish the privacy policy until the open purge job is built
and tested**, or until the lawyer agrees to the wording that describes the
current state.

## Schedule

| Record | What it contains | Retention target | What the code does today (16 Dec 2026) | Open action |
| --- | --- | --- | --- | --- |
| Account and sign-in email | Email address, status, role, home country, locale, flags | While the account is active | Kept. On self-service deletion the email is replaced with `deleted-<id>@deleted.invalid`, status becomes `deleted`, and the row stays so audit rows still make sense | Purge remaining rows 30 days after deletion |
| Session records | Hashed token, expiry, IP address, user-agent string | Session ends at sign-out or after 30 days; sign-in link expires after 15 minutes | Sign-out and deletion remove sessions. Expired sessions are not deleted by a job | Add expired-session cleanup to the purge job |
| Profile | Display name, handle, pronouns, bio, suburb, avatar link, settings | While the account is active | Deleted at self-service account deletion | None |
| Trusted contacts | Name and phone number saved on the SOS page | While the account is active | Deleted at self-service account deletion | None |
| RSVPs | Event, status, visibility | While the account is active | Set to `CANCELLED` at account deletion; the row stays | Purge rows for deleted accounts within 30 days |
| Blocks and relationships | Who blocked whom | While the account is active | Not removed at account deletion today | Remove in the purge job within 30 days |
| Room membership and messages | Room, author id, message body, timestamps, soft-delete flag | Messages: 24 months, unless under a report or moderation action. Messages under a report: until the report and any related audit record are closed | Message rows stay after account deletion; the author row has no personal detail left and displays as "Member". No age-based purge job exists | Build the 24-month message purge and handle reported messages separately |
| Reports | Reporter, target, reason, detail, state, handling note, handled by, dates | 36 months | Kept | Build the 36-month purge |
| Moderation records | Moderator action, target, reason, dates | 36 months | Kept | Build the 36-month purge |
| Audit records | Actor, action, entity, before/after values, reason, date | 36 months | Kept. May contain email addresses or titles from the before/after values | Build the 36-month purge |
| Consent records | Kind, policy version, granted/revoked times, source | Kept for as long as needed to show that consent was given or withdrawn; keep after account deletion | Kept on deletion (the user row stays, anonymised) | Lawyer to confirm the maximum period and add a purge date |
| Identity and age check photos | Three live selfie frames, ID photo page, optional back | Deleted as soon as an admin saves a decision. Stale pending check deleted after 24 hours. A new attempt replaces older photos | Done: files and file rows are deleted on save and on stale cleanup | None |
| Identity and age check decision | State, reason, the four check flags, reviewing admin, time; no ID number, no date of birth | While the account is active, then as part of the audit trail for the same period as audit records | Kept on account deletion (the user row stays, anonymised) | Confirm with the lawyer; include in the purge job if required |
| Push subscriptions | Endpoint address, encryption keys, user id, dates | Until push is turned off, consent is withdrawn, the browser rejects the endpoint, or the account is deleted | To be built with push notifications | Remove on opt-out, consent withdrawal, delivery failure and account deletion |
| Sign-in mail content | Email address, link | Not stored by us; the operator keeps delivery logs for [PERIOD] | Sent over SMTP | Confirm the mail operator's log retention |
| Server and access logs | IP addresses, request paths, errors, at the host or proxy level | [PERIOD — keep short, for example 14 to 30 days] | [Confirm whether the proxy keeps logs and for how long] | Confirm with the hosting provider and write the period here |
| Backups | Copies of the database and private volume | [PERIOD] | [Confirm whether backups run and where they are kept] | Confirm and write the period here. Note that deleted data can stay in backups until they rotate |

## Rules

- Delete or anonymise personal information when the retention period ends,
  unless a law requires us to keep it longer or a report or legal matter
  needs it.
- A user can ask for deletion sooner. We clear public surfaces at once (see
  the privacy policy, section 10) and finish the purge within 30 days.
- Keep a record of purges (date, type, count) without keeping the deleted
  personal information.

## Open actions in the code

1. Build a scheduled purge job that runs daily and does the following:
   - purge rows of accounts deleted more than 30 days ago (account row,
     remaining RSVPs, blocks and relationships, push subscriptions, and other
     rows tied to the account, keeping only what the lawyer confirms must
     stay, such as consent records and closed audit records);
   - delete expired sessions;
   - delete messages older than 24 months unless they are linked to an open
     report or a moderation record;
   - delete reports, moderation records and audit records older than 36
     months, as confirmed by the lawyer.
2. Store backups with a defined rotation period and write that period here.
3. Add push subscription removal to account deletion and consent withdrawal.
4. Log each purge run (date and counts) for the Information Officer.
