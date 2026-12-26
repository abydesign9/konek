import { newOrdersAllowed } from "@/lib/security/programmes";
import FundingForm from "./FundingForm";

export default function Page(){
  return <FundingForm enabled={newOrdersAllowed()}/>;
}
