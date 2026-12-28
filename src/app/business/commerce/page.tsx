import {FinanceLinks} from "./FinanceLinks";
import {simulationAllowed} from "@/lib/security/programmes";
import Link from "next/link";
import { BusinessShell } from "@/components/BusinessShell";
import Desk from "./Desk";
export const dynamic="force-dynamic";
export default function Page(){
 if(!simulationAllowed())return <BusinessShell>
   <div className="mx-auto max-w-6xl">
     <p className="text-sm font-semibold text-[#5144dc]">Business finance</p>
     <h1 className="my-3 font-heading text-3xl font-bold tracking-tight">Invoices &amp; payroll</h1>
     <p className="mb-7 text-sm">Invoice collection and payroll runs are paused. You can still prepare your records.</p>
     <div className="grid gap-4 md:grid-cols-2">
       <FinanceLinks/>
       {[
         ["Vendors","Check supplier information and recorded transfers.","Review vendors","vendors"],
         ["Payroll","Review your employee list and import a roster before a pay run.","Manage employees","employees"],
         ["Payment history","Check past batches and their delivery status.","View distributions","distributions"],
         ["Reporting","Review recorded business activity by service.","Open reports","reports"]
       ].map(([title,body,action,path])=><section key={path} className="rv-panel">
         <h2>{title}</h2><p>{body}</p><Link className="mt-5 inline-block font-semibold text-[#5144dc]" href={"/business/"+path}>{action} →</Link>
       </section>)}
     </div>
   </div>
 </BusinessShell>;
 return <Desk/>;
}
