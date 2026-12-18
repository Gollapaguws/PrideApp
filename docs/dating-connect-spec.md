# Pride Connect — design spec

**Status: BUILT BEHIND A FLAG, 18 December 2026. Off in the pilot (`CONNECT_ENABLED=0`).**

The owner answered the open questions on 18 December 2026 (see section 11).
The code is in place for rollout phases 1 to 5. The flag stays 0, and no links,
buttons or empty screens show, until:

1. A South African privacy lawyer reviews the dating parts of the POPIA drafts.
2. The volunteer moderator roster (names, times, cover) is set and each person
   has signed a confidentiality and operator agreement.
3. The owner switches `CONNECT_ENABLED=1` and rebuilds.

This feature breaks three pilot rules: no dating browsing, no DMs, no exact
location. It is adult-only and verified-only.

## 1. What makes it better than Grindr

| Area | Grindr-style | Pride Connect |
| --- | --- | --- |
| Who is there | Anyone who taps through a terms box | Only people who passed the ID + live selfie check |
| Location | Live distance and map grid | One area chosen by the user (suburb or city area). No distance, no map pin, no GPS stored |
| Messages | Anyone can message anyone | Both people tap "interested" first. No cold messages. Ever |
| Visibility | Paid boosts and ads | No paid boost, no ads, no ranking for sale. Pride+ never buys more views |
| Data | Sold to ad tech | Never sold. No ad tracker. No third-party analytics on profiles |
| Moderation | Report and hope | Human review queue with response targets, in-app report on every profile, photo and message |
| Safety | Basic block | Block, report, SOS on every chat, meet-up tips, share plan with a trusted contact |

## 2. Scope of the first version

### In
- `Connect` profile, separate from the public profile: display name, a
  "Verified adult" label from the check decision (no age number or band is
  stored or shown), photo (one to three), short bio, area, fixed-list tags
  (up to six), one optional relationship-style choice and two optional prompt
  answers.
- Discover: an area-filtered grid of verified profiles. Areas come from a
  fixed global list; tags come from a fixed list. No free text filter, no
  sorting by "distance" or "online now". No "last active" is shown.
- Interest: tap "Interested". If the other person also taps it, a match opens.
  If not, the other person never sees the tap.
- Matched chat: text, one photo or a voice note per message, delivered live in
  both directions with a typing line and "Seen" on your last message. No link
  previews, no files, no live location.
- Safety: block, report, SOS link, "Share my plan" (a text summary the user
  copies and sends to a trusted contact, with no live location).
- Admin: a `Connect` tab in `/admin` for reports, photo review and account
  suspension; every action writes an audit row.

### Out (say no in writing)
- Live location, distance in metres, map grid, "online now".
- Paid boosts, super likes, read receipts for sale, ads, AI matching.
- Images or voice notes in chat (v1).
- Unmatched messages, message requests, or group chats.
- Watching other people browse (no visitor counts).

## 3. Hard rules in code

- **Verified only.** Every read and write checks `ageVerifiedAt` on the server.
  Clearing the check (as with age-restricted rooms) locks the user out at once.
- **Area only.** Store one area string from the fixed global list in
  `src/lib/connect.ts` (owner decision: global, not Cape Town only). Never
  store lat/lng, IP-derived location or a GPS fix from the device. No location
  field is accepted from the client.
- **Consent first.** A chat starts only when two `Interest` rows exist in
  opposite directions. The chat API returns 403 for any other pair.
- **No discovery before opt-in.** A profile is hidden until the user turns on
  Connect and accepts a separate `dating` consent, unbundled and not pre-ticked.
- **Photos private.** Dating photos live on the private volume, like age-check
  photos. They are served only to a signed-in verified user through an
  authorised route with `no-store`. No public URL, no directory index.
- **No payment fields** on any Connect table.
- **Data export** includes the user's Connect profile, interests, matches and
  own messages. It never includes other people's data.
- **Delete** removes the Connect profile and photos at once, and clears the
  public grid; the 30-day purge job then removes the rest.

## 4. User flow

1. `/connect` shows a short explainer and the rules. Sign-in and a passed ID
   check are needed. Without them the page shows the same sign-in or check
   prompt as restricted rooms.
2. Consent step: explicit `dating` consent with the policy version. Can be
   withdrawn in `/account`; withdrawal hides the profile and closes new messages.
3. Make a profile: photo, name, bio, area, tags, prompts.
4. Discover: area pills and tag filters, grid of cards. No distance chips.
5. Open a profile: photo, name, age, area, bio, prompts. Buttons: Interested,
   Block, Report.
6. If both tap Interested: a match row and a chat open. Both see "You matched".
7. Chat: text, photos and voice notes on a live feed (new messages, typing and
   Seen arrive without a refresh), slow mode after the first messages, a Safety
   panel with block, report, unmatch and a screenshot warning, SOS in the header.
   An unmatched user cannot send.
8. Either person can unmatch (chat hides at once for both, kept for moderation
   only), block or report.

## 5. Data model (first cut)

All tables are new and prefixed `Connect`.

- `ConnectProfile`: `userId` (unique), `displayName`, `bio`, `area`,
  `tags String[]`, `prompt1`, `prompt2`, `isVisible`, `closedAt`, `createdAt`,
  `updatedAt`. Relation to `User`.
- `ConnectPhoto`: `id`, `profileId`, `sortOrder`, `createdAt`. The file path is
  on the private volume (same pattern as `AgeCheckFile`).
- `ConnectInterest`: `fromUserId`, `toUserId`, `createdAt`, unique on the pair.
  Visible only as "sent" to the sender.
- `ConnectMatch`: `id`, `userAId`, `userBId` (stored in sorted order, unique),
  `createdAt`, `closedAt`, `closedByUserId`. A match is created when the
  second interest arrives.
- `ConnectMessage`: `id`, `matchId`, `senderId`, `kind` (`text` | `photo` |
  `voice`), `body` (max 1000 characters, empty for media), `mediaPath`,
  `mediaMime`, `mediaBytes`, `durationMs` (voice only), `readAt`, `createdAt`,
  `removedAt`, `removedById`. Media lives on the private Connect volume and is
  served only to the two people in the match, with `no-store`.
- `ConnectTyping`: `matchId`, `userId`, `updatedAt`. One row per person per
  match, ignored once older than a few seconds.
- `ConnectBlock` reuses the existing block table if possible; else a
  `ConnectBlock` row. A block hides both sides from each other in Discover and
  chat and explains nothing to the other person.
- `Report` gains the target types `connect_profile` and `connect_message`.

Open tasks for the schema: migrations are additive; do not touch existing
columns; `closedAt` rows are hidden from users and kept for moderation.

## 6. Limits and abuse controls

- Interest taps: 50 a day, 10 an hour. Silent failure over the cap ("sent").
- New matches can send 5 messages before a 30-second slow mode applies.
- Message rate: 20 a minute, 200 a day.
- Profile edits: 10 a day (photo changes included).
- Report and block have no cap and never fail.
- One Connect profile per account. A suspended account cannot open Connect.
- Known limit, stated plainly in the spec and runbook: because the app never
  stores the ID number, a banned person can sign up again with a new email and
  pass a new check. The check fee and manual review are the practical brake.
  Do not promise "ban evasion is impossible".

## 7. Safety design

- SOS link on every Connect screen, same numbers and offline page as `/sos`.
- "Share my plan" builds text: who, when, area, and the user's own plan. The
  user copies it to a friend. No live location leaves the app.
- A short safety card before the first chat: meet in public, tell a friend,
  check the ID photo in the chat? (No ID photos are shown; say so.)
- Report from the profile and from each message, with the same reasons as the
  existing report form plus "under 18" (treated as urgent).
- Urgent queue: reports marked "under 18" or "threat" are flagged for same-day
  review.

## 8. Moderation and admin

- `/admin?tab=connect`: open reports (newest first), matched profile info, the
  reported message or photo, and actions: remove message, remove photo, hide
  profile, suspend account, grant or remove Pride+ time. Every action needs a
  reason and writes an audit row.
- Weekend cover: appointed volunteer moderators. They act only inside the
  admin queue with a named account, an operator/confidentiality agreement and
  no access to age-check photos. The admin audit log names every one of them.
- Response targets in the runbook: urgent reports ("under 18" or threats) same
  day; others within 72 hours. If the roster cannot hold that, keep the feature
  off.
- Runbook additions: dating reports, under-18 suspicion, photo handling,
  unmatch and block, what an admin must never say or send.

## 9. POPIA and legal changes needed

The drafted policy says: "The pilot has no direct messages, no dating browsing".
That sentence must change before launch. The lawyer must review:

- A new special-personal-information purpose: dating profile and matching based
  on sexual orientation and relationship preferences. New explicit consent row,
  separate from the existing special-info consent.
- Area-only location as personal information; state that GPS is not collected.
- Dating photos on a private volume, who can see them, and deletion rules.
- Retention: profile and photos deleted at withdrawal; matches and messages kept
  per the existing schedule (messages 24 months; reported rows longer).
- International transfers and operator list stay as they are, plus the private
  photo volume host.
- The limitation on ban evasion and the absence of screenshot protection must
  be stated to users in plain words.

## 10. Rollout phases (when approved)

1. **Flag and consent**: `CONNECT_ENABLED=0` default; routes return 404 and no
   links show while off (same pattern as `POLICY_PUBLISHED`). Add the consent
   kind and the "not ready" gate. **Done.**
2. **Profile and photos** behind the flag; private photo route; export and
   delete updates. **Done.**
3. **Discover and interest**; server checks; rate limits. **Done.**
4. **Matched chat**; block, report, SOS and safety card. **Done.**
5. **Admin Connect tab** and runbook update. **Done.**
6. **Lawyer sign-off**, policy text, then flag on. **Waiting on the lawyer
   review and the volunteer moderator roster.**

## 11. Owner decisions (18 December 2026)

| Question | Decision |
| --- | --- |
| Name | Pride Connect |
| Beta area | Global: all areas in the fixed list, chosen by the user. No GPS, no distance, no map pin |
| Age shown | Adults only: a "Verified adult" label, no age number and no age band. No date of birth or age is stored on Connect tables |
| Tags | Fixed list of 18 tags; up to 6 on a profile |
| Weekend moderation | Appointed volunteer moderators. They use named admin accounts, sign an operator and confidentiality agreement, and only see the Connect queue and reports (never age-check photos) |
| "Last active" | Not shown. No field stores it |
| Relationship style | One optional choice, skippable: Monogamous, Open relationship, Polyamorous, Figuring it out, Prefer not to say |
| Pricing | Part of Pride+, with no paid visibility, no boost and no ranking for sale. In the pilot no money moves: an admin sets `User.pridePlusUntil` (30 days per grant) |

Still open before the flag goes on: the lawyer's review of the dating POPIA
text, the named volunteer moderator roster and cover times, and the final
privacy policy wording.
