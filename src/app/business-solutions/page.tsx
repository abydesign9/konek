import type { Metadata } from "next";
import { MarketingPage, Hero, Section, FeatureGrid, CTA } from "@/components/marketing/ui";

export const metadata: Metadata = {
  title: "Raviion for Business | Product preview",
  description: "Explore planned invoicing, team permissions and payment controls.",
  alternates: { canonical: "/business-solutions" },
};

export default function BusinessSolutionsPage() {
  return (
    <MarketingPage>
      <Hero
        eyebrow="Raviion for Business · Preview"
        title={<>Manage invoices and <span className="text-raviion-green">team access.</span></>}
        subtitle="Business payments are in internal testing. Live collections, payroll and cards are unavailable."
        primary={{ label: "Explore help", href: "/help" }}
        secondary={{ label: "Read FAQs", href: "/faq" }}
      />
      <Section eyebrow="In testing" title="How business payments work" intro="Each service requires separate approval before it opens.">
        <FeatureGrid items={[
          {icon:"📄",title:"USD invoices",body:"Review the legal payee, line items, tax and due date. Track partial payments separately."},
          {icon:"👥",title:"NGN payroll",body:"A second authorised person checks each file. Airtime and data distributions remain separate."},
          {icon:"🛡️",title:"Team permissions",body:"Assign preparation, approval and finance reporting to different team members."}
        ]}/>
      </Section>
      <CTA title="Check availability" subtitle="Contact support before planning a payment." primary={{label:"Help centre",href:"/help"}} secondary={{label:"FAQs",href:"/faq"}}/>
    </MarketingPage>
  );
}
