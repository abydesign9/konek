import {it,expect,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {query} from "@/lib/db";
import {applyAsBusiness,approveBusiness} from "@/lib/business/businessService";
import {reviewInvoice} from "@/lib/books/collection";
import {financialAccess} from "@/lib/business/financialAccess";
import {read,command} from "@/lib/books/service";
import {registration} from "./service";
import {initial,type State} from "./model";

it.skipIf(!process.env.DATABASE_URL)("runs an assisted case without upgrading financial access or losing earlier records",async()=>{
 const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS safe");
 if(!db.safe)throw Error("Local synthetic socket only");
 vi.stubEnv("BUSINESS_BOOKS","true");vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,8).toString("base64"));
 const [owner,manager,reviewer,finance,support,stranger]=Array.from({length:6},()=>randomUUID());
 try{
   for(const id of [owner,manager,reviewer,finance,support,stranger]){
     const email=id+"@example.invalid";
     await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture Person',2,'verified',$3)",[id,email,id.slice(0,8)]);
     const role=({[manager]:"cac_manager",[reviewer]:"cac_verify",[finance]:"cac_finance",[support]:"cac_support"})[id];
     if(role)await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,$3)",[id,email,role]);
   }
   const input={registered:false,brand:"Test Trading"};
   const {businessAccountId:company}=await applyAsBusiness(owner,input);
   await expect(applyAsBusiness(owner,input)).rejects.toThrow();
   await expect(approveBusiness(company,manager)).rejects.toThrow();
   await expect(financialAccess(company,owner,"pay")).rejects.toThrow();
   const scope={actor:owner,company};
   const saved=await command(scope,{action:"contact",kind:"customer",name:"Retained customer"},randomUUID());
   const product=await command(scope,{action:"item",kind:"service",name:"Setup",sku:"SETUP",unit:"each",currency:"NGN",price:500},randomUUID());
   const bill=await command(scope,{action:"invoice",contact:saved.id,currency:"NGN",due:"2099-01-01",lines:[{item:product.id,quantity:1,price:500}]},randomUUID());
   const link=await command(scope,{action:"requestInvoice",id:bill.id,validDays:10},randomUUID());
   expect(await reviewInvoice(link.token,"view",null)).toMatchObject({managementOnly:true,company:"Fixture Person",brand:"Test Trading",balance:500});
   const call=(actor:string,b:Record<string,unknown>={})=>registration({actor,company,staff:actor!==owner},b);
   const cfg=initial("Fixture service","BN");
   Object.assign(cfg,{eligibility:"Synthetic",instructions:"Test only",terms:"Test terms",duration:"Test estimate",description:"Test",requirements:"Test proof"});
   cfg.fields.find(f=>f.key==="declaration")!.required=true;
   cfg.fields.push({type:"file",key:"proof",section:"Documents",label:"Proof",required:true});
   cfg.costs.fixed=500;
   const publish={action:"publish",code:"BN",config:cfg,version:1,enabled:true,effective:"2020-01-01",authorised:true};
   await expect(call(support,publish)).rejects.toThrow();
   await call(manager,publish);
   const {id}=await call(owner,{action:"start",code:"BN",version:2}) as {id:string};
   const state=async(actor:string=owner)=>(await call(actor,{id})) as unknown as State;
   const detail=async(actor:string=owner)=>(await state(actor)).detail!;
   const act=async(actor:string,action:string,values={})=>call(actor,{action,id,revision:(await detail(actor)).revision,...values});
   expect((await state()).identity).toMatchObject({legal_name:"Fixture Person",brand_name:"Test Trading",management_only:true});
   await expect(registration({actor:stranger,staff:false,company},{id})).rejects.toThrow();
   await expect(call(stranger,{id})).rejects.toThrow();
   const answers={names:"Test studio",declaration:"yes"};
   await act(owner,"save",{answers});
   await expect(call(manager,{id})).rejects.toThrow();
   await expect(act(owner,"submit",{answers,consent:true})).rejects.toThrow();
   const data=Buffer.from("%PDF-1.4\nsynthetic\n%%EOF").toString("base64");
   const upload=(actor:string,category:string,slot:string)=>act(actor,"upload",{category,slot,data});
   await expect(act(owner,"upload",{category:"customer",slot:"proof",data:Buffer.from("%PDF-1.4\n/JavaScript\n%%EOF").toString("base64")})).rejects.toThrow();
   await upload(owner,"customer","proof");
   const encoded=(await query("SELECT payload,storage_key FROM assisted.files WHERE application=$1",[id])).rows[0];
   expect(encoded.storage_key.startsWith("db/")).toBe(true);
   expect(encoded.payload.alg).toBe("aes-256-gcm");
   expect(JSON.stringify(encoded)).not.toContain(data);
   await act(owner,"submit",{answers,consent:true});
   cfg.costs.fixed=700;cfg.requirements="New requirements";
   await call(manager,{...publish,version:2});
   expect(await detail()).toMatchObject({version:2,total:500,config:{requirements:"Test proof"}});
   expect((await detail(support)).files).toEqual([]);
   expect((await detail(finance)).answers).toBeUndefined();
   const verdict=async(status:string,slot:string)=>{
     const file=(await detail(reviewer)).files.find(f=>f.slot===slot)!;
     await act(reviewer,"review",{status,file:file.id,message:"Test review"});
   };
   await verdict("Rejected","proof");
   await upload(owner,"customer","proof");
   await act(owner,"submit",{answers:{...answers,names:"Revised"},consent:true});
   expect((await detail()).submitted).toMatchObject({names:"Test studio"});
   await verdict("Approved","proof");
   const payment={status:"Confirmed",amount:500,reference:"TEST-"+randomUUID()};
   await expect(act(owner,"payment",payment)).rejects.toThrow();
   await expect(act(finance,"payment",{...payment,amount:700})).rejects.toThrow();
   await act(finance,"payment",{...payment,status:"Pending",reference:"TEST-"+randomUUID()});
   await act(finance,"payment",{...payment,status:"Failed",reference:"TEST-"+randomUUID()});
   await act(finance,"payment",payment);
   await expect(act(finance,"payment",payment)).rejects.toThrow();
   await act(owner,"message",{message:"Customer question"});
   await detail(manager);
   expect((await state(manager)).cases.find(x=>x.id===id)?.unread).toBe(0);
   expect((await state(support)).cases.find(x=>x.id===id)?.unread).toBeGreaterThan(0);
   await act(manager,"message",{message:"Officer reply"});
   await act(manager,"note",{message:"Internal secret"});
   expect(JSON.stringify(await detail())).not.toContain("Internal secret");
   await act(owner,"complaint",{category:cfg.categories[0],message:"Test",subject:"Help"});
   const ticket=(await detail()).tickets[0].number;
   await expect(act(owner,"feedback",{ticket,rating:4})).rejects.toThrow();
   await act(owner,"upload",{ticket,category:"message",slot:"Question",data});
   expect((await detail(support)).files[0].ticket).toBe(ticket);
   await act(support,"ticket",{ticket,status:"Resolved",message:"Answered",priority:"Normal"});
   await act(owner,"feedback",{ticket,rating:4,comment:"Helpful"});
   await expect(act(owner,"feedback",{ticket,rating:2})).rejects.toThrow();
   expect((await detail(support)).tickets[0]).toMatchObject({rating:4,comment:"Helpful"});
   await act(owner,"ticket",{ticket,status:"Reopened",message:"More information"});
   expect((await detail()).tickets[0].status).toBe("Reopened");
   const advance=(stage:string)=>act(manager,"advance",{stage,message:"Test only",reference:"TEST-CASE",name:"Registered fixture",number:"BN"+id.slice(0,8),date:"2020-01-01"});
   for(const s of ["Application received","Under internal review","Ready for filing"])await advance(s);
   for(const s of ["Submitted to CAC","Registration approved"]){
     await expect(advance(s)).rejects.toThrow();
     await upload(manager,"evidence",s);
     await verdict("Approved",s);await advance(s);
     if(s==="Submitted to CAC")await advance("Under CAC review");
   }
   await advance("Certificate processing");
   await upload(manager,"official","Certificate");
   const file=(await detail(manager)).files.find(f=>f.category==="official")!;
   await expect(call(owner,{id,action:"download",file:file.id})).rejects.toThrow();
   await expect(advance("Documents available")).rejects.toThrow();
   await verdict("Approved","Certificate");
   await advance("Documents available");await advance("Completed");
   expect(await call(owner,{id,action:"download",file:file.id})).toMatchObject({contents:[{data}]});
   await expect(act(reviewer,"testDecision",{result:"Pending"})).rejects.toThrow();
   await act(owner,"authorise",{consent:true});
   await expect(act(reviewer,"testDecision",{result:"Approved"})).rejects.toThrow();
   await act(reviewer,"testDecision",{result:"Pending"});
   expect((await detail()).decision).toMatchObject({payee:"Fixture Person"});
   await act(reviewer,"testDecision",{result:"Approved"});
   expect((await detail()).decision).toEqual({result:"Approved",payee:"Registered fixture"});
   await expect(act(reviewer,"testDecision",{result:"Rejected"})).rejects.toThrow();
   expect((await query("SELECT count(*)::int AS n FROM business_accounts WHERE owner_user_id=$1",[owner])).rows[0].n).toBe(1);
   expect(await reviewInvoice(link.token,"view",null)).toMatchObject({company:"Fixture Person",balance:500});
   expect((await state()).identity).toMatchObject({verification:"Provider verification requested",management_only:true,legal_name:"Fixture Person"});
   expect((await read(scope)).contacts[0].id).toBe(saved.id);
   await expect(financialAccess(company,owner,"pay")).rejects.toThrow();
 }finally{vi.unstubAllEnvs();}
},30000);

it.skipIf(!process.env.DATABASE_URL)("keeps registered-company proof private before submission, and distinct from KYB and paid filing",async()=>{
 const safe=await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL");
 if(!safe.rowCount)throw Error("Local synthetic socket only");
 const owner=randomUUID(),reviewer=randomUUID();
 vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,9).toString("base64"));
 try{
   for(const id of [owner,reviewer])await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',2,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
   await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'cac_verify')",[reviewer,reviewer+"@example.invalid"]);
   const {businessAccountId:company}=await applyAsBusiness(owner,{legalName:"Registered test",regNumber:"TEST"+owner.slice(0,8),businessType:"sme",jurisdiction:"NG",activity:"Sales",monthlyNgn:"100",
     directors:["Test Person"],owners:["Fixture Owner"],authorityRef:"TEST-ONLY",products:["collections"],consent:true});
   const scope={actor:owner,company,staff:false},staff={actor:reviewer,staff:true};
   const {id}=await registration(scope,{action:"existingProof"}) as {id:string};
   await expect(registration(scope,{action:"existingProof"})).rejects.toThrow();
   await expect(registration(scope,{action:"submit",id,revision:1,answers:{},consent:true})).rejects.toThrow();
   await registration(scope,{id,action:"upload",category:"customer",slot:"Test proof",revision:1,data:Buffer.from("%PDF-1.4\nfixture\n%%EOF").toString("base64")});
   await expect(registration(staff,{id})).rejects.toThrow();
   await registration(scope,{id,action:"submit",revision:2,answers:{},consent:true});
   const state=await registration(staff,{id}) as unknown as State;
   const file=state.detail!.files[0].id;
   await expect(registration(staff,{id,action:"finishProof",revision:3})).rejects.toThrow();
   await registration(staff,{id,action:"review",revision:3,file,status:"Approved",message:"Fixture file checked"});
   await registration(staff,{id,action:"finishProof",revision:4});
   for(const [index,result] of ["Pending","Rejected","Pending","Approved"].entries()){
     await registration(staff,{id,action:"testDecision",result,revision:5+index});
     const snapshot=await registration(scope,{id}) as unknown as State;
     expect(snapshot.detail!.decision?.payee).toBe(result==="Approved"?"Registered test":"Fixture");
   }
   await expect(approveBusiness(company,reviewer)).rejects.toThrow();
   expect((await query("SELECT kyb_status FROM business_accounts WHERE id=$1",[company])).rows[0].kyb_status).toBe("pending");
 }finally{vi.unstubAllEnvs();}
});
