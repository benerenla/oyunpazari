#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run as root.' >&2; exit 1; }
source /etc/os-release
[[ $ID == ubuntu && ( $VERSION_ID == 22.04 || $VERSION_ID == 24.04 ) ]] || { echo 'Ubuntu 22.04/24.04 LTS required.' >&2; exit 1; }
umask 027
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
log=/var/log/oyunpazari-bootstrap.log
touch "$log"
chmod 640 "$log"
trap 'echo "Bootstrap failed; see /var/log/oyunpazari-bootstrap.log" >&2; tail -n 40 "$log" >&2' ERR
echo 'Refreshing package indexes and installing server packages...'
apt-get update >>"$log" 2>&1
apt-get install -y nginx mariadb-server curl ca-certificates xz-utils python3-venv openssl ufw fail2ban unattended-upgrades rsync >>"$log" 2>&1
echo 'Applying Ubuntu security/package updates...'
apt-get -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold upgrade --with-new-pkgs -y >>"$log" 2>&1
if ! command -v node >/dev/null || [[ $(node -p 'process.versions.node.split(".")[0]') != 24 ]]; then
  echo 'Installing official Node.js 24 LTS build...'
  node_work=$(mktemp -d)
  curl --proto '=https' --tlsv1.2 -fsS https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt -o "$node_work/SHASUMS256.txt"
  node_file=$(awk '$2 ~ /^node-v24\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz$/ {print $2}' "$node_work/SHASUMS256.txt")
  [[ $node_file =~ ^node-v24\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz$ ]]
  curl --proto '=https' --tlsv1.2 -fsS "https://nodejs.org/dist/latest-v24.x/$node_file" -o "$node_work/$node_file"
  (cd "$node_work" && grep " $node_file$" SHASUMS256.txt | sha256sum -c -)
  tar -xJf "$node_work/$node_file" -C /opt
  node_root="/opt/${node_file%.tar.xz}"
  ln -sfn "$node_root/bin/node" /usr/local/bin/node
  ln -sfn "$node_root/bin/npm" /usr/local/bin/npm
  ln -sfn "$node_root/bin/npx" /usr/local/bin/npx
fi
id oyunpazari >/dev/null 2>&1 || useradd --system --home-dir /var/lib/oyunpazari --create-home --shell /usr/sbin/nologin oyunpazari
id oyunpazari-build >/dev/null 2>&1 || useradd --system --home-dir /var/lib/oyunpazari-build --create-home --shell /usr/sbin/nologin oyunpazari-build
install -d -m 755 /opt/oyunpazari /opt/oyunpazari/releases /opt/oyunpazari/builds
install -d -m 700 /etc/oyunpazari /var/backups/oyunpazari
install -d -o oyunpazari -g oyunpazari -m 750 /var/cache/oyunpazari
install -d -m 755 /var/www/oyunpazari-acme/.well-known/acme-challenge
if [[ ! -x /opt/oyunpazari-certbot/bin/certbot ]]; then
  python3 -m venv /opt/oyunpazari-certbot
  /opt/oyunpazari-certbot/bin/pip install --upgrade 'certbot>=5.4' >>"$log" 2>&1
fi
printf '[sshd]\nenabled = true\nbackend = systemd\nmaxretry = 5\nbantime = 1h\n' >/etc/fail2ban/jail.d/oyunpazari.conf
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' >/etc/apt/apt.conf.d/20auto-upgrades
timedatectl set-timezone Europe/Istanbul
printf '[mysqld]\nbind-address = 127.0.0.1\ndefault_time_zone = +03:00\n' >/etc/mysql/mariadb.conf.d/99-oyunpazari.cnf
systemctl restart mariadb
systemctl enable --now mariadb nginx fail2ban
ufw allow OpenSSH >>"$log" 2>&1
ufw allow 80/tcp >>"$log" 2>&1
ufw allow 443/tcp >>"$log" 2>&1
ufw --force enable >>"$log" 2>&1
echo "Bootstrap complete. Node $(node --version), certbot $(/opt/oyunpazari-certbot/bin/certbot --version)."
if [[ -f /var/run/reboot-required ]]; then echo 'Ubuntu reports that a reboot is required to load updated system components.'; fi
