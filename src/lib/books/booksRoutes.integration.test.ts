import {randomBytes,randomUUID} from "node:crypto";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {GET,POST} from "@/app/api/business/books/route";
import {POST as quoteReview} from "@/app/api/review-quote/route";
import {POST as invoiceReview} from "@/app/api/review-invoice/route";
import {createSession} from "@/lib/auth/session";
import {query} from "@/lib/db";
import type {Desk} from "./model";

// Substitute only the request-scoped cookie transport. All authorisation,
// session validation, company selection and data storage use the real handlers.
const browser=vi.hoisted(()=>({jar:new Map<string,string>()}));
vi.mock("next/headers",()=>({headers:()=>({get:()=>"business"}),cookies:()=>({
  get:(name:string)=>browser.jar.has(name)?{value:browser.jar.get(name)}:undefined,
  set:(name:string,value:string)=>browser.jar.set(name,value)
})}));

describe.skipIf(!process.env.DATABASE_URL)("signed Books and private customer routes",()=>{
  const actor=randomUUID(),company=randomUUID();
  const owner=new Map<string,string>();
  beforeAll(async()=>{
    const {rowCount}=await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AND current_setting('listen_addresses')=''");
    if(!rowCount)throw Error("Synthetic socket fixture only");
    vi.stubEnv("SESSION_SECRET",randomBytes(32).toString("base64"));
    vi.stubEnv("BUSINESS_BOOKS","true");
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Synthetic owner',2,'verified',$3)",
      [actor,actor+"@example.invalid",actor.slice(0,8)]);
    await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Synthetic Studio','verified','sme')",[company,actor]);
    browser.jar=owner;
    await createSession(actor,{business:true});
  });
  afterAll(()=>{owner.clear();browser.jar.clear();vi.unstubAllEnvs();});

  async function books(input?:object,expected=200,key:string=randomUUID(),workspace:string=company){
    const handler=input?POST:GET;
    const response=await handler(new Request("https://fixture.invalid/api/business/books",{
      method:input?"POST":"GET",headers:{"content-type":"application/json","x-konek-workspace":workspace,"Idempotency-Key":key},
      body:input?JSON.stringify(input):undefined
    }));
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    const data=await response.json();
    expect(response.status,data.error).toBe(expected);
    return data;
  }
  async function buyer(type:"quote"|"invoice",token:string,action:string,expected=200){
    browser.jar=new Map();
    try{
      const handler=type==="quote"?quoteReview:invoiceReview;
      const response=await handler(new Request("https://fixture.invalid/api/review-"+type,{
        method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token,action})
      }));
      expect(response.headers.get("Cache-Control")).toContain("no-store");
      expect(response.status).toBe(expected);
      return response.json();
    }finally{browser.jar=owner;}
  }

  it("requires an active session and the correct workspace, including on retries",async()=>{
    browser.jar=new Map();
    await books(undefined,401);
    await books({action:"issueMilestones"},401);
    browser.jar=owner;
    await books(undefined,403,randomUUID(),"");
    await books({action:"issueMilestones"},403,randomUUID(),randomUUID());
    await books({action:"issueMilestones"},400,"");
    const desk:Desk=await books();
    expect(desk.role).toBe("owner");
    expect(desk.documents).toEqual([]);
  });

  it("keeps dispute details encrypted, scoped and out of the buyer link",async()=>{
    vi.stubEnv("PII_MASTER_KEY",randomBytes(32).toString("base64"));
    const {id:contact}=await books({action:"contact",kind:"customer",name:"Test dispute"});
    const {id:item}=await books({action:"item",kind:"service",name:"Review",sku:"CHECK",unit:"case",price:5000,currency:"NGN"});
    const {id}=await books({action:"invoice",contact,due:"2099-01-01",currency:"NGN",lines:[{item,quantity:1,price:5000}]});
    const {token}=await books({action:"requestInvoice",id,validDays:7});
    const note={subject:"Delivery check",message:"Private fixture observation",reference:"TEST-121"};
    const action={action:"dispute",id,note},key=randomUUID();
    await books(action,200,key);
    expect((await books(action,200,key)).replay).toBe(true);
    await books({...action,note:{...note,reference:"changed"}},409,key);
    await buyer("invoice",token,"view",404);
    await books({action:"disputeHistory",id},403,randomUUID(),randomUUID());
    const stored=await query("SELECT note FROM business_books.dispute_notes WHERE company=$1 AND document=$2",[company,id]);
    expect(stored.rowCount).toBe(1);
    expect(JSON.stringify(stored.rows)).not.toContain(note.message);
    expect(JSON.stringify(await books())).not.toContain(note.message);
    expect((await books({action:"disputeHistory",id})).entries).toMatchObject([{...note,event:"dispute"}]);
    await books({action:"resolve",id,note:{...note,message:"Confirmed delivery"}});
    expect((await books({action:"disputeHistory",id})).entries).toHaveLength(2);
    expect(JSON.stringify(await buyer("invoice",token,"view"))).not.toContain(note.message);
  });

  it("keeps closed cards closed and audits only authorised state changes", async()=>{
    const {setBusinessCardFrozen}=await import("@/lib/business/businessCardService");
    const id=randomUUID();
    await query("INSERT INTO business_cards(id,business_account_id,created_by,provider,provider_card_id,brand,last4) VALUES($1,$2,$3,'fixture',$4,'Test','0000')",[id,company,actor,randomUUID()]);
    expect(await setBusinessCardFrozen(id,randomUUID(),actor,true)).toBe(false);
    expect(await setBusinessCardFrozen(id,company,actor,true)).toBe(true);
    expect(await setBusinessCardFrozen(id,company,actor,true)).toBe(false);
    expect(await setBusinessCardFrozen(id,company,actor,false)).toBe(true);
    await query("UPDATE business_cards SET status='closed' WHERE id=$1",[id]);
    expect(await setBusinessCardFrozen(id,company,actor,false)).toBe(false);
    expect((await query("SELECT action FROM audit_log WHERE entity_id=$1 AND entity='business_card'",[id])).rowCount).toBe(2);
  });

  it("imports 100 mixed contacts above the ordinary request limit and rejects 101",async()=>{
    browser.jar=owner;
    const rows=[["type","name","email","phone","address"],...Array.from({length:100},(_,i)=>[
      i%2?"supplier":"customer","Contact "+i,"","",'"'.repeat(180)
    ])];
    const input={action:"importContacts",rows};
    // Escaping expands otherwise valid input on the wire.
    for(const row of rows.slice(1)){row[1]+='"'.repeat(100);row[2]='"'.repeat(80)+"@example.com";}
    expect(JSON.stringify(input).length).toBeGreaterThan(64000);
    await books(input);
    await books({...input,rows:[...rows,["customer","Extra","","",""]]},400);
    const count=await query("SELECT id FROM business_books.contacts WHERE company=$1 AND name LIKE 'Contact %'",[company]);
    expect(count.rowCount).toBe(100);
  });

  it("handles a signed-out test card deposit and pending transfer without posting a real receipt",async()=>{
    const {id:contact}=await books({action:"contact",kind:"customer",name:"Synthetic guest"});
    const {id:item}=await books({action:"item",kind:"service",name:"Printing",sku:"PRINT",unit:"project",price:100000000,currency:"NGN"});
    const prefs={action:"settings",prefix:"INV",template:"Modern",accent:"Indigo",approval:"Owner operated",typeface:"Serif",spacing:"Compact"};
    await books({...prefs,typeface:"unknown"},400);
    await books(prefs);
    const {id}=await books({action:"invoice",contact,due:"2099-01-01",currency:"NGN",branch:"Ikeja",depositFixed:30000000,lines:[{item,quantity:1,price:100000000}]});
    await books({...prefs,typeface:"Sans",spacing:"Comfortable"});
    const summary=async(params:string,workspace=company)=>GET(new Request("https://fixture.invalid/api/business/books?view=performance&"+params,{headers:{"x-konek-workspace":workspace}}));
    expect((await summary("days=31")).status).toBe(400);
    expect((await summary("currency=NGN",randomUUID())).status).toBe(403);
    const response=await summary("days=30&currency=NGN");
    expect(response.status).toBe(200);
    const performance=await response.json();
    expect(performance.recent.some((d:{id:string})=>d.id===id)).toBe(true);
    expect(performance.all.receivable).toBeGreaterThanOrEqual(100000000);
    for(const key of ["logos","contacts","documents","employees","payments","operations"])expect(performance).not.toHaveProperty(key);
    expect((await (await summary("currency=USD&branch=Unknown")).json()).all.invoiced).toBe(0);
    expect((await (await summary("currency=NGN&branch=Ikeja")).json()).all.receivable).toBe(100000000);
    expect((await (await summary("currency=NGN&branch=Other")).json()).all.receivable).toBe(0);
    const {token}=await books({action:"requestInvoice",id,validDays:7,guest:true});
    expect(token).toHaveLength(129);
    await buyer("invoice",token.slice(0,65)+"0".repeat(64),"view",404);
    browser.jar=new Map();
    try{
      expect(await buyer("invoice",token,"view")).toMatchObject({requestedDeposit:30000000,appliedDeposit:0,deposit:30000000,typeface:"Serif",spacing:"Compact"});
      const simulate=async(testCommand:object)=>{
        const response=await invoiceReview(new Request("https://fixture.invalid/api/review-invoice",{
          method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token,action:"view",testCommand})
        }));
        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toContain("no-store");
        return response.json();
      };
      const card={adapter:"card",scenario:"approve",reference:randomUUID(),amount:70000000,expected:100000000,reverses:null};
      expect((await simulate(card)).simulation.balance).toBe(30000000);
      expect((await simulate(card)).simulation.events).toHaveLength(1);
      const pending={adapter:"transfer",amount:30000000,expected:30000000,reverses:null,reference:randomUUID()};
      expect((await simulate(pending)).simulation.pending.amount).toBe(30000000);
      const result=await simulate({...pending,scenario:"receive",reference:randomUUID(),resolves:pending.reference});
      expect(result).toMatchObject({simulation:{guest:true,balance:0},paid:0,receipts:[]});
    }finally{browser.jar=owner;}
    expect((await books()).documents.find((d:{id:string})=>d.id===id).paid).toBe(0);
  });

  it("follows an offer through buyer acceptance, milestone collection, reversal and private link revocation",async()=>{
    const {id:contact}=await books({action:"contact",kind:"customer",name:"Synthetic client"});
    const {id:item}=await books({action:"item",kind:"service",name:"Design",sku:"DESIGN",unit:"project",price:100000000,currency:"NGN"});
    const {id}=await books({action:"quote",contact,due:"2099-01-01",currency:"NGN",customerOrder:"PO-77",depositRate:7000,
      lines:[{item,quantity:1,price:100000000,description:"Artwork and delivery"}],reference:"Internal only"});
    await books({action:"send",id});
    const link=await books({action:"share",id});
    expect(await buyer("quote",link.token,"accept")).toMatchObject({customerOrder:"PO-77",state:"accepted"});
    await buyer("quote",link.token,"accept",404);
    const plan=[{label:"Deposit",amount:70000000,due:"2098-01-01"},{label:"Review",amount:20000000,due:"2098-02-01"},
      {label:"Handover",amount:10000000,due:"2098-03-01"}];
    const key=randomUUID(),input={action:"issueMilestones",id,plan};
    const first=await books(input,200,key);
    expect(await books(input,200,key)).toMatchObject({id:first.id,replay:true});
    await books({...input,plan:plan.slice(0,2)},409,key);
    const desk:Desk=await books();
    const stages=desk.documents.filter(d=>d.source===id);
    expect(stages).toHaveLength(3);
    const selected=stages.find(d=>d.body.milestone?.position===2)!;
    const {token}=await books({action:"requestInvoice",id:selected.id,validDays:7});
    const test=async(testCommand:object)=>{
      const response=await invoiceReview(new Request("https://fixture.invalid/api/review-invoice",{
        method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({token,action:"view",testCommand})
      }));
      expect(response.status).toBe(200);
      return response.json();
    };
    const transfer={reference:randomUUID(),adapter:"transfer",amount:20000000,reverses:null,expected:20000000};
    expect((await test(transfer)).simulation.pending.amount).toBe(20000000);
    const confirmed=await test({...transfer,resolves:transfer.reference,reference:randomUUID(),scenario:"receive"});
    expect(confirmed.simulation.balance).toBe(0);
    expect(confirmed.paid).toBe(0);
    const {id:receipt}=await books({action:"payment",id:selected.id,method:"Cash",amount:5000000,reference:randomUUID()});
    const guest=await buyer("invoice",token,"view");
    expect(guest).toMatchObject({number:selected.number,customerOrder:"PO-77",milestone:{label:"Review"},balance:15000000,
      receipts:[{amount:5000000,balance_after:15000000}]});
    expect(JSON.stringify(guest)).not.toMatch(/Internal only|Handover|Synthetic client/);
    await books({action:"reverse",id:receipt,reason:"Synthetic correction"});
    expect(await buyer("invoice",token,"view")).toMatchObject({balance:20000000,receipts:[]});
    const {createApiKey,revokeApiKey}=await import("@/lib/business/apiKeyService");
    const {GET:list}=await import("@/app/api/v1/business/books/invoices/route");
    const client=await createApiKey(company,actor,"Test accounting","sandbox");
    const fetchList=(secret=client.key,path="")=>list(new Request("https://fixture.invalid/api/v1/business/books/invoices"+path,
      {headers:{authorization:"Bearer "+secret}}));
    expect((await fetchList()).status).toBe(403);
    const grant={action:"sandboxPlan",version:0,credential:client.id},request=randomUUID();
    await books(grant,200,request);
    expect((await books(grant,200,request)).replay).toBe(true);
    await books(grant,409);
    const response=await fetchList();
    expect(response.status).toBe(200);
    const payload=await response.json();
    expect(payload.invoices.some((i:{number:string})=>i.number===selected.number)).toBe(true);
    expect(JSON.stringify(payload)).not.toMatch(/contact|body|Synthetic client|Internal only/);
    for(const invalid of ["?page=0","?currency=ZZZ","?currency=USD&currency=NGN","?view=summary&page=1","?view=other"]){
      expect((await fetchList(client.key,invalid)).status).toBe(400);
    }
    expect((await fetchList(client.key,"?view=summary")).status).toBe(403);
    const filtered=await (await fetchList(client.key,"?currency=NGN")).json();
    expect(filtered.invoices.some((i:{number:string})=>i.number===selected.number)).toBe(true);
    expect(filtered.invoices.every((i:{currency:string})=>i.currency==="NGN")).toBe(true);
    const foreign=await (await fetchList(client.key,"?currency=USD")).json();
    expect(foreign.invoices.some((i:{number:string})=>i.number===selected.number)).toBe(false);
    await books({action:"sandboxPlan",version:1,credential:null});
    expect((await fetchList()).status).toBe(403);
    await books({...grant,version:2});
    await revokeApiKey(client.id,company,actor);
    expect((await fetchList()).status).toBe(401);
    await books({action:"revokeInvoice",id:selected.id});
    await buyer("invoice",token,"view",404);
    await query("UPDATE sessions SET expires_at=now() WHERE user_id=$1",[actor]);
    await books(input,401,key);
    expect((await query("SELECT id FROM transactions WHERE user_id=$1",[actor])).rowCount).toBe(0);
  });
});
