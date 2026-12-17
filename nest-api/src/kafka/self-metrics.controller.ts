import { Public } from "@auth/public.decorator";
import { INGEST_TRANSPORT } from "@config/transport";
import { Controller, Get, Header } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from "@nestjs/swagger";
import { METRICS_DESCRIPTION } from "@src/openapi/ingest-schemas";
import { KafkaLagService } from "./kafka-lag.service";
import { renderMetrics } from "./metrics-text";
import { WriterConsumerService } from "./writer-consumer.service";

/**
 * Iknos's own `/metrics` (IKN-117), scraped by Iknos like any other service on this host, so the
 * pipeline's lag lands in `metric_sample` and the gauge rules read it with no special case.
 *
 * `@Public()` because the scraper sends no cookie. It is still not on the internet: the vhost
 * proxies `/api/` and `= /health` to this port and everything else to the front, so `/metrics`
 * answers on 127.0.0.1 only. It says how far behind the writer is, and nothing about the box.
 */
@Public()
@ApiTags("self-metrics")
@Controller()
export class SelfMetricsController {
  constructor(
    private readonly lag: KafkaLagService,
    private readonly writer: WriterConsumerService,
  ) {}

  @Get("metrics")
  @ApiOperation({ summary: "Iknos's own Prometheus metrics (loopback only)", description: METRICS_DESCRIPTION })
  @ApiProduces("text/plain")
  @ApiOkResponse({
    content: {
      "text/plain; version=0.0.4": {
        schema: { type: "string" },
        example: 'iknos_ingest_transport_info{transport="kafka"} 1\niknos_kafka_writer_lag_messages 0\n',
      },
    },
  })
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  metrics(): string {
    if (!this.lag.enabled) return renderMetrics({ transport: INGEST_TRANSPORT.direct, lag: null, writer: null });
    const { stored, duplicates, deadLettered, retries } = this.writer.loop;
    return renderMetrics({
      transport: INGEST_TRANSPORT.kafka,
      lag: this.lag.snapshot,
      writer: { stored, duplicates, deadLettered, retries },
    });
  }
}
