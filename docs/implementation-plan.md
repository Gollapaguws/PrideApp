# WorldPride Cape Town 2028 — Implementation Plan

Status: proposal for discussion. Not a live service. Prices and figures are placeholders.

This document turns the deck into a build plan. It is written to be built, not to be read once.

---

## 1. What we actually build first

The deck covers four product areas with very different risk and effort:

| Area | Risk | Build in 2027 pilot? |
| --- | --- | --- |
| Vetted directory (13 categories) | Low | **Yes** |
| Events + tickets | Medium (payments) | Events yes, paid tickets no |
| SOS + safety | Low tech, high care | **Yes**, first thing after directory |
| Accounts, country groups, chat | Medium (moderation) | Groups yes, chat no |
| Booking wallet, commissions | High (money, refunds) | **No** — link out only |
| Dating / adult matching | High (legal, abuse) | **No** — flag only, not built |
| Organiser + vendor dashboards | Medium | **Yes** in pilot |

Rule: nothing that moves money ships in the pilot. The pilot proves the directory, the vetting workflow and SOS are real. That is the asset a buyer or licensee pays for.

## 2. Stack

Chosen to run on the VPS that already exists (7.9 GB RAM, 18 GB free disk, Node 20, Docker, Forgejo + runner already installed).

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js 15 (App Router, TypeScript) | One codebase serves the web app and the mobile PWA. Server rendering keeps the SOS and directory fast on weak phones and slow networks. |
| Mobile | Installable PWA first, Capacitor wrapper later | No app store review before the pilot. Capacitor adds camera, push and offline storage when needed. |
| UI | Tailwind CSS + shadcn/ui | Fast, accessible, no lock-in. |
| Database | Postgres 16 in Docker, Prisma ORM | Relational data fits the verification and audit needs. |
| Search | Postgres full-text + trigram; geo by lat/lng bounding box | No extra service. Add PostGIS only when maps need polygons. |
| Maps | MapLibre GL + OpenStreetMap tiles | No API key, no per-view cost. |
| i18n | next-intl, routed locales | English, Afrikaans, isiXhosa, isiZulu first (Cape Town), then French, German, Portuguese, Spanish. |
| Auth | Own passwordless email OTP + session cookie, argon2 hashes | No vendor picks were available. Keep the option open. |
| Email/SMS | Resend or Postmark for email; SMS provider later | Needed for OTP, trusted-contact alerts, vendor notices. |
| Payments | Deferred. ZAR options: Yoco, PayFast, Ozow, Peach | Needs a merchant entity and POPIA/compliance review first. |
| Files | Local Docker volume now, S3-compatible bucket before launch | |
| Deploy | Docker Compose behind the existing nginx, CI on the existing Forgejo runner | Reuses what is set up already. New host name, e.g. `app.essentialsedm.com`. |

## 3. Data model (first cut)

Every table gets `id`, `created_at`, `updated_at`. Sensitive tables get `deleted_at`.

```
users            id, email, phone, locale, home_country, role, age_verified_at, status, deleted_at
sessions         user_id, token_hash, expires_at, ip, user_agent
profiles         user_id, display_name, bio, avatar, visibility, dating_opt_in, adult_opt_in
countries        code, name, flag, is_active
groups           country_id, name, slug, description, member_count, moderation_state
group_members    group_id, user_id, role, joined_at
trusted_contacts user_id, name, phone, email, notify_scope

categories       slug, name, icon, sort_order, group            -- the 13, seeded
listings         id, slug, name, category_id, description, address, lat, lng, phone, website,
                 price_band, accessibility, languages[], owner_user_id, trust_status, submitted_by
verifications    listing_id, kind, evidence_url, reference, checked_by, checked_at,
                 valid_until, outcome, notes              -- append-only, never edited
plans            code, name, price_zar, period, description, is_active
listing_plans    listing_id, plan_id, starts_at, ends_at, waived, invoice_ref
queer_owned      listing_id, ownership_kind, evidence_url, verified_at   -- drives spend split

events           id, slug, title, listing_id, organiser_user_id, starts_at, ends_at,
                 venue, lat, lng, ticket_mode (free|external|internal), capacity, status
event_tickets    event_id, user_id, code, status, issued_at, checked_in_at

bookings         user_id, listing_id, external_url, note, status     -- link-out only in pilot

sos_contacts     region, country, label, number, kind, verified_at, verified_by, source, is_active
sos_events       user_id (nullable), lat, lng, accuracy, occurred_at, action, contact_id
relationships    from_user_id, to_user_id, kind (friend|block|follow), state
reports          reporter_id, target_type, target_id, reason, detail, state, handled_by
moderation_log   actor_id, action, target_type, target_id, reason, at
audit_log        actor_id, action, entity, entity_id, before, after, at
consents         user_id, kind, version, granted_at, revoked_at
```

Spend-impact tracking (the deck's "queer-economy" metric) is a rollup, not a new source of truth: count bookings and tickets where `queer_owned.ownership_kind = 'queer_owned'` versus `'allied'`. Publish the split on a public metrics page in Phase 3.

## 4. The trust spine

This is the part that makes the product worth something. Treat it as a state machine, not a text field.

```
trust_status:
  unverified        -> self-submitted, not shown with any label
  pending           -> evidence received, waiting for a human
  verified_owned    -> LGBTQ+-owned (ownership evidence on file)
  verified_friendly -> LGBTQ+-friendly (conduct + licence checks)
  community_supporter -> ally/supporter, no ownership claim
  rejected
  suspended         -> was verified, conduct or licence problem
```

Rules to enforce in code:

1. Only an admin action moves `trust_status`. No API route and no payment webhook can set it.
2. `verifications` rows are append-only. Corrections are new rows.
3. `trust_status` is derived from the newest valid verification, and recomputed when `valid_until` passes. Expiry sends the vendor a request to re-verify.
4. Plan and status are separate concerns. A `R500` plan buys listing reach, never a label.
5. Every listing card shows its label and its `verified_at` date. No label, no badge, no ranking boost.

## 5. The safety spine (SOS)

Constraints from the deck that shape the code:

- Reachable from every screen: mount in the root layout, fixed position, above the tab bar, min 48 px target.
- Offline: service worker caches `/api/sos/contacts` and the fallback page. Numbers must work with no network.
- Dial-only: every number is a `tel:` link. The app never claims to dispatch a call.
- Location: `navigator.geolocation` with an explicit manual override (pick a city/region). Never send location unless the user presses the share button.
- Trusted contacts: opt-in, per-trip, one button. Sends a message with a map link. Fails loudly if the message cannot be queued.
- Verification freshness: `sos_contacts.verified_at` plus a 90-day job that marks numbers `needs_recheck` and emails the admin. Emergency numbers listed in the deck (112, 10111, 10177) must be re-checked against official sources before launch, and the "last checked" date must be visible in the app.
- Legal text in-app: dialler/referral tool, not an emergency service.

## 6. Privacy and compliance

POPIA (South Africa) plus GDPR for EU visitors. The following are requirements, not polish:

- Consent records with version numbers (`consents`).
- Purpose-limited fields. Dating and adult preferences live in `profiles`, never in the public payload, never in the directory index.
- Age gate: `users.age_verified_at` set by a manual or provider check. Adult features hidden and blocked server-side, not just hidden in the UI.
- Block, report and mute work at the data layer, so blocked users cannot be found by search.
- Data export and delete endpoints. Delete is a soft delete plus a 30-day purge job.
- No sale of user data, in code and in the vendor contract.
- No paid medical endorsement: health listings carry credentials only, with `sponsorship = false` enforced by a column default.
- PII out of logs. Structured logging with a redaction list.

## 7. Milestones

Each milestone ends with a demo and a check that can fail.

| # | Weeks | Deliverable | Done check |
| --- | --- | --- | --- |
| M0 | 1–2 | Repo scaffold, Docker Compose (app + Postgres), Prisma schema, seed of 13 categories, CI build+typecheck, staging host | `docker compose up` serves a page; CI green on push |
| M1 | 3–4 | Read-only directory: list, filter by category, detail page with trust label, map view, 4 locales, SEO | Lighthouse mobile > 90; 200 seeded listings render in all locales |
| M2 | 4–5 | SOS: contacts table seeded for Cape Town, global button, offline cache, manual location, trusted contacts | Test with network off: numbers still show and dial |
| M3 | 6–8 | Accounts, OTP login, profiles, country groups, block/report | Sign-up to group join without an admin touching the DB |
| M4 | 9–11 | Events: public calendar, organiser portal, free RSVP + QR code, check-in scanner | Organiser creates event, guest RSVPs, staff scans QR |
| M5 | 12–14 | Vendor onboarding + verification workflow: submit, evidence upload, admin queue, expiry job, plan invoices (manual) | Vendor to verified_owned with an audit trail |
| M6 | 15–16 | Pilot hardening: POPIA pages, export/delete, rate limits, backups, monitoring, moderation runbook | Restore from backup on a scratch server |

Pilot target: 100–200 real listings in Cape Town, 5 partner organisations, SOS numbers verified with visible dates.

## 8. Explicitly out of scope for the pilot

Dating and adult matching, in-app payments, commissions, refunds, wallet, native store apps, white-label licensing, AI recommendations, in-app chat, booking engine.

Say no to these in writing. Each one adds legal exposure without adding to the asset being sold or licensed.

## 9. Pricing in config, not in code

`plans` and `listing_plans` tables hold R200 / R300 / R500 and the free tiers. `Pride+` is capped at R200/year; the cap lives in one constant with a test that fails if a plan exceeds it. The 14-day Pride Pass is a `passes` row with `auto_convert = false` enforced by a check constraint and a test.

Commission rates (3% / 5%) are not implemented in the pilot. When they are, they sit next to the plan table with the same cap-style tests.

## 10. Open decisions (need owner input)

1. **Payments**: which merchant entity and provider for ZAR (Yoco / PayFast / Ozow / Peach)? Needed before M5 invoices are automated.
2. **Mobile**: stay PWA-only for 2028, or budget a Capacitor store build?
3. **Verification owner**: who signs off listings? This is a human process, not code.
4. **Emergency numbers**: who re-verifies, and how often?
5. **Brand assets** and the final host name.
6. **Legal review** of the privacy policy and the emergency disclaimer.

## 11. Next concrete step

M0. Scaffold the Next.js app in this repo, add Docker Compose and the Prisma schema, seed the 13 categories, and get CI to build it. That gives a working URL and a real schema to argue about, which is faster than another round of deck edits.
