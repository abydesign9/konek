import {redirect} from "next/navigation";
import {getSessionUserId} from "@/lib/auth/session";
export default async function Goals(){
 if(!await getSessionUserId())redirect("/login");
 if(process.env.NEXT_PUBLIC_TEST_CHECKOUT!=="true")redirect("/wallet#goals");
 return null;
}
