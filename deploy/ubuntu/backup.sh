#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 ]] || exit 1
umask 077
install -d -m 700 /var/backups/oyunpazari
backup="/var/backups/oyunpazari/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -m 700 "$backup"
mariadb-dump --single-transaction --quick --skip-comments --hex-blob oyunpazari | gzip -9 >"$backup/database.sql.gz"
# The application key is essential to restore encrypted identity/bank/delivery data.
install -m 600 /etc/oyunpazari/runtime.env "$backup/runtime.env"
tar -czf "$backup/oyunpazari-private.tar.gz" -C "$backup" database.sql.gz runtime.env
chmod 600 "$backup/oyunpazari-private.tar.gz"
echo "Private backup created: $backup/oyunpazari-private.tar.gz"
# No automatic deletions. Move backups off-server to protected storage regularly.
