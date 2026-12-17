#!/usr/bin/env bash
# The topics of ADR 0001 §3, created if missing and their retention re-asserted. Idempotent; run
# by install.sh and dev.sh, and by hand after a wipe. `.v1` is the contract: a breaking change to
# the message is a new topic, never a rewrite of this one.
set -euo pipefail
BIN="${KAFKA_BIN:-/opt/kafka/current/bin}"
BOOTSTRAP="${KAFKA_BOOTSTRAP:-127.0.0.1:6902}"
RETENTION_MS=$((72 * 3600 * 1000))
RETENTION_BYTES=$((1024 * 1024 * 1024))

ensure() {
  local topic="$1" partitions="$2"
  "$BIN/kafka-topics.sh" --bootstrap-server "$BOOTSTRAP" --create --if-not-exists \
    --topic "$topic" --partitions "$partitions" --replication-factor 1
  "$BIN/kafka-configs.sh" --bootstrap-server "$BOOTSTRAP" --alter --entity-type topics \
    --entity-name "$topic" \
    --add-config "retention.ms=$RETENTION_MS,retention.bytes=$RETENTION_BYTES" >/dev/null
}

ensure iknos.logs.v1 6
ensure iknos.logs.dlq.v1 1
"$BIN/kafka-topics.sh" --bootstrap-server "$BOOTSTRAP" --describe --topic 'iknos\..*' | grep -E '^Topic:'
