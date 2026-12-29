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
    <Hero eyebrow="Ravion Business" title={<>Run your business <span className="text-raviion-green">from one workspace.</span></>}
      subtitle="Prepare your business account application and organise your team. Invoicing and expense tracking are in testing. Live payments and collections are not yet available."
      primary={{label:"Start your application",href:"/business-signup"}} secondary={{label:"Sign in",href:"/business-login"}}/>
    <div id="registration">
      <Section eyebrow="Getting started in Nigeria" title="From a business idea to a registered name" intro="Already registered? Go straight to your account application with the details on your certificate.">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["01","Start with your identity","Verify your identity. You can keep records under a trading name while your legal name stays separate."],
            ["02","Get help with registration","When a service opens, review its terms in the Registration Centre, upload your documents and follow updates from the registration team."],
            ["03","Apply for your account","Confirm your registered name and number, list the owners and select your services. Track the review in your workspace."]
          ].map(([n,t,b])=><article key={n} className="rounded-3xl bg-white p-7 text-indigo shadow-sm"><strong className="text-[#5144dc]">{n}</strong><h3 className="my-4 font-heading text-xl font-bold">{t}</h3><p className="leading-7">{b}</p></article>)}
        </div>
        <div className="mt-6 flex flex-wrap gap-5 font-semibold text-[#5144dc]"><Link href="/business-signup">Open business setup →</Link><a href="https://icrp.cac.gov.ng/public-search" target="_blank" rel="noopener noreferrer">Search CAC records ↗</a></div>
      </Section>
    </div>
    <Section eyebrow="Your workspace" title="Give every order a paper trail" intro="Keep the name customers recognise alongside your registered business name. Invite your team and decide who prepares work, approves it or checks the numbers.">
      <FeatureGrid items={[
        {icon:"01",title:"Team directory",body:"Bring in an employee roster from a CSV file and keep team details together."},
        {icon:"02",title:"Suppliers and expenses",body:"Keep supplier details together. In the Business books pilot, record bills and submit expenses for approval."},
        {icon:"03",title:"Invoices and payroll",body:"Pilot businesses can prepare invoices, record external payments and calculate payroll. These records do not move money."}
      ]}/>
    </Section>
    <Section eyebrow="Before you apply" title="What you’ll need">
      <div className="grid gap-3">{[
        ["How much does it cost?","We have not published Business plan prices. You can ask our support team about your requirements before applying."],
        ["Can I make international payments?","International payments are not live. Recording an invoice in a foreign currency does not open a foreign account or transfer funds."],
        ["Can I track expenses?","Business books are in testing. They support quotes, invoices, supplier bills and project costs. Payment processing remains separate."],
        ["Can I start before registering?","Yes. After personal verification, you can use the available management tools before CAC registration. Your trading name is separate from your financial identity."],
        ["What will Ravion Business check?","First we check your personal identity. For registered businesses we also request company details, ownership information and evidence of your authority to act."],
        ["When can I receive payments?","A submitted application creates a workspace for review. Payment services need separate approval and are not live yet."]
      ].map(([q,a])=><details key={q} className="rounded-2xl border border-indigo/10 bg-white p-5 text-indigo"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-3 leading-7">{a}</p></details>)}</div>
    </Section>
    <Section eyebrow="Contact sales" title="Tell us what your business needs" intro="Sign in to send a Business enquiry to our support team. You can follow the conversation in your inbox.">
      <Link className="inline-block rounded-full bg-indigo px-6 py-3 font-semibold text-white" href="/business-account/support?business=sales">Contact sales</Link>
    </Section>
    <CTA title="Bring your business to Ravion Business" subtitle="Start with your proposed name or continue with an existing CAC certificate." primary={{label:"Open business setup",href:"/business-signup"}} secondary={{label:"Help centre",href:"/help"}}/>
  </MarketingPage>;
}
