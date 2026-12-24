import {simulationAllowed} from "@/lib/security/programmes";
import {notFound} from "next/navigation";
import Desk from "./Desk";
export const dynamic="force-dynamic";
export default function Page(){
 if(!simulationAllowed())notFound();
 return <Desk/>;
}
