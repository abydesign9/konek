import {notFound} from "next/navigation";
import {simulationAllowed} from "@/lib/security/programmes";
import {PageHeader} from "@/components/PageHeader";
import {EducationDesk} from "./EducationDesk";
export const dynamic="force-dynamic";
export default function Education(){
 if(!simulationAllowed())notFound();
 return <><PageHeader title="Education" backHref="/connect"/><EducationDesk/></>;
}
