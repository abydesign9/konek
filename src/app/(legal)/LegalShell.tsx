import { MarketingPage } from "@/components/marketing/ui";

export function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <MarketingPage>
      <article className="max-w-3xl mx-auto px-6 py-14">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-indigo mb-2">{title}</h1>
        <p className="text-sm text-indigo/50 mb-4">Last updated {updated}</p>
        <div className="rounded-xl bg-gold/10 border border-gold/25 text-indigo/80 text-sm px-4 py-3 mb-10">
          This is a plain-language summary provided for transparency. Final terms are subject to
          review by qualified counsel in each market raviion operates in before public launch.
        </div>
        <div className="legal-prose flex flex-col gap-8 text-indigo/80 leading-relaxed">
          {children}
        </div>
      </article>

    </MarketingPage>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-heading text-lg font-bold text-indigo mb-2">{heading}</h2>
      <div className="flex flex-col gap-3 text-[15px]">{children}</div>
    </section>
  );
}
