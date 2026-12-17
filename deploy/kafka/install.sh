#!/usr/bin/env bash
# Installs or upgrades Iknos's Kafka broker on the host it runs on (ks-5-canada), as root.
# Idempotent: a second run with the same version changes nothing; a new KAFKA_VERSION in
# versions.sh unpacks beside the old one and moves the `current` link. Storage is formatted once,
# never again: the data survives an upgrade.
#
#   scp -r deploy/kafka ks-5-canada:/tmp/ && ssh ks-5-canada 'sudo bash /tmp/kafka/install.sh'
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=versions.sh
. "$here/versions.sh"

command -v java >/dev/null || apt-get install -y openjdk-21-jre-headless

id kafka >/dev/null 2>&1 || useradd --system --home-dir /var/lib/kafka --shell /usr/sbin/nologin kafka
install -d -o kafka -g kafka -m 750 /var/lib/kafka /var/lib/kafka/data /var/log/kafka
install -d -m 755 /opt/kafka /etc/kafka

dest="/opt/kafka/kafka_${SCALA_VERSION}-${KAFKA_VERSION}"
if [ ! -d "$dest" ]; then
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/$KAFKA_TGZ" "$KAFKA_URL"
  curl -fsSL -o "$tmp/$KAFKA_TGZ.sha512" "$KAFKA_URL.sha512"
  # Apache's .sha512 is "file: HEX HEX …" in blocks; compare the bare hex.
  want="$(tr -d ' \n' < "$tmp/$KAFKA_TGZ.sha512" | cut -d: -f2 | tr 'A-F' 'a-f')"
  got="$(sha512sum "$tmp/$KAFKA_TGZ" | cut -d' ' -f1)"
  [ "$want" = "$got" ] || { echo "sha512 mismatch for $KAFKA_TGZ" >&2; exit 1; }
  tar -xzf "$tmp/$KAFKA_TGZ" -C /opt/kafka
  rm -rf "$tmp"
fi
ln -sfn "$dest" /opt/kafka/current

install -m 644 "$here/server.properties" /etc/kafka/server.properties
install -m 644 "$here/kafka.service" /etc/systemd/system/kafka.service

if [ ! -f /var/lib/kafka/data/meta.properties ]; then
  sudo -u kafka /opt/kafka/current/bin/kafka-storage.sh format --standalone \
    -t "$(/opt/kafka/current/bin/kafka-storage.sh random-uuid)" -c /etc/kafka/server.properties
fi

systemctl daemon-reload
systemctl enable kafka
systemctl restart kafka

for _ in $(seq 1 60); do
  /opt/kafka/current/bin/kafka-broker-api-versions.sh --bootstrap-server 127.0.0.1:6902 >/dev/null 2>&1 && break
  sleep 1
done
KAFKA_BIN=/opt/kafka/current/bin bash "$here/topics.sh"
