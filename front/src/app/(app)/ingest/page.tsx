import { IngestView } from "@components/ingest/IngestView";
import { readServices } from "@lib/services";

/** `/ingest` — the Kafka pipeline between the collector and MySQL (IKN-144). */
export default async function IngestPage() {
  const services = await readServices();
  return <IngestView sources={services.filter((service) => service.enabled).length} />;
}
