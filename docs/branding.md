# Branding

- **App name:** PrideApp.Site
- **Public host:** https://prideapp.site
- **Hosting:** nginx on the VPS, TLS on port 8443, proxy to the Docker app on `127.0.0.1:3002`
- **Event context:** a Cape Town flagship launch for WorldPride 2028. PrideApp.Site is the app name.

The name in the code lives in `src/app/layout.tsx` (title and header) and in `package.json`.
The host lives in `.env` / `docker-compose.yml` (`NEXT_PUBLIC_SITE_URL`) and
`scripts/enable-public-host.sh`.

The certificate is for `prideapp.site` and `www.prideapp.site` and renews automatically with certbot. The old host `glimmertrail.refraktapps.com` redirects to `https://prideapp.site` with a 301.

## Server limits and logs

- nginx limits `/admin` and `/api/admin` to 30 requests a minute per IP address,
  with a burst of 20 (`/etc/nginx/conf.d/glimmertrail-ratelimit.conf` and the
  site config). Over the limit returns HTTP 429. The app also has its own
  limits for sign-in links (5 per email, 20 per IP in 15 minutes) and for
  daily listing and event suggestions (5 a day).
- The app container writes JSON logs with rotation at 10 MB and keeps 3 files
  (`docker-compose.yml`). nginx logs rotate daily through the system logrotate.
