#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run as root.' >&2; exit 1; }
umask 027
source_archive=${1:-/root/oyunpazari-source.tar.gz}
input_file=${2:-/root/oyunpazari-install-input.json}
[[ -f $source_archive && -f $input_file ]]
[[ ! -e /etc/oyunpazari/runtime.env ]] || { echo 'Already installed. Use update.sh; existing data was not changed.' >&2; exit 1; }
release_id=$(date -u +%Y%m%dT%H%M%SZ)
build="/opt/oyunpazari/builds/$release_id"
release="/opt/oyunpazari/releases/$release_id"
install -d -o oyunpazari-build -g oyunpazari-build -m 750 "$build"
tar -xzf "$source_archive" -C "$build" --no-same-owner
chown -R oyunpazari-build:oyunpazari-build "$build"
echo 'Installing dependencies and building on Ubuntu...'
runuser -u oyunpazari-build -- bash -c 'cd "$1"; export PATH=/usr/local/bin:/usr/bin:/bin NEXT_TELEMETRY_DISABLED=1; npm ci --no-audit; npm run build' bash "$build"
echo 'Provisioning protected database and runtime settings...'
node "$build/deploy/ubuntu/provision.mjs" "$input_file"
if [[ ! -f /root/oyunpazari-import.sql ]]; then
  node --env-file=/etc/oyunpazari/runtime.env "$build/scripts/activate-storefront.mjs"
fi
install -d -m 755 "$release"
cp -a "$build/.next/standalone/." "$release/"
cp -a "$build/public" "$release/public"
cp -a "$build/.next/static" "$release/.next/static"
install -m 644 "$build/deploy/ubuntu/start.mjs" "$release/start.mjs"
if find "$release" -type f -name '.env*' -print -quit | grep -q .; then echo 'Unexpected environment file in runtime artifact; refusing deployment.' >&2; exit 1; fi
ln -s /var/cache/oyunpazari "$release/.next/cache"
chown -R root:root "$release"
chmod -R u=rwX,go=rX "$release"
ln -s "$release" /opt/oyunpazari/current
install -m 644 "$build/deploy/ubuntu/oyunpazari.service" /etc/systemd/system/oyunpazari.service
systemctl daemon-reload
systemctl enable --now oyunpazari
for attempt in $(seq 1 30); do if curl -fsS http://127.0.0.1:3000/api/health >/dev/null; then break; fi; sleep 2; done
curl -fsS http://127.0.0.1:3000/api/health
host=$(cat /etc/oyunpazari/host)
sed "s/__HOST__/$host/g" "$build/deploy/ubuntu/nginx-http.conf.template" >/etc/nginx/sites-available/oyunpazari
ln -s /etc/nginx/sites-available/oyunpazari /etc/nginx/sites-enabled/oyunpazari
nginx -t
systemctl reload nginx
echo 'Requesting HTTPS certificate...'
if [[ $host =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  /opt/oyunpazari-certbot/bin/certbot certonly --non-interactive --agree-tos --register-unsafely-without-email --cert-name oyunpazari --preferred-profile shortlived --webroot --webroot-path /var/www/oyunpazari-acme --ip-address "$host"
else
  /opt/oyunpazari-certbot/bin/certbot certonly --non-interactive --agree-tos --register-unsafely-without-email --cert-name oyunpazari --webroot --webroot-path /var/www/oyunpazari-acme -d "$host"
fi
sed "s/__HOST__/$host/g" "$build/deploy/ubuntu/nginx.conf.template" >/etc/nginx/sites-available/oyunpazari
nginx -t
systemctl reload nginx
install -m 644 "$build/deploy/ubuntu/oyunpazari-certbot.service" /etc/systemd/system/oyunpazari-certbot.service
install -m 644 "$build/deploy/ubuntu/oyunpazari-certbot.timer" /etc/systemd/system/oyunpazari-certbot.timer
install -m 750 "$build/deploy/ubuntu/backup.sh" /usr/local/sbin/oyunpazari-backup
install -m 644 "$build/deploy/ubuntu/oyunpazari-backup.service" /etc/systemd/system/oyunpazari-backup.service
install -m 644 "$build/deploy/ubuntu/oyunpazari-backup.timer" /etc/systemd/system/oyunpazari-backup.timer
systemctl daemon-reload
systemctl enable --now oyunpazari-certbot.timer oyunpazari-backup.timer
/usr/local/sbin/oyunpazari-backup
echo "Installed: https://$host ; administrator credentials: /root/oyunpazari-admin.txt"
