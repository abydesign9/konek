import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getSessionUserId} from "@/lib/auth/session";
export const dynamic="force-dynamic";
export const metadata={title:{absolute:"Ravion Business · Account"}};
export default async function BusinessAccount({children}:{children:React.ReactNode}){
 if(!await getSessionUserId())redirect((await headers()).get("x-konek-path")==="/business-account/support"?"/business-login?next=/business-account/support":"/business-login");
 return <><a className="block bg-indigo px-6 py-4 font-bold text-white" href="/business">← Ravion Business</a>{children}</>;
}
