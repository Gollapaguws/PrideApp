# POPIA document set — DRAFTS

**Status: DRAFT, 16 December 2026. Not legal advice. Do not publish or link these documents as final until a South African privacy lawyer has reviewed them.**

This folder holds the draft documents named in section 6 of
`docs/Technology Plan for Pride 2027-2028.pdf`:

| File | What it is | Who uses it |
| --- | --- | --- |
| [privacy-policy.md](privacy-policy.md) | Draft privacy policy for users of PrideApp.Site | Users, linked at signup and in More |
| [paia-manual.md](paia-manual.md) | Draft PAIA section 51 manual | Users and the public, on request |
| [information-officer-registration.md](information-officer-registration.md) | Working guide and checklist to register the Information Officer | The organisation |
| [processor-register.md](processor-register.md) | Register of operators who process personal information for us | The organisation, the Information Officer |
| [retention-schedule.md](retention-schedule.md) | How long each record is kept, and what the code does today | The organisation, the Information Officer |
| [security-safeguards.md](security-safeguards.md) | Description of safeguards that are in the code today, and what is still open | The organisation, the Information Officer |

The drafts follow the code in this repository as it stands on 16 December 2026.
Where the plan and the code differ, the draft says what the code does and lists
the open action. The most important difference: the plan assumed EU hosting on
Supabase and Vercel. The build runs on a virtual private server (VPS) with
Docker, and mail goes through Hostinger SMTP. The server location and the
operator agreements must be confirmed before publication.

## Placeholders to fill before publication

All text in square brackets must be replaced or confirmed. Do not publish a
document that still contains a bracket.

- `[ORGANISATION LEGAL NAME]`, `[REGISTRATION NUMBER]`, `[REGISTERED ADDRESS]`
- `[INFORMATION OFFICER FULL NAME]`, `[INFORMATION OFFICER EMAIL]`, `[INFORMATION OFFICER PHONE]`
- `[INFORMATION REGULATOR REGISTRATION NUMBER]`, `[DATE OF REGISTRATION]`
- `[HOSTING PROVIDER]`, `[SERVER LOCATION]`, `[EMAIL PROVIDER]` (Hostinger)
- `[SUPPORT EMAIL ADDRESS]` (the public contact address for privacy requests)
- `[WEBSITE ADDRESS]` (planned: `https://prideapp.site`)
- `[EFFECTIVE DATE]`, `[POLICY VERSION]` (the app currently records consent with version `2026-12-01`)

## What must happen before the policy is published

1. **Lawyer review.** Have a South African privacy lawyer review the whole set.
   This includes the special-personal-information consent wording, the age check
   with an ID document, and the PAIA manual.
2. **Legal entity.** Confirm the legal entity that runs the app, who the
   Information Officer is, and the public contact address.
3. **Information Officer registration.** Register the Information Officer with
   the Information Regulator. See
   [information-officer-registration.md](information-officer-registration.md).
4. **Confirm hosting and transfers.** Confirm where the VPS and its backups
   are located, and the country of the mail provider's servers. Confirm a
   written operator agreement (data processing agreement) with each operator
   in the [processor register](processor-register.md). The plan assumed EU
   hosting; the build uses a VPS, so this must be settled.
5. **Purge job.** The daily purge is built (`src/lib/retention.ts`,
   `POST /api/cron/purge`, `/etc/cron.d/prideapp-purge`). It runs the
   [retention schedule](retention-schedule.md): 30-day purge after deletion,
   24-month messages, 36-month reports and audit records, stale pending age
   checks. Confirm the open points in that schedule with the lawyer (consent
   period, reported messages, open reports, age-check decision row, backups and
   logs).
6. **Publish and link.** The app is ready for the pages. The source text stays
   in this folder; the app reads `privacy-policy.md` and `paia-manual.md` from
   `docs/popia/` at runtime. Do this in order:
   - Fill every placeholder and remove the draft notice at the top of each
     document. Put the final reviewed text in `privacy-policy.md` and
     `paia-manual.md`.
   - Run `npm run policy:check`. It lists what still blocks publication and
     must report both documents ready.
   - Set `POLICY_PUBLISHED="1"` in the server `.env` and rebuild
     (`docker compose up -d --build`). With `0` (the default) the routes
     `/policies`, `/policies/privacy` and `/policies/paia` return 404 and no
     page links to them. With `1`, the footer, the signup consent step and
     More link to them. If the flag is `1` but the text still has a draft
     notice or `[brackets]`, the page shows a short "not ready" message and
     no policy text.
   - Bump `POLICY_VERSION` in `src/lib/consent.ts` and the `CONSENT_TEXT`
     wording if the reviewed wording changes.
   - Worker-owned internal documents (processor register, retention schedule,
     security safeguards) stay internal. Links to them from the public
     documents show as plain text in the app.
   - Do not commit the real `.env`. Keep the placeholders filled only in the
     deployed source or in a separate reviewed copy.
7. **PAIA manual availability.** Place the manual on the website and keep a
   copy at the organisation's address, as PAIA requires.

## Rules from the deck and the plan that the drafts keep

- No sale of user data.
- No fee for emergency help, and no adverts on the SOS page.
- Verification cannot be bought.
- Adult-only (18+) use, with consent given separately for special personal
  information and for the identity and age check.
- Consent records are append-only and versioned.
- An ID document is collected only for the age check and only with its own
  consent. The ID number and date of birth are never stored. The photos are
  deleted after the decision.
- Attendance counts are totals only. The app never shows who is going to an
  event.
- No direct messages in the pilot, except matched text-only chats inside Pride Connect when it is switched on (separate `dating` consent, verified adults only).
- Sample data is labelled as sample data.
