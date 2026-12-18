import { ServiceView } from "@components/service/ServiceView";
import { readServices } from "@lib/services";

/** `/service?service=…&tab=…` — one service on its own page (IKN-142). */
export default async function ServicePage() {
  const services = await readServices();

  return <ServiceView services={services} />;
}
