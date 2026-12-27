import {FeaturePreview} from "@/components/ComingSoon";
import Link from "next/link";
import {simulationAllowed} from "@/lib/security/programmes";
import {PageHeader} from "@/components/PageHeader";
import {EducationDesk} from "./EducationDesk";
export const dynamic="force-dynamic";
export default function Education(){
 if(!simulationAllowed())return <main>
   <PageHeader title="Education" backHref="/connect"/>
   <div className="mx-auto grid max-w-3xl gap-5 p-5">
     <section className="rounded-3xl bg-indigo p-7 text-white">
       <p className="text-sm font-semibold text-white/80">School payments · Coming soon</p>
       <h1 className="my-4 font-heading text-3xl font-bold">Plan for school expenses</h1>
       <p>Preview fee payments and sponsorships without sharing student or payment details.</p>
     </section>
     <FeaturePreview kind="school" open soon={false}/>
     <section className="rv-panel"><h2>Before you pay</h2>
       <p>Confirm the institution, student reference, term and amount on your school invoice. Keep the receipt with your records.</p>
       <div className="rv-links mt-4"><Link href="/wallet">Plan a savings goal</Link><Link href="/transactions">Find a receipt</Link><Link href="/support">Get help</Link></div>
     </section>
   </div>
 </main>;
 return <><PageHeader title="Education" backHref="/connect"/><EducationDesk/></>;
}
