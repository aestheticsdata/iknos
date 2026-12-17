# shellcheck shell=bash disable=SC2034
# The Kafka release both install.sh and dev.sh use. An upgrade is this line, then DEPLOY.md "Kafka".
KAFKA_VERSION=4.4.0
SCALA_VERSION=2.13
KAFKA_TGZ="kafka_${SCALA_VERSION}-${KAFKA_VERSION}.tgz"
# archive.apache.org keeps every release; downloads.apache.org drops a version once it is superseded,
# which would break a reinstall of a pinned release.
KAFKA_URL="https://archive.apache.org/dist/kafka/${KAFKA_VERSION}/${KAFKA_TGZ}"
