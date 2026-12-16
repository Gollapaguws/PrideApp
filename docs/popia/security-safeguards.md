# Security safeguards description

> **DRAFT — 16 December 2026.** Not legal advice. A South African privacy
> lawyer and a security reviewer should check this description before
> publication. See [README.md](README.md).

POPIA section 19 requires us to take reasonable steps to keep personal
information safe. This document describes what the code and the server do
today, and what is still open. It is a description for the Information
Officer, not a public statement.

## 1. Access and sign-in

- **No passwords.** Sign-in uses a single-use link sent by email. The token is
  32 random bytes (hex); only its SHA-256 hash is stored. A link works once
  and expires after 15 minutes. A session lasts up to 30 days.
- **Session cookie.** The cookie is HttpOnly, SameSite=Lax, Secure in
  production, and is cleared on sign-out and on account deletion.
- **Server-side roles.** Admin routes check the signed-in user and the ADMIN
  role on the server for every request. A user cannot act as another user by
  sending a different id.
- **Admin rules.** Every admin change needs a reason and writes an audit
  record with the actor, the action, the before and after values, and the
  time. An admin cannot review their own identity and age check.
- **Moderation records.** Moderation actions (for example mute, suspend,
  remove message) write a moderation record and an audit record.

## 2. Identity and age check photos

- Photos are stored on a private Docker volume that is not served as static
  files. Only the app container can read it.
- The only way to view a photo is an admin-only route. The response is marked
  `no-store, private` and `nosniff`, so it is not cached.
- Every photo view writes an audit record.
- Photos are accepted only from the live camera flow using multipart upload,
  with a 5 MB limit per file and a check of the file's magic bytes. The app
  accepts one selfie to three frames and one ID front page, with an optional
  back page.
- The check has its own consent record. The ID number and date of birth are
  never stored.
- The photos and their file rows are deleted in a transaction when the admin
  saves a decision; the files on disk are removed after the transaction
  commits. A pending check that is left incomplete is deleted after 24 hours.
- Up to three attempts a day per user, and only one pending check at a time.

## 3. Collection limits in the product

- Handle instead of a real name; suburb instead of an address; no precise
  location; no phone number required.
- No direct messages. Messages are readable only by room members.
- A block hides each side's messages from the other in rooms.
- Reports go only to the admin queue; duplicate open reports are blocked.
- Attendance is shown as totals only; no attendee list is shown.
- The SOS page shows numbers to call and never asks for or stores the user's
  location.
- No advertising pixels, no analytics, no third-party session recording.

## 4. Hosting and network

- The app and the database run in Docker on a virtual private server
  controlled by the project. The public site is served over HTTPS.
- The app listens on port 3002. The database port is bound to `127.0.0.1`
  only, so it is not reachable from outside the server.
- Database data lives in a named Docker volume; age check photos live in a
  separate private volume. The app container runs with the production build.
- Server access uses SSH with keys. [List who holds server access and whether
  SSH keys have passphrases. Confirm firewall rules, automatic security
  updates, fail2ban or a similar tool, and whether the reverse proxy writes
  access logs and for how long.]
- Backups: [confirm whether backups run, where they are kept, whether they are
  encrypted, and how long they are kept. If there are none yet, say so and
  add this to the open actions.]

## 5. Monitoring and response

- The app writes errors to the container log; there is no external error
  tracking service. [Confirm log retention on the server.]
- Audit records let an admin see who changed what and when.
- The app limits sign-in link requests: 5 per email address and 20 per IP
  address in any 15 minutes. Over the limit, the request gets HTTP 429 and
  no link is made. This count uses the session rows the app already keeps.
- **Open:** no alerting on failed sign-ins or unusual admin activity yet.
  Consider basic alerts or rate limits at the proxy for admin routes.

## 6. Security compromise (breach) response

If there is a reason to believe that personal information has been accessed
or acquired by an unauthorised person:

1. The person who notices reports it to the Information Officer at once
   ([INFORMATION OFFICER EMAIL], [INFORMATION OFFICER PHONE]).
2. The Information Officer (with the technical lead) contains the incident,
   for example by rotating keys, revoking sessions, or taking the affected
   service offline.
3. The Information Officer assesses the risk and records what happened, what
   data was involved, and what was done.
4. POPIA section 22: notify the Information Regulator and the affected users
   as soon as reasonably possible, in writing. The notice says what
   happened, what personal information is involved, what we will do, and
   what the user can do to reduce harm. [Confirm the notification template
   and time limits with the lawyer.]
5. Review what failed and fix it. Keep an incident record.

## 7. Open actions before launch

1. Confirm who has server access, rotate any shared passwords, and turn on
   automatic updates and a firewall.
2. Confirm backups: schedule, location, encryption, retention, and a restore
   test.
3. Sign-in rate limiting is in the app (5 per email and 20 per IP in 15
   minutes). Add rate limiting at the proxy for admin routes and other
   public endpoints.
4. Confirm server and proxy log retention, and that logs do not keep personal
   information longer than needed.
5. Have an independent security review or at least a checklist test before
   public launch.
6. Keep the dependency audit (`npm audit`) clean; there are known reports
   today that have not been reviewed.
7. Push notifications: VAPID keys are stored server-side only; the private
   key is never sent to the browser; subscriptions are removed on opt-out,
   delivery failure and account deletion.
