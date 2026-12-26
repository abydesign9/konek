"use client";
import { usePathname } from "next/navigation";

const guides: Record<string, string[]> = {
'/':['One busy Friday. Three small jobs.','Morning','Send data to a friend before class. Enter their number, compare bundles and check the name of the network.','Afternoon','Pay for electricity from work. Keep the reference close so you can find the token when you get home.','Evening','Check the weekend budget. Open your wallet activity to see what went out and what is still pending.','connect'],
about:['Why we start with the receipt','Clarity before you pay','The amount, recipient and service belong on the same review screen. You should have time to spot a mistake.','Answers after you pay','An order can be pending even when you have a reference. Our design keeps both visible so you know what to check next.','A better support conversation','Bring the reference to support. Keep your PIN private and leave sensitive documents out of the message.','support'],
ambassadors:['Your first week on campus','Find your circle','Start with your classmates or society. Ask which everyday payments cause the most confusion.','Host a walkthrough','Show how to choose a bundle and find a receipt in the app. Let each person enter their own details privately.','Follow up','Check your invitations and share common questions with support. Participation and rewards depend on the final programme rules.','refer5'],
'business-solutions':['From a vendor list to a payment run','Operations','Prepare a roster once. Use the import preview to catch missing fields before the list reaches finance.','Finance','Compare the total with your budget and check vendor details. Keep the person preparing a payment separate from the person reviewing it.','Management','Open reports to see which teams and services account for spend. Bring the order reference when investigating an exception.','business/reports'],
connectivity:['The airport checklist','Before booking','Compare data, duration and coverage. Check your exact device model for eSIM compatibility.','Before take-off','Save the installation guide and check when validity starts. Some plans start at installation.','After landing','Choose the travel line for mobile data. Follow the plan’s roaming instructions and keep your original order reference handy.','marketplace']};

export function FieldGuide() {
  const path = usePathname();
  const guide = guides[path === "/landing" || path === "/" ? "/" : path.slice(1)];
  if (!Array.isArray(guide)) return null;
  return <section className="bg-[#f2f3fb] px-5 py-16 text-indigo md:py-24">
    <div className="mx-auto max-w-6xl">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-[#5144dc]">Field guide</p>
      <h2 className="mt-4 max-w-3xl font-heading text-4xl font-bold tracking-tight md:text-5xl">{guide[0]}</h2>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {[1,3,5].map((i,n)=><article key={i} className="rounded-3xl bg-white p-7">
          <span className="text-sm font-bold text-[#5144dc]">0{n+1}</span>
          <h3 className="mb-3 mt-9 font-heading text-2xl font-bold tracking-tight">{guide[i]}</h3>
          <p className="leading-7 text-indigo/75">{guide[i+1]}</p>
        </article>)}
      </div>
    </div>
  </section>;
}
