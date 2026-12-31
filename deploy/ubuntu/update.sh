#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 && -f /etc/oyunpazari/runtime.env ]] || { echo 'An existing installation and root access are required.' >&2; exit 1; }
umask 027
archive=${1:?Usage: update.sh /root/new-source.tar.gz}
[[ -f $archive ]]
previous=$(readlink -f /opt/oyunpazari/current)
[[ $previous == /opt/oyunpazari/releases/* ]]
stamp=$(date -u +%Y%m%dT%H%M%SZ)
build="/opt/oyunpazari/builds/$stamp"
release="/opt/oyunpazari/releases/$stamp"
install -d -o oyunpazari-build -g oyunpazari-build -m 750 "$build"
tar -xzf "$archive" -C "$build" --no-same-owner
chown -R oyunpazari-build:oyunpazari-build "$build"
runuser -u oyunpazari-build -- bash -c 'cd "$1"; export PATH=/usr/local/bin:/usr/bin:/bin NEXT_TELEMETRY_DISABLED=1; npm ci --no-audit; npm run build' bash "$build"
/usr/local/sbin/oyunpazari-backup
for migration in schema.sql identity.sql payout-bank.sql; do mariadb oyunpazari <"$build/database/$migration"; done
install -d -m 755 "$release"
cp -a "$build/.next/standalone/." "$release/"
cp -a "$build/public" "$release/public"
cp -a "$build/.next/static" "$release/.next/static"
install -m 644 "$build/deploy/ubuntu/start.mjs" "$release/start.mjs"
if find "$release" -type f -name '.env*' -print -quit | grep -q .; then echo 'Unexpected environment file; refusing deployment.' >&2; exit 1; fi
ln -s /var/cache/oyunpazari "$release/.next/cache"
chown -R root:root "$release"
chmod -R u=rwX,go=rX "$release"
ln -s "$release" /opt/oyunpazari/current.next
mv -Tf /opt/oyunpazari/current.next /opt/oyunpazari/current
systemctl restart oyunpazari
healthy=false
for attempt in $(seq 1 20); do if curl -fsS http://127.0.0.1:3000/api/health >/dev/null; then healthy=true;break;fi;sleep 2;done
if [[ $healthy != true ]]; then
  ln -s "$previous" /opt/oyunpazari/current.rollback
  mv -Tf /opt/oyunpazari/current.rollback /opt/oyunpazari/current
  systemctl restart oyunpazari
  echo 'New release failed health check; previous application release restored. Database migrations were not reversed.' >&2
  exit 1
fi
echo "Update complete: $stamp. Previous code retained at $previous."
