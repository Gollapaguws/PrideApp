#!/bin/sh
# Publish the app on a public host name with HTTPS.
#
# The pattern copies git.essentialsedm.com: nginx terminates TLS on port 8443,
# and the stream router in /etc/nginx/stream-conf.d/essentials.conf sends public
# TLS from 443 to 127.0.0.1:8443.
#
# Usage: ./scripts/enable-public-host.sh [host]
# Default host: app.essentialsedm.com
#
# Needs: a DNS A record for the host that points at this VPS. The script stops
# and says so if the record is missing, because certbot cannot issue without it.
set -e

HOST="${1:-glimmertrail.refraktapps.com}"
UPSTREAM="${UPSTREAM:-http://127.0.0.1:3002}"
CONF="/etc/nginx/sites-available/$HOST.conf"
VPS_IP="$(curl -s https://api.ipify.org || true)"

echo "host:     $HOST"
echo "upstream: $UPSTREAM"
echo "vps ip:   ${VPS_IP:-unknown}"

# Ask a public resolver, not /etc/hosts: the box maps some names to ::1 locally.
RESOLVED="$(dig +short A "$HOST" @1.1.1.1 | head -1)"
if [ -z "$RESOLVED" ]; then
  echo
  echo "STOP: $HOST has no DNS A record."
  echo "Add: $HOST  A  ${VPS_IP:-<vps ip>}  at your DNS provider, then run this again."
  exit 1
fi
if [ -n "$VPS_IP" ] && [ "$RESOLVED" != "$VPS_IP" ]; then
  echo "WARN: $HOST resolves to $RESOLVED, not to this VPS ($VPS_IP)."
fi

cat > "$CONF" <<EOF
# $HOST - WorldPride app (Next.js in Docker on 127.0.0.1:3002)
# TLS arrives on 8443 from the nginx stream router. See 00-tls-catchall.
server {
    server_name $HOST;

    listen 8443 ssl;
    listen [::]:8443 ssl;
    http2 on;

    client_max_body_size 25m;

    location / {
        proxy_pass $UPSTREAM;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;

        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
EOF

echo "wrote $CONF"

# certbot writes the certificates, the port 80 redirect block and the ssl lines.
certbot --nginx -d "$HOST" --non-interactive --agree-tos --redirect --keep-until-expiring

ln -sf "$CONF" "/etc/nginx/sites-enabled/$HOST.conf"
nginx -t
systemctl reload nginx

echo
echo "Done. Check: curl -I https://$HOST/"
