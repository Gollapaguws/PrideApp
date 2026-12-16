# Processor (operator) register

> **DRAFT — 16 December 2026.** Not legal advice. Confirm each provider and
> each written agreement before publication. See [README.md](README.md).

POPIA calls a third party who processes personal information for us an
"operator". We stay the responsible party. An operator must process
information only on our written instructions and must have the same
obligations to keep it safe. This register lists the operators in use, or
planned for the next build step, and the status of each agreement.

## Operators

| # | Operator | Service | Personal information it touches | Where it is processed | Written agreement | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [HOSTING PROVIDER] | VPS that runs the app, the database and the private age-check volume | All app data (database and private volume), except mail and push delivery | [SERVER LOCATION — country and city] | [DPA signed? date / open] | **Open: confirm provider, location and agreement.** The plan assumed EU hosting; the build uses a VPS. |
| 2 | Hostinger | Outgoing email over SMTP for sign-in links and safety/account email | Email address, sign-in link, message body | [SERVER LOCATION of mail servers] | [DPA signed? date / open] | **Open: confirm location and agreement.** |
| 3 | The user's browser maker's push service (for example Google, Mozilla or Apple) | Delivery of Web Push notifications | Push subscription endpoint and encryption keys, notification content | [PROVIDER-DEPENDENT — outside South Africa] | [Terms / DPA? open] | Planned in the push build. Only used when a user turns push on. |
| 4 | [REGISTRAR / DNS PROVIDER] | Domain name and DNS | No user personal information in normal use; connection logs may include IP addresses | [LOCATION] | [DPA / terms] | Confirm. |

## Internal parties who are not operators

- **Admins and moderators** act on our instructions as part of the
  organisation. Their access is controlled by server-side role checks, needs
  a reason for each change, and leaves an audit record.
- **The code host (Forgejo)** stores source code. It should not hold user
  personal information. Keep it that way: no live database dumps or age check
  photos in the repository.

## Tools deliberately not used

- No advertising networks or tracking pixels.
- No analytics tools in the app.
- No third-party chat or session recording.
- No payment processor in the pilot. The app takes no payments.

## Checks before launch

1. Confirm the hosting provider, the server location and the location of
   backups.
2. Sign a written operator agreement with each operator that processes
   personal information. Keep the signed copy with the Information Officer.
3. Record the cross-border transfer in the privacy policy and confirm the
   POPIA section 72 basis with the lawyer.
4. Update this table when an operator is added or changed.
5. Review this register at least once a year.
