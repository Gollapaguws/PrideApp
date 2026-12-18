# PrideApp.Site moderation runbook

This is the working guide for admins and moderators on the PrideApp.Site pilot.
It matches what the code does today. It is an internal document. Do not publish it.

## Ground rules

- Every admin action needs a reason and writes an audit row. User moderation also writes a moderation row.
- You cannot mute or suspend your own account. Ask another admin.
- A trust label is never for sale. It comes only from a passed check that an admin records.
- Never tell a reported person who reported them. Reporters stay private.
- Do not create attendance lists or say who RSVP'd or who is in a group. The app shows counts only.
- Emergency help is never paywalled, and the SOS page carries no adverts.
- Do not copy member data out of the admin screens. Use the account export button for a member's own request.
- ID images are opened only to decide an age check. ID numbers and dates of birth are never typed into notes.

## Admin tabs

`/admin` is for accounts with the `ADMIN` role. Tabs:

| Tab | Use it for |
|---|---|
| Listings | Edit listing details, set trust status, record passed or failed checks, set a check expiry, see suggested listings and pending proof |
| Users | Search by email, record a passed adult check, mute (1h, 24h or 7d), unmute, suspend, reinstate |
| Reports | Read reports, remove a message, act on the person, change state, close with a note |
| Rooms | Create, edit and close rooms |
| Groups | Create a group, switch open, read-only or closed |
| SOS | Update emergency numbers, or mark "I phoned this number today" after a real call |
| Events | Create, edit, publish or unpublish events, import a CSV file |
| Guides | Create, edit, publish or unpublish guides |
| Care | Add or edit care entries, each with a named source and the date checked |
| Age checks | Review pending adult checks (passed or failed) |

## Report queue

1. Open `/admin?tab=reports`.
2. Read the reason, the detail and the target. Message reports show the text, room and author. Listing reports show the listing name and link. Event reports show the event name and link. User reports show the profile and email.
3. Set the report to `REVIEWING` if you need time to look into it.
4. Act on the content or the person:
   - Message: "Remove message" soft-deletes it from the room.
   - Person: mute for 1h, 24h or 7d, or suspend. Use suspend for threats, doxxing, or a repeat problem.
   - Listing: use "Suspend listing" in the report row to set the trust status to `SUSPENDED` and hide it from the directory at once. To fix wrong details or change a label, open the listing in the Listings tab. The quick action needs a reason and writes the same `listing.trust_status` audit row and moderation row as the Listings tab.
   - Event: use "Unpublish event" in the report row to set it back to draft and take it off the calendar at once. To edit the event, open it in the Events tab. The quick action needs a reason and writes the same `event.update` audit row as the Events tab.
   These quick actions show only while a report is open. A suspended listing or a draft event no longer shows its button.
5. Close the report as `RESOLVED` (you acted) or `DISMISSED` (no rule was broken). A note of at least 5 characters is required. The note is for the record, not for the reporter.
6. The report, the action and the note stay in the audit log and moderation log. Retention: 36 months, then the daily purge deletes them.

The reported person is never told about a report. The reporter is never told the outcome.

## Trust labels and checks

Public labels: `LGBTQ+-owned`, `LGBTQ+-friendly`, `Community supporter`. Everything else (`UNVERIFIED`, `PENDING`, `REJECTED`, `SUSPENDED`) stays out of the public directory.

- A listing needs at least one passed check of the right kind before it gets a verified label (ownership check for owned, ownership or conduct check for friendly). The API refuses a trust change without it.
- A suggested listing arrives as `UNVERIFIED` and hidden from the public. If the person claimed a label, the proof link or note shows under the listing in `/admin?tab=listings`. Read the proof, then record the check result (passed or failed) and set the trust status.
- Set a `validUntil` date on a passed check when the check should expire (up to 5 years). Do not set a date in the past.
- The daily job at 04:10 drops a labelled listing to `UNVERIFIED` when its last valid passed check has ended. It writes audit and moderation rows and emails the owner for a new check when an active owner email exists.
- When you set a public label, `REJECTED` or `SUSPENDED` on a listing, the app emails the person who suggested it once. The email does not include your reason. Do not promise a different outcome in the reason field than what the email says.
- Labels are never paid for, and sponsorship does not change a label.

## Accounts and age checks

- Age checks arrive from `/account`. Open the `Age checks` tab, compare the selfie and ID document, and record passed or failed with a reason.
- Photos are deleted when the decision is saved. ID numbers and dates of birth are not stored. Do not write them in notes.
- A passed adult check can be expired or removed in `Users` (age verification form) when there is a real reason.
- Mute stops a person from posting in rooms for 1h, 24h or 7d. Suspend blocks the account at once and ends every open session and push device. Reinstate to undo.
- If someone asks to delete their account, point them to the delete button in `/account`. It deactivates the account at once. The daily purge at 03:40 removes the rows after 30 days and keeps the anonymised shell and consent rows for the legal record.

## Rooms and groups

- Remove a message when it breaks the rules: hate, threats, selling, spam, doxxing, or private details of another person.
- Room chat is public to the room. Private matched chats exist only on Pride Connect while `CONNECT_ENABLED=1`. If someone asks for DMs outside Pride Connect, say it is not part of the pilot.
- Close a group only when it is no longer used. A closed group is hidden from the public. A read-only group stays visible and takes no new joins.
- Groups show a count only. Never add a member list.

## SOS numbers and care entries

- The SOS page shows the date each number was last checked, or "Not yet checked". Update a number only after a real call or an official source check: enter the reason and tick "I phoned this number today".
- If a number changes or is reported wrong, update it the same day and add a recheck flag if it needs a new call.
- Care entries need a named source and the date the details were last checked. Do not add a service without both.
- No payment, adverts or sponsorship on the SOS page.

## Events, guides and sample data

- Suggested events arrive as drafts. Check dates, venue, ticket link and organiser before you publish. The app never sells tickets: a ticket link must go to the organiser.
- Publishing a suggested event, or moving a published event back to draft, emails the person who suggested it once. The email does not include your reason.
- Any row with `isSample` must keep the sample label. Never present sample data as real.
- Unpublish an event or guide if it is wrong or unsafe, fix it, then publish again.

## Pride Connect (only when CONNECT_ENABLED=1)

- Open `/admin?tab=connect`. Open reports are newest first. A report marked "Someone appears to be under 18" is urgent: review it the same day, also on weekends. Appointed volunteer moderators cover weekends. Each one uses a named admin account, signs an operator and confidentiality agreement, and sees only the Connect queue and reports. Never give volunteer moderators access to age-check photos.
- If under-18 suspicion looks real: hide the profile, suspend the account, and close the report with a note. Escalate to the Information Officer. Do not ask the person for an ID or an age photo in chat.
- Remove a message: "Remove message" soft-deletes it and both people see `[removed]`. Remove a photo: "Remove photo" deletes the row and the file. Hide a profile: "Hide profile" takes it out of Discover until an admin restores it, and the owner cannot turn visibility back on while it is hidden. Suspend an account with the same control as other tabs. Every action needs a reason and writes an audit row and a moderation record.
- Pride+ access: Pride Connect is part of Pride+. The pilot takes no money, so grant or remove 30 days with a reason under "Pride+ access". When Pride+ ends, the profile drops out of Discover and open chats close.
- Opening a dating photo in admin writes a `connect.media_view` audit row. Look only at a photo named in a report, or one you need for a decision.
- Never message a member from an admin account. Never tell a reporter who reported whom. Never share a member's photos, area or messages outside the admin team.
- Response targets: urgent reports the same day; others within 72 hours. If the roster cannot hold that, ask the owner to set `CONNECT_ENABLED=0` and rebuild.
- Report and block never fail and have no cap. Interest taps over 10 an hour or 50 a day fail silently (the sender just sees "sent"). Chat slow mode (30 seconds after the first 5 messages in a match) is a rate limit, not a moderation action.

## Incidents and escalation

- Threats, doxxing or a safety risk: suspend the account, hide the content, write a clear note, then tell the operator and the Information Officer.
- Suspected break-in or leaked data: do not edit or delete audit rows. Tell the operator and the Information Officer at once. Keep the evidence in the logs.
- Legal or police request for data: do not answer it yourself. Send it to the Information Officer and the lawyer. The POPIA drafts and the retention schedule are in `docs/popia/`.
- Emergency in progress: tell the person to call 10111 or 112 or use the SOS page. The app is not an emergency service.

## What not to do

- Do not give a trust label without a passed check. Do not accept money or a favour for a label.
- Do not look at ID photos for any reason other than an age check decision.
- Do not share, screenshot or forward member data or ID documents.
- Do not write ID numbers, dates of birth or reporter names into notes or messages.
- Do not use the admin account of another person. Use your own admin account.
