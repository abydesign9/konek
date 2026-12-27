import type {Metadata} from "next";
import {MarketingPage,Hero,Section,FeatureGrid,CTA} from "@/components/marketing/ui";
import Link from "next/link";

export const metadata:Metadata={
  title:"Ravion Business | CAC registration and business accounts",
  description:"Prepare your CAC registration, apply with your registered name and organise your team, suppliers and invoices.",
  alternates:{canonical:"/business-solutions"}
};
export default function BusinessSolutionsPage(){
  return <MarketingPage>
    <Hero eyebrow="Ravion Business" title={<>Open a business account <span className="text-raviion-green">tailored to your brand.</span></>}
      subtitle="Manage funds, receive payments, and conduct transactions under your company’s official name. Apply today. Live payments and collections are coming soon."
      primary={{label:"Start your application",href:"/business"}} secondary={{label:"Sign in",href:"/login?next=/business"}}/>
    <div id="registration">
      <Section eyebrow="Getting started in Nigeria" title="From a business idea to a registered name" intro="Already registered? Go straight to your account application with the details on your certificate.">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["01","Choose your name","Save your proposed name, trading brand and what you do. Check existing records before you file."],
            ["02","Complete your CAC filing","Open the official CAC portal to register your business. Return to your saved draft when your certificate is ready."],
            ["03","Apply for your account","Confirm your registered name and number, list the owners and select your services. Track the review in your workspace."]
          ].map(([n,t,b])=><article key={n} className="rounded-3xl bg-white p-7 text-indigo shadow-sm"><strong className="text-[#5144dc]">{n}</strong><h3 className="my-4 font-heading text-xl font-bold">{t}</h3><p className="leading-7">{b}</p></article>)}
        </div>
        <div className="mt-6 flex flex-wrap gap-5 font-semibold text-[#5144dc]"><Link href="/business">Open business setup →</Link><a href="https://icrp.cac.gov.ng/public-search" target="_blank" rel="noopener noreferrer">Search CAC records ↗</a></div>
      </Section>
    </div>
    <Section eyebrow="Your workspace" title="Give every order a paper trail" intro="Keep the name customers recognise alongside your registered business name. Invite your team and decide who prepares work, approves it or checks the numbers.">
      <FeatureGrid items={[
        {icon:"01",title:"Team directory",body:"Bring in an employee roster from a CSV file and keep team details together."},
        {icon:"02",title:"Suppliers and expenses",body:"Organise vendor records and review spending by service. Try a vendor payment with a sample balance."},
        {icon:"03",title:"Invoices and payroll",body:"Practise issuing an invoice, recording a payment and running payroll with sample data. No money moves."}
      ]}/>
    </Section>
    <Section eyebrow="Before you apply" title="What you’ll need">
      <div className="grid gap-3">{[
        ["Can I track expenses?","Business books are in testing. They support quotes, invoices, supplier bills and project costs. Payment processing remains separate."],
        ["Can I start before registering?","Yes. Save a draft in Ravion Business. Name approval, filing and certificate issuance take place with CAC. Check the portal for current requirements and fees."],
        ["What will Ravion Business check?","Verify your personal account first. Provide your CAC details, business activity, owners, authority document reference and estimated monthly volume."],
        ["When can I receive payments?","A submitted application creates a workspace for review. Payment services need separate approval and are not live yet."]
      ].map(([q,a])=><details key={q} className="rounded-2xl border border-indigo/10 bg-white p-5 text-indigo"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-3 leading-7">{a}</p></details>)}</div>
    </Section>
    <CTA title="Bring your business to Ravion Business" subtitle="Start with your proposed name or continue with an existing CAC certificate." primary={{label:"Open business setup",href:"/business"}} secondary={{label:"Help centre",href:"/help"}}/>
  </MarketingPage>;
}
