#!/usr/bin/env bash
# Local Kafka for development (IKN-114): the same tarball, the same config, the same topics, under
# the repo's .kafka/ (ignored). Formats storage on first run, starts the broker in the foreground,
# creates the topics once it answers. Needs a JRE (brew install openjdk@21). No Docker.
#
#   pnpm --dir nest-api kafka:dev        # Ctrl-C stops it; rm -rf .kafka wipes it
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
# shellcheck source=versions.sh
. "$here/versions.sh"

if ! java -version >/dev/null 2>&1; then
  for jdk in /opt/homebrew/opt/openjdk@21 /usr/local/opt/openjdk@21; do
    [ -x "$jdk/bin/java" ] && export JAVA_HOME="$jdk" PATH="$jdk/bin:$PATH" && break
  done
fi
java -version >/dev/null 2>&1 || { echo "No Java runtime: brew install openjdk@21" >&2; exit 1; }

base="$root/.kafka"
dist="$base/kafka_${SCALA_VERSION}-${KAFKA_VERSION}"
mkdir -p "$base"
if [ ! -d "$dist" ]; then
  curl -fsSL -o "$base/$KAFKA_TGZ" "$KAFKA_URL"
  curl -fsSL -o "$base/$KAFKA_TGZ.sha512" "$KAFKA_URL.sha512"
  want="$(tr -d ' \n' < "$base/$KAFKA_TGZ.sha512" | cut -d: -f2 | tr 'A-F' 'a-f')"
  got="$(shasum -a 512 "$base/$KAFKA_TGZ" | cut -d' ' -f1)"
  [ "$want" = "$got" ] || { echo "sha512 mismatch for $KAFKA_TGZ" >&2; exit 1; }
  tar -xzf "$base/$KAFKA_TGZ" -C "$base" && rm "$base/$KAFKA_TGZ" "$base/$KAFKA_TGZ.sha512"
fi

config="$base/server.properties"
sed "s#^log.dirs=.*#log.dirs=$base/data#" "$here/server.properties" > "$config"
[ -f "$base/data/meta.properties" ] ||
  "$dist/bin/kafka-storage.sh" format --standalone -t "$("$dist/bin/kafka-storage.sh" random-uuid)" -c "$config"

export KAFKA_HEAP_OPTS="-Xms256m -Xmx512m" LOG_DIR="$base/logs"
"$dist/bin/kafka-server-start.sh" "$config" &
broker=$!
trap 'kill $broker 2>/dev/null; wait $broker' INT TERM
for _ in $(seq 1 60); do
  "$dist/bin/kafka-broker-api-versions.sh" --bootstrap-server 127.0.0.1:6902 >/dev/null 2>&1 && break
  sleep 1
done
KAFKA_BIN="$dist/bin" bash "$here/topics.sh"
wait $broker
