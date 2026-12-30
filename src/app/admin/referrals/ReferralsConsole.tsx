"use client";

import {minor,money} from "@/lib/books/math";
import { useEffect, useState } from "react";
import { Badge, Card, EmptyState, Grid, PageHeader, StatCard, Table, Td, Th } from "@/components/adminUi";

interface TopReferrer {
  phone: string;
  referral_code: string;
  total_referred: string;
  qualified: string;
}

interface RecentReferral {
  id: string;
  referral_code: string;
  referrer_phone: string;
  referred_phone: string;
  status: string;
  created_at: string;
}

interface Review {fixtureLedger:boolean;id:string;sale:string;amount:string;credit:string;reward:string;adjustment?:string}
interface ReferralsData {
  rehearsal?:boolean;
  totalReferred: number;
  qualified: number;
  pending: number;
  coinsPaidOut: number;
  topReferrers: TopReferrer[];
  recent: RecentReferral[];
}

const STATUS_TONE: Record<string, "indigo" | "green" | "gold" | "red"> = {
  pending: "indigo",
  qualified: "green",
  paid: "gold",
  rejected: "red",
};

export function ReferralsConsole() {
  const [data, setData] = useState<ReferralsData | null>(null);

  const [review,setReview]=useState<Review|null>(null);
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  async function simulate(id:string,source?:Review){
    if(busy)return;
    setBusy(true);setNotice("");
    try{
      const r=await fetch("/api/admin/referrals/"+id+"/review",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...source,action:source?"simulate":"preview"})});
      const result=await r.json();
      if(!r.ok){setReview(null);setNotice(result.error||"No supported refund.");return;}
      setReview({...result,id});
    }catch{setNotice("Could not confirm this review. Reopen it before retrying.");}
    finally{setBusy(false);}
  }
  function load() {
    fetch("/api/admin/referrals")
      .then(res=>{if(!res.ok)throw Error();return res.json();})
      .then(setData).catch(()=>setNotice("Could not load referral records."));
  }
  useEffect(load, []);

  async function reject(id: string) {
    if (!confirm("Reject this referral so it never pays out?")) return;
    await fetch(`/api/admin/referrals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "rejected" }),
    });
    load();
  }

  return (
    <>
      <Policy/>
      <PageHeader title="Referrals" description="Who's bringing people onto raviion, and what it's costing." />

      {notice&&<p role="status" className="mb-4 text-sm">{notice}</p>}
      {review&&<Card className="mb-5 break-words" title="Referral refund preview">
        <p className="text-sm">Test adjustment · ₦{(Number(review.amount)/100).toLocaleString("en-NG")} · {review.fixtureLedger?"Isolated test wallet":"No wallet changes"}</p>
        <p className="my-3 text-sm">Refunded sale {review.sale}</p>
        {review.adjustment?<p className="font-semibold">Recorded on both test histories · {review.adjustment}</p>:
          <button disabled={busy} className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white" onClick={()=>simulate(review.id,review)}>Simulate reversal</button>}
        <button className="p-3 text-sm" onClick={()=>setReview(null)}>Close</button>
      </Card>}
      {!data ? (
        <EmptyState message="Loading…" />
      ) : (
        <Grid>
          <div className="col-span-1 lg:col-span-3">
            <StatCard label="Total referred" value={data.totalReferred} />
          </div>
          <div className="col-span-1 lg:col-span-3">
            <StatCard label="Signed up & qualified" value={data.qualified} sub={`${data.pending} pending`} tone="green" />
          </div>
          <div className="col-span-1 lg:col-span-3">
            <StatCard label="Coins paid out" value={data.coinsPaidOut.toLocaleString()} sub="both sides combined" tone="gold" />
          </div>
          <div className="col-span-1 lg:col-span-3">
            <StatCard
              label="Conversion rate"
              value={data.totalReferred > 0 ? `${Math.round((data.qualified / data.totalReferred) * 100)}%` : "—"}
            />
          </div>

          <div className="col-span-1 lg:col-span-5">
            <Card title="Top referrers">
              {data.topReferrers.length === 0 ? (
                <EmptyState message="No referrals yet." />
              ) : (
                <div className="flex flex-col gap-2">
                  {data.topReferrers.map((r) => (
                    <div key={r.referral_code} className="flex items-center justify-between rounded-xl border border-border-soft px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-indigo">{r.phone}</p>
                        <p className="font-mono text-xs text-text-secondary">{r.referral_code}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-indigo">{r.total_referred} referred</p>
                        <p className="text-xs text-raviion-green">{r.qualified} qualified</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="col-span-1 lg:col-span-7">
            <Card title="Recent referrals">
              {data.recent.length === 0 ? (
                <EmptyState message="No referrals yet." />
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th>Referrer</Th>
                      <Th>Referred</Th>
                      <Th>Status</Th>
                      <Th>Date</Th>
                      <Th>{""}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map((r) => (
                      <tr key={r.id}>
                        <Td>{r.referrer_phone}</Td>
                        <Td>{r.referred_phone}</Td>
                        <Td>
                          <Badge tone={STATUS_TONE[r.status] ?? "indigo"}>{r.status}</Badge>
                        </Td>
                        <Td className="text-text-secondary">{new Date(r.created_at).toLocaleDateString()}</Td>
                        <Td>
                          {data.rehearsal&&r.status==="paid"&&<button disabled={busy} className="p-2 text-xs font-semibold text-indigo" onClick={()=>simulate(r.id)}>Preview refund</button>}
                          {r.status !== "paid" && r.status !== "rejected" && (
                            <button
                              onClick={() => reject(r.id)}
                              className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600"
                            >
                              Reject
                            </button>
                          )}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          </div>
        </Grid>
      )}
    </>
  );
}

function Policy(){
 const [terms,set]=useState<{version:string;commission:number;minimum:number}|null>(),[notice,tell]=useState("");
 const url="/api/admin/referrals/policy";
 useEffect(()=>{fetch(url).then(async r=>{if(r.ok)set(await r.json());}).catch(()=>tell("Unavailable"));},[]);
 if(terms===undefined)return null;
 return <form className="rounded-xl border bg-white p-4 mb-5" onSubmit={async e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  if(!confirm("Apply this test policy to all unclaimed qualified referrals?"))return;
  try{
   const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({commission:minor(String(f.get("commission"))),minimum:minor(String(f.get("minimum")))})});
   if(!r.ok)throw Error();set(await r.json());tell("Policy saved.");
  }catch{tell("Could not save policy.");}
 }}>
 <h2>Business referral commissions · Test wallets only</h2>
 <p>{terms?money(terms.commission,"NGN")+" per qualified referral · "+money(terms.minimum,"NGN")+" minimum":"No test policy"}</p>
 <div className="flex flex-wrap gap-4 my-3">
 <label>Commission (₦)<input className="border p-2" name="commission" required type="number" min="0" max="1000000" step=".01" defaultValue={(terms?.commission??0)/100}/></label>
 <label>Payout minimum (₦)<input className="border p-2" name="minimum" required type="number" min=".01" max="1000000" step=".01" defaultValue={terms?terms.minimum/100:""}/></label>
 <button className="bg-indigo text-white rounded-xl px-4">Save policy</button></div><p role="status">{notice}</p></form>;
}
