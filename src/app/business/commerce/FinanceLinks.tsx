"use client";
import Link from "next/link";
import {useBooks} from "@/components/BooksFlag";
import {useActiveWorkspace} from "@/components/WorkspaceSwitcher";

export function FinanceLinks(){
 const books=useBooks();
 const {company}=useActiveWorkspace();
 if(!books||!company)return null;
 const review=["owner","finance","approver"].includes(company.role);
 return <>
   <section className="rv-panel"><h2>Invoices</h2>
     <p>Review balances, recorded receipts and outstanding invoices.</p>
     <Link className="rv-ctl mt-5" href="/business/books?view=Sales&kind=invoice">Open invoice register →</Link>
   </section>
   {review&&<section className="rv-panel"><h2>Pay records</h2>
     <p>Check pay entries, allowances and deductions before a pay run.</p>
     <div className="rv-actions mt-5"><Link className="rv-ctl" href="/business/books?view=Payroll">Payroll</Link>
     <Link className="rv-ctl" href="/business/books?view=Approvals">Approval limits</Link></div>
   </section>}
 </>;
}
