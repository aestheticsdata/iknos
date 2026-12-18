import { LogPanel } from "@components/logs/LogPanel";
import { readServices } from "@lib/services";

/**
 * `/logs` — the log explorer, edge to edge. A service picked in the sidebar filters it; the
 * service's own header, signals and tabs live on `/service` since IKN-142.
 */
export default async function LogsPage() {
  const services = await readServices();

  return <LogPanel services={services} />;
}
