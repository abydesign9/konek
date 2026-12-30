import {consumerCheckoutAllowed} from "@/lib/security/programmes";
import {redirect} from "next/navigation";
import {getSessionUserId} from "@/lib/auth/session";
export default async function Goals(){
 if(!await getSessionUserId())redirect("/login");
 if(!consumerCheckoutAllowed())redirect("/wallet#goals");
 return null;
}
