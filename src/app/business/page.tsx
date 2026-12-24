import {simulationAllowed} from "@/lib/security/programmes";
import { OverviewClient } from "./OverviewClient";

export default function BusinessOverviewPage() {
  return <OverviewClient commerce={simulationAllowed()} />;
}
