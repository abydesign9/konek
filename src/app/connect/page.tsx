import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { PageHeader } from "@/components/PageHeader";
import { Tiles, everyday } from "@/components/V7Panels";
import { V7Icon } from "@/components/V7Icon";

export default async function ConnectPage(){
  if(!await getSessionUserId()) redirect("/login");
  return <main><PageHeader title="Services" backHref="/home"/>
    <div className="v7-stack">
      <Link href="/marketplace" className="rv-panel v7-trip">
        <span className="v7-icon"><V7Icon name="plane"/></span>
        <span className="flex-1">Travel eSIMs<small>Explore plans by destination</small></span>
        <V7Icon name="chevron-right" size={16}/>
      </Link>
      <section className="rv-panel"><h2>Everyday bills</h2><Tiles items={everyday}/></section>
      <section className="rv-panel"><h2>More top-ups</h2><Tiles items={[
        ["Router & MiFi","/buy/router-mifi","router"],["Betting wallet","/buy/betting","trophy"],["Exam PIN","/buy/exam-pin","book-open"],["Gift cards","/buy/gift-card","gift"]
      ]}/></section>
      <section className="rv-panel"><h2>Travel & learning</h2><Tiles items={[
        ["International airtime","/buy/intl-topup","globe"],["International data","/buy/data-topup","radio"],["Travel eSIMs","/marketplace","globe"],["My eSIMs","/esim","signal"]
      ]}/></section>
      <section className="rv-panel"><h2>Money & mobile</h2><Tiles items={[
        ["Education","/education","graduation-cap"],["Voice","/voice","phone-call"],["My cards","/cards","credit-card"],["Send & convert","/wallet/money","repeat"]
      ]}/></section>
    </div>
  </main>;
}
