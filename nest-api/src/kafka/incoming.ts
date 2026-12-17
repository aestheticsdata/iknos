import type { KafkaJS } from "@confluentinc/kafka-javascript";
import type { IncomingMessage } from "./interfaces/kafkaTypes";

/**
 * A Kafka message as the client hands it over → the plain `IncomingMessage` the loops work on
 * (IKN-116), shared by the writer and the grouper consumers.
 */

/** A header as the client hands it over (Buffer, string, or a list of either), as one string. */
function headerText(value: unknown): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined || first === null) return undefined;
  return Buffer.isBuffer(first) ? first.toString("utf8") : String(first);
}

export function incoming(message: KafkaJS.KafkaMessage): IncomingMessage {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(message.headers ?? {})) {
    const text = headerText(value);
    if (text !== undefined) headers[name] = text;
  }
  return {
    offset: message.offset,
    key: message.key === null || message.key === undefined ? null : message.key.toString(),
    value: message.value === null ? null : message.value.toString("utf8"),
    headers,
  };
}
