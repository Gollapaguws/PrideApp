# Branding

- **App name:** GlimmerTrail
- **Public host:** https://glimmertrail.refraktapps.com
- **Hosting:** nginx on the VPS, TLS on port 8443, proxy to the Docker app on `127.0.0.1:3002`
- **Event context:** a Cape Town flagship launch for WorldPride 2028. GlimmerTrail is the app name.

The name in the code lives in `src/app/layout.tsx` (title and header) and in `package.json`.
The host lives in `docker-compose.yml` (`NEXT_PUBLIC_SITE_URL`) and
`scripts/enable-public-host.sh`.

The certificate is for `glimmertrail.refraktapps.com` and renews automatically with certbot.
