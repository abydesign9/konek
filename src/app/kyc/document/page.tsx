import Link from "@/components/AccountLink";
import {PageHeader} from "@/components/PageHeader";
import {MenuPanel} from "@/components/V7Panels";
export default function ChooseDocument(){
  return <main><PageHeader title="Choose identification" backHref="/kyc"/>
    <div className="v7-stack">
      <div><p className="text-xs">Step 4 of 7</p><progress className="h-2 w-full accent-indigo" value={4} max={7}/></div>
      <MenuPanel title="Choose an ID" items={[
        ["National ID","Check requirements","/kyc/government-upload?type=national_id","contact"],
        ["Passport","Check requirements","/kyc/government-upload?type=passport","globe"],
        ["Driver’s licence","Check requirements","/kyc/government-upload?type=driver_license","credit-card"]
      ]}/>
      <Link className="text-center text-sm" href="/kyc">All checks</Link>
    </div>
  </main>;
}
