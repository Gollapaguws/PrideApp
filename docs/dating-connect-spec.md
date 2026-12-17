# Pride Connect — design spec (working name)

**Status: PROPOSAL, 17 December 2026. Not built. Off in the pilot.**

This is a spec for an adult dating feature ("something like Grindr, but better").
It breaks three pilot rules: no dating browsing, no DMs, no exact location.
Do not start the build until:

1. The owner signs off on the scope change in writing.
2. A South African privacy lawyer reviews the dating parts of the POPIA drafts.
3. The moderation plan (hours, people, response times) is agreed.

The pilot stays as it is until then. No dating links, buttons or empty screens
show in the app while the feature is off.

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
- `Connect` profile, separate from the public profile: display name, age (from
  the check decision, not typed), photo (one to three), short bio, area,
  "looking for" tags, relationship style and optional prompts.
- Discover: an area-filtered grid of verified profiles. Free text filters on
  tags only. No sorting by "distance" or "online now".
- Interest: tap "Interested". If the other person also taps it, a match opens.
  If not, the other person never sees the tap.
- Matched chat: text only. No images, no voice notes, no links previews in v1.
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
- **Area only.** Store one area string from a fixed list (same areas as the
  directory map). Never store lat/lng, IP-derived location or a GPS fix from
  the device. No location field is accepted from the client.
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
7. Chat: text only, slow mode after the first messages, clear block and report
   actions, SOS link in the header. An unmatched user cannot send.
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
- `ConnectMessage`: `id`, `matchId`, `senderId`, `body`, `createdAt`,
  `removedAt`, `removedById`. Text only, max 1000 characters.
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
  profile, suspend account. Every action needs a reason and writes an audit row.
- Response targets in the runbook: urgent reports same day; others within
  72 hours. If the team cannot hold that, keep the feature off.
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
   kind and the "not ready" gate.
2. **Profile and photos** behind the flag; private photo route; export and
   delete updates.
3. **Discover and interest**; server checks; rate limits.
4. **Matched chat**; block, report, SOS and safety card.
5. **Admin Connect tab** and runbook update.
6. **Lawyer sign-off**, policy text, then flag on for a small area beta.

## 11. Open questions for the owner

1. Name: "Pride Connect", "Prism Match", or another?
2. Beta area: Cape Town only? Which areas?
3. Age band shown: exact age from the check, or a band (e.g. 25–34)?
4. Are tags free text or a fixed list? A fixed list is safer and easier to
   moderate.
5. Moderation cover: who reviews urgent reports on weekends?
6. Do we show "last active" at all? It adds pressure; default is no.
7. Relationship-style fields: which options, and are all optional?
8. Is the feature free, or part of Pride+ (never paid visibility)?
