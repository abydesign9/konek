import {randomUUID} from "node:crypto";
import {withTransaction} from "@/lib/db";
import {allowed} from "@/lib/admin/governance";
import {sampleProof} from "./sample";
import {previewRequested,testAccess,testCharge} from "./testing";
import {encryptJson,decryptJson} from "@/lib/crypto/pii";
import {sealDocument,openDocument} from "./document";
import {check,integer} from "@/lib/books/math";
import {today} from "@/lib/books/model";
import {proofCode,config,corrections,initial,price,text,ticketStates,transitions,validate,visible,type Config,type Answers} from "./model";

type Input=Record<string,unknown>;
type Scope={actor:string;company?:string;staff:boolean};
const valid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const date=(value:unknown)=>{
 const d=text(value,10);
 check(/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d),"Check the date.");
 return d;
};
const safeConfig=(c:Config,internal:boolean)=>internal?c:{
 name:c.name,category:c.category,description:c.description,eligibility:c.eligibility,requirements:c.requirements,
 instructions:c.instructions,terms:c.terms,duration:c.duration,fields:c.fields.filter(f=>!f.archived&&!f.disabled),categories:c.categories
};
export async function registration({actor,company,staff}:Scope,b:Input={}){
 return await withTransaction(async db=>{
   const rows=async(sql:string,...values:unknown[])=>(await db.query(sql,values)).rows;
   const one=async(sql:string,...values:unknown[])=>(await rows(sql,...values))[0];
   const action=b.action??"list";
   check(valid(actor)&&typeof action==="string","Invalid request.");
   const admin=staff?await allowed(db,actor):null;
   const grants:string[]=admin?.grants.filter((s:string)=>s.startsWith("cac.")).map((s:string)=>s.slice(4))??[];
   const can=(...keys:string[])=>staff&&keys.some(k=>grants.includes(k));
   const permit=(test:boolean)=>check(test,"Access denied.",403);
   let identity;
   if(staff)permit(!!admin?.user&&grants.length>0);
   else{
     check(valid(company),"Choose a business.",403);
     identity=await one(`SELECT b.legal_name,b.brand_name,b.management_only,b.kyb_status,
       g.registered_name,g.registration_number,g.verification FROM business_accounts b
       JOIN users u ON u.id=b.owner_user_id LEFT JOIN assisted.upgrades g ON g.company=b.id
       WHERE b.id=$1 AND b.owner_user_id=$2 AND b.kyb_status IN ('pending','verified') AND u.status='active'
       AND u.kyc_status='verified' AND identity_tier(u)>=1 FOR UPDATE OF b`,company,actor);
     permit(!!identity);
   }
   const fixture=await testAccess(one,staff?admin!.user:actor);
   if(process.env.VERCEL_ENV==="preview"||process.env.CAC_TEST_MODE==="true")permit(fixture);
   const audit=async(id:string,op:string)=>rows("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'assisted_registration',$3,$4)",actor,"registration_"+op,id,{staff});
   if(action==="publish"){
     permit(can("manage"));
     const code=text(b.code,24),enabled=b.enabled===true;
     check(code!==proofCode,"The registered-company evidence channel is separate from priced services.");
     check(/^[A-Z][A-Z0-9_-]{1,23}$/.test(code));
     const c=b.config as Config;
     config(c,enabled);
     check(!enabled||b.authorised===true,"Confirm operational authorisation before enabling the service.");
     await one("SELECT pg_advisory_xact_lock(hashtext($1))","assisted:"+code);
     const old=await one("SELECT max(version) AS v FROM assisted.services WHERE code=$1",code);
     check((old.v??0)===b.version,"Service changed. Reload before editing.",409);
     await rows("INSERT INTO assisted.services(code,version,config,enabled,effective,author) VALUES($1,$2,$3,$4,$5,$6)",
       code,Number(b.version)+1,c,enabled,date(b.effective),actor);
     await audit(actor,"publish_"+code);
     return {code};
   }
   const serviceRows=await rows(`SELECT DISTINCT ON(code) code,version,config,enabled,effective::text FROM assisted.services
     WHERE $1::boolean OR effective<=$2 ORDER BY code,version DESC`,can("manage"),today());
   const services=serviceRows.filter(s=>s.code!==proofCode).map(s=>{
     const c:Config=s.config.fields?s.config:initial(s.config.name,s.code);
     return {...s,config:safeConfig(c,can("manage")),total:s.enabled?price(c.costs).total:null};
   });
   const officers=can("manage","support")?await rows(`SELECT DISTINCT a.id,a.role FROM admin_users a JOIN admin_role_permissions p ON p.role_name=a.role
     WHERE a.active AND p.permission_key IN ('cac.process','cac.support') ORDER BY a.role,a.id`):[];
   const event=async(id:string,stage:string,kind:string,message:string,internal=false)=>{
     await rows("INSERT INTO assisted.events(application,actor,staff,internal,kind,stage,body) VALUES($1,$2,$3,$4,$5,$6,$7)",id,actor,staff,internal,kind,stage,encryptJson(message,"event:"+id));
     await audit(id,kind);
   };
   if(action==="existingProof"){
     permit(!staff&&!identity?.management_only&&identity?.kyb_status==="pending");
     check(await one("SELECT 1 FROM business_applications WHERE business_id=$1 AND applicant_id=$2",company,actor),"Open an existing application.");
     check(!await one("SELECT 1 FROM assisted.cases WHERE company=$1 AND code=$2",company,proofCode),"Open the existing evidence record.",409);
     const id=randomUUID();
     await rows(`INSERT INTO assisted.cases(id,company,owner_id,code,version,price,answers,payment)
       VALUES($1,$2,$3,$4,1,$5,$6,'Not applicable')`,id,company,actor,proofCode,price(initial("","BN").costs),encryptJson({},"answers:"+id));
     await event(id,"Draft","existingProof","Add the documents requested by the verification team.");
     return {id};
   }
   if(action==="start"){
     permit(!staff&&identity?.management_only);
     const service=serviceRows.find(s=>s.code!==proofCode&&s.code===b.code&&s.version===b.version&&(s.enabled||(["BN","LTD"].includes(s.code)&&b.draftOnly===true)));
     check(service&&!identity?.registration_number,"Service unavailable or version changed.",409);
     check(!await one("SELECT 1 FROM assisted.cases WHERE company=$1 AND stage NOT IN ('Rejected','Cancelled','Refunded')",company),"Continue the existing application.",409);
     const id=randomUUID();
     await rows(`INSERT INTO assisted.cases(id,company,owner_id,code,version,price,answers)
       VALUES($1,$2,$3,$4,$5,$6,$7)`,id,company,actor,service.code,service.version,price(service.enabled?service.config.costs:initial(service.config.name,service.code).costs),encryptJson({},"answers:"+id));
     await event(id,"Draft","start","Application saved.");
     return {id};
   }
   const broad=can("manage","finance","audit","verify","support");
   const cases=await rows(`SELECT a.id,a.number::text,a.stage,a.payment,a.code,a.version,a.officer,a.revision,a.created_at,a.updated_at,a.completed_at,
     (a.price->>'total')::float8 AS total,CASE WHEN $5 THEN a.price END AS price,
     (SELECT count(*)::int FROM assisted.events e WHERE e.application=a.id AND NOT internal AND e.staff<>$2 AND
       CASE WHEN $2 THEN e.id>coalesce((SELECT last_event FROM assisted.staff_reads WHERE application=a.id AND officer=$1),0)
       ELSE e.created_at>coalesce(a.customer_read,'epoch') END) AS unread,
     (SELECT count(*)::int FROM assisted.tickets t JOIN assisted.services s ON s.code=a.code AND s.version=a.version
       WHERE t.application=a.id AND t.status NOT IN ('Resolved','Closed') AND (s.config->>'responseHours')::int>0
       AND t.created_at+((s.config->>'responseHours')::int*interval '1 hour')<now()) AS overdue_tickets,
     (SELECT avg(extract(epoch FROM (resolved_at-created_at))/3600)::float8 FROM assisted.tickets t WHERE t.application=a.id AND resolved_at IS NOT NULL) AS resolution_hours,
     (SELECT count(*)::int FROM assisted.tickets t WHERE t.application=a.id AND status NOT IN ('Resolved','Closed')) AS open_tickets
     FROM assisted.cases a WHERE ($2 AND ($3 OR a.officer=$1) AND a.submitted IS NOT NULL AND NOT EXISTS
       (SELECT 1 FROM business_accounts w LEFT JOIN business_team_members m ON m.business_account_id=w.id AND m.user_id=$6 AND m.status='active'
        WHERE w.id=a.company AND (w.owner_user_id=$6 OR m.user_id IS NOT NULL)))
     OR (NOT $2 AND a.company=$4 AND a.owner_id=$1) ORDER BY a.updated_at DESC`,actor,staff,broad,company??null,can("finance","audit","manage"),admin?.user??null);
   const state={services,cases,grants,officers,identity,fixture,sampleOnly:previewRequested()};
   if(action==="list"&&!b.id)return state;
   const id=b.id;
   check(valid(id),"Choose an application.");
   const item=cases.find(a=>a.id===id);
   permit(!!item);
   const a=await one(`SELECT a.*,s.config FROM assisted.cases a JOIN assisted.services s USING(code,version)
     WHERE a.id=$1 FOR UPDATE OF a`,id);
   check(a&&a.revision===item!.revision,"Application changed. Refresh and try again.",409);
   const processCase=can("manage")||can("process")&&a.officer===actor;
   const inspect=!staff||processCase||can("verify");
   const conversation=!staff||processCase||can("support");
   const proof=a.code===proofCode;
   const c:Config=proof?{...initial("Business verification documents","BN"),fields:[],requirements:"Upload the evidence requested by the verification team.",
     terms:"Only share documents you are authorised to submit.",duration:"Subject to verification",instructions:"This does not create a new business or submit a CAC filing."}:a.config.fields?a.config:initial(a.config.name,a.code);
   const files=await rows(`SELECT id,category,slot,version,status,mime,size_bytes,created_at,author,storage_key,ticket::text
     FROM assisted.files WHERE application=$1 ORDER BY created_at DESC`,id);
   const current=files.filter((f,i)=>!files.slice(0,i).some(x=>x.slot===f.slot&&x.category===f.category));
   const permitted=files.filter(f=>staff?(f.category==="message"?conversation:inspect):f.category!=="evidence"&&(f.category!=="official"||current.includes(f)&&["Documents available","Completed"].includes(a.stage)&&f.status==="Approved"));
   const consents=await rows(`SELECT version,service_version,case_revision,created_at FROM assisted.consents
     WHERE application=$1 ORDER BY version DESC`,id);
   const confirmed=consents.some(x=>x.version===a.content_version);
   const answers=()=>decryptJson<Answers>(a.answers,"answers:"+id);
   if(action==="list"){
     const events=await rows(`SELECT id::text,kind,staff,internal,stage,body,created_at FROM assisted.events
       WHERE application=$1 AND (NOT internal OR $2) ORDER BY created_at,id`,id,staff&&(conversation||can("audit","verify")));
     const payments=await rows("SELECT kind,amount::float8,reference,created_at FROM assisted.payments WHERE application=$1 ORDER BY created_at",id);
     const tickets=conversation?await rows("SELECT t.number::text,t.category,t.priority,t.status,t.officer,t.body,t.resolution,t.resolved_at,t.created_at,f.rating,f.comment FROM assisted.tickets t LEFT JOIN assisted.feedback f ON (t.application,t.number)=(f.application,f.ticket) WHERE t.application=$1 ORDER BY t.created_at",id):[];
     if(staff)await rows(`INSERT INTO assisted.staff_reads(application,officer,last_event) SELECT $1,$2,coalesce(max(id),0) FROM assisted.events WHERE application=$1
       ON CONFLICT(application,officer) DO UPDATE SET last_event=greatest(assisted.staff_reads.last_event,excluded.last_event)`,id,actor);
     else await rows("UPDATE assisted.cases SET customer_read=clock_timestamp() WHERE id=$1",id);
     const decision=fixture&&(!staff||can("verify","manage"))?await one("SELECT result,payee FROM assisted.test_decisions WHERE application=$1 ORDER BY revision DESC LIMIT 1",id):undefined;
     const authorised=!!await one("SELECT 1 FROM assisted.upgrades WHERE application=$1 AND authorised_at IS NOT NULL",id);
     await audit(id,"open");
     const charges=!staff&&!proof&&a.price?{government:a.price.government,passed:a.price.passed,service:a.price.service,tax:a.price.tax}:undefined;
     return {...state,detail:{...item,charges,decision,authorised,contentVersion:a.content_version,confirmed,consents:inspect?consents:[],config:{...safeConfig(c,can("manage")),templates:conversation&&staff?c.templates:[],disabledStages:staff?c.disabledStages:[]},answers:inspect?answers():undefined,
       submitted:inspect&&a.submitted?decryptJson(a.submitted,"submitted:"+id):undefined,
       files:permitted.map(f=>({id:f.id,ticket:f.ticket,slot:f.slot,category:f.category,version:f.version,mime:f.mime,size_bytes:f.size_bytes,status:f.status,created_at:f.created_at})),
       payments,events:events.map(e=>({...e,body:undefined,message:conversation||can("verify")?decryptJson(e.body,"event:"+id):""})),
       tickets:tickets.map(t=>({...t,body:undefined,comment:t.comment?decryptJson(t.comment,"feedback:"+id+":"+t.number):undefined,...decryptJson<object>(t.body,"ticket:"+id),resolution:t.resolution?decryptJson(t.resolution,"resolution:"+id):undefined}))}};
   }
   if(action==="documentAccess"){
     const f=permitted.find(f=>f.id===b.file&&f.category==="official");
     permit(!staff&&!!f);
     await rows("UPDATE assisted.downloads SET used_at=now() WHERE application=$1 AND actor=$2 AND document=$3 AND used_at IS NULL",id,actor,f.id);
     const grant=await one(`INSERT INTO assisted.downloads(application,actor,document,expires_at)
       VALUES($1,$2,$3,now()+interval '2 minutes') RETURNING id,expires_at`,id,actor,f.id);
     await audit(f.id,"document_access");
     return {grant:grant.id,expires:grant.expires_at};
   }
   if(action==="download"||action==="package"){
     const selected=action==="package"?permitted:permitted.filter(f=>f.id===b.file);
     if(action==="package")await audit(id,"package");
     permit(!!selected.length&&(action!=="package"||processCase));
     check(selected.reduce((s,f)=>s+f.size_bytes,0)<=16000000,"Download these files individually.");
     const contents=[];
     for(const f of selected){
       if(!staff&&f.category==="official"){
         permit(valid(b.grant)&&!!await one(`UPDATE assisted.downloads SET used_at=clock_timestamp()
           WHERE application=$1 AND actor=$2 AND document=$3 AND id=$4 AND used_at IS NULL AND expires_at>clock_timestamp() RETURNING id`,id,actor,f.id,b.grant));
       }
       const record=await one("SELECT payload FROM assisted.files WHERE id=$1 AND application=$2",f.id,id);
       const bytes=await openDocument(id,f,record.payload);
       contents.push({id:f.id,slot:f.slot,version:f.version,mime:f.mime,data:bytes.toString("base64")});
       await audit(f.id,"download");
     }
     return {contents,application:action==="package"?{id,answers:answers(),version:a.version,code:a.code}:undefined};
   }
   check(a.revision===integer(b.revision,2147483647,1),"This record has changed. Refresh and try again.",409);
   let stage:string=a.stage,payment:string=a.payment,message="",internal=false;
   const mutable=["Draft","Awaiting documents",...corrections].includes(stage);
   const allApproved=()=>current.filter(f=>f.category==="customer").every(f=>f.status==="Approved");
   const note=()=>text(b.message);
   const accept=async(next:Answers,version:number)=>{
     await rows(`INSERT INTO assisted.consents(application,version,case_revision,actor,service_version,answers,file_ids)
       VALUES($1,$2,$3,$4,$5,$6,$7)`,id,version,a.revision,actor,a.version,encryptJson(next,"consent:"+id+":"+version),
       current.filter(f=>f.category==="customer").map(f=>f.id));
   };
   if(action==="confirmRevision"){
     permit(!staff&&!!a.submitted&&!confirmed&&!mutable&&!proof&&["Application received","Under internal review","Name reservation in progress","Name approved","Ready for filing"].includes(stage));
     check(b.consent===true&&a.content_version===b.contentVersion,"Confirm the displayed application revision.");
     await accept(answers(),a.content_version);
     message="Owner confirmed filing details for revision "+a.content_version+".";
   }else if(action==="save"||action==="submit"){
     permit(!staff&&mutable);
     const next=validate(c.fields,b.answers as Answers,action==="submit");
     const submit=action==="submit";
     if(submit){
       check(b.consent===true,"Confirm your application and quoted total.");
       for(const f of c.fields)if(visible(f,next)&&f.type==="file"&&f.required)
         check(current.some(x=>x.category==="customer"&&x.slot===f.key&&x.status!=="Rejected"),"Upload "+f.label);
       check(!current.some(f=>f.category==="customer"&&f.status==="Rejected"),"Replace rejected files first.");
       if(proof)check(current.some(f=>f.category==="customer"),"Attach the requested evidence.");
       check(proof||a.submitted||serviceRows.some(s=>s.code===a.code&&s.enabled&&s.version===a.version),"Service terms changed. Review a new application.",409);
       stage=proof?"Under internal review":a.submitted&&payment==="Confirmed"?"Resubmitted":"Awaiting payment";
       await accept(next,a.content_version+1);
       message="Submitted revision "+(a.content_version+1)+" for review. No filing has been made.";
     }else if(!a.submitted)stage="Awaiting documents";
     await rows("UPDATE assisted.cases SET answers=$2,submitted=coalesce(submitted,$3) WHERE id=$1",id,encryptJson(next,"answers:"+id),submit?encryptJson(next,"submitted:"+id):null);
   }else if(action==="upload"){
     const category=text(b.category,20),slot=text(b.slot,100);
     permit(category==="customer"?!staff&&mutable:category==="message"?conversation:processCase&&["official","evidence"].includes(category)&&payment==="Confirmed"&&!["Completed","Rejected","Refund pending"].includes(stage));
     if(previewRequested())permit(b.sample===true&&b.data===undefined);
     if(b.sample===true){
       permit(fixture);
       b={...b,data:sampleProof().toString("base64")};
     }
     check(typeof b.data==="string"&&b.data.length<=2800000&&/^[A-Za-z0-9+/]+={0,2}$/.test(b.data),"Invalid document.");
     check(files.length<80,"Contact support about additional documents.");
     const bytes=Buffer.from(b.data,"base64");
     check(bytes.length<=2097152&&bytes.toString("base64")===b.data,"Maximum document size is 2 MB.");
     const stored=sealDocument(id,bytes);
     const ticket=b.ticket?text(b.ticket,19):null;
     if(ticket)check(category==="message"&&/^[0-9]+$/.test(ticket)&&await one("SELECT 1 FROM assisted.tickets WHERE application=$1 AND number=$2",id,ticket),"Choose this case’s complaint.");
     const version=1+(current.find(f=>f.slot===slot&&f.category===category)?.version??0);
     await rows(`INSERT INTO assisted.files(application,slot,version,category,storage_key,mime,size_bytes,author,payload,ticket)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,id,slot,version,category,stored.key,stored.mime,bytes.length,actor,stored.payload,ticket);
     message=(ticket?"Complaint #"+ticket+" · ":"")+"Uploaded "+slot+" · version "+version;
     internal=category==="evidence"||category==="official";
   }else if(action==="review"){
     permit(can("verify")&&!!a.submitted&&!["Cancelled","Refunded","Rejected","Completed","Refund pending"].includes(stage));
     const f=current.find(x=>x.id===b.file&&x.status==="Pending"&&x.category!=="message");
     check(f&&f.author!==actor,"A different officer must review the current document.");
     const verdict=text(b.status,20);
     check(["Approved","Rejected"].includes(verdict));
     message=f.slot+" · "+verdict+" · "+note();
     internal=f.category!=="customer";
     if(verdict==="Rejected"&&!internal){
       check(!["Completed","Rejected","Refunded","Cancelled","Registration approved","Certificate processing","Documents available"].includes(stage));
       stage="Document correction required";
     }
     await rows("UPDATE assisted.files SET status=$2 WHERE id=$1",f.id,verdict);
   }else if(action==="assign"){
     permit(can("manage"));
     check(valid(b.officer)&&officers.some(o=>o.id===b.officer)&&await one(`SELECT 1 FROM admin_users u JOIN admin_role_permissions p ON u.role=p.role_name
       WHERE u.id=$1 AND p.permission_key='cac.process' AND u.active`,b.officer),"Choose an active registration officer.");
     await rows("UPDATE assisted.cases SET officer=$2 WHERE id=$1",id,b.officer);
     message="Registration officer assigned.";
   }else if(action==="message"||action==="note"){
     permit(conversation&&(action!=="note"||staff));
     internal=action==="note";message=note();
   }else if(action==="complaint"){
     permit(!staff);
     const category=text(b.category,400);
     check(c.categories.includes(category),"Select a complaint category.");
     const ticket=await one(`INSERT INTO assisted.tickets(application,category,priority,body)
       VALUES($1,$2,'Normal',$3) RETURNING number`,id,category,encryptJson({subject:text(b.subject,150),description:note()},"ticket:"+id));
     message="Complaint #"+ticket.number+" opened.";
   }else if(action==="feedback"){
     permit(!staff);
     const ticket=text(b.ticket,19),rating=integer(b.rating,5,1);
     check(/^[1-9][0-9]{0,17}$/.test(ticket));
     check(await one("SELECT 1 FROM assisted.tickets WHERE application=$1 AND number=$2 AND status IN ('Resolved','Closed')",id,ticket),"Resolve this complaint before leaving feedback.");
     check(await one(`INSERT INTO assisted.feedback(application,ticket,actor,rating,comment) VALUES($1,$2,$3,$4,$5)
       ON CONFLICT DO NOTHING RETURNING ticket`,id,ticket,actor,rating,encryptJson(text(b.comment??"",500,false),"feedback:"+id+":"+ticket)),"Feedback already saved.",409);
     message="Feedback received for complaint #"+ticket;
   }else if(action==="ticket"){
     permit(conversation);
     const ticket=await one("SELECT * FROM assisted.tickets WHERE application=$1 AND number=$2 FOR UPDATE",id,text(b.ticket,19));
     const status=text(b.status,40);
     check(ticket&&ticketStates.includes(status));
     if(!staff)permit(status==="Reopened"&&["Resolved","Closed"].includes(ticket.status));
     check(status!=="Closed"||ticket.status==="Resolved","Resolve this complaint first.");
     const priority=staff?text(b.priority,20):ticket.priority;
     check(["Normal","High","Urgent"].includes(priority));
     const officer=staff&&b.officer?b.officer:ticket.officer;
     if(staff&&officer)check(officers.some(o=>o.id===officer));
     message="Complaint #"+ticket.number+" · "+status+" · "+note();
     await rows(`UPDATE assisted.tickets SET status=$2,priority=$3,officer=$4,
       resolution=CASE WHEN $2='Resolved' THEN $5 WHEN $2='Reopened' THEN NULL ELSE resolution END,
       resolved_at=CASE WHEN $2='Resolved' THEN now() WHEN $2='Reopened' THEN NULL ELSE resolved_at END WHERE number=$1`,
       ticket.number,status,priority,officer,encryptJson(note(),"resolution:"+id));
   }
   else if(action==="testCheckout"){
     permit(!staff&&fixture&&!proof&&stage==="Awaiting payment"&&!!a.submitted);
     const charge=testCharge(b,a.price.total,payment);
     await rows("INSERT INTO assisted.payments(application,reference,kind,amount,actor) VALUES($1,$2,$3,$4,$5)",id,charge.reference,charge.result,a.price.total,actor);
     payment=charge.result;
     if(payment==="Confirmed")stage="Payment confirmed";
     message="Test payment · "+payment+" · "+charge.reference+" · No funds moved.";
   }else if(action==="testDecision"){
     permit(fixture&&can("verify")&&stage==="Completed");
     const person=await one(`SELECT b.legal_name,u.full_name,g.registered_name,g.authorised_at FROM business_accounts b
       JOIN users u ON u.id=b.owner_user_id LEFT JOIN assisted.upgrades g ON g.application=$1 WHERE b.id=$2`,id,a.company);
     check(proof||person.authorised_at,"Wait for the applicant’s authorisation.");
     const previous=await one("SELECT result FROM assisted.test_decisions WHERE application=$1 ORDER BY revision DESC LIMIT 1",id);
     const result=text(b.result,20);
     check(previous?.result!=="Approved"&&(previous?.result==="Pending"?["Rejected","Approved"].includes(result):result==="Pending"),"Review the current test decision.",409);
     const payee=result==="Approved"?(proof?person.legal_name:person.registered_name):person.full_name;
     await rows("INSERT INTO assisted.test_decisions(application,revision,actor,result,payee) VALUES($1,$2,$3,$4,$5)",id,a.revision,actor,result,payee);
     message="Simulated provider decision · "+result+". No account was changed.";
   }else if(action==="payment"){
     permit(can("finance")&&fixture&&!proof);
     const result=text(b.status,20),ref=text(b.reference,80);
     check(/^TEST-[A-Za-z0-9_-]+$/.test(ref)&&b.amount===a.price.total,"Match the exact frozen test amount and reference.");
     if(result==="Refunded"){
       check(stage==="Refund pending"&&payment==="Confirmed");
       stage="Refunded";
     }else{
       check(stage==="Awaiting payment"&&["Pending","Failed","Confirmed"].includes(result)&&payment!=="Confirmed");
       if(result==="Confirmed")stage="Payment confirmed";
     }
     check(!await one("SELECT 1 FROM assisted.payments WHERE reference=$1",ref),"Already reconciled.",409);
     await rows("INSERT INTO assisted.payments(application,reference,kind,amount,actor) VALUES($1,$2,$3,$4,$5)",id,ref,result,a.price.total,actor);
     payment=result;message="Test reconciliation · "+result+" · "+ref;
   }else if(action==="refund"){
     permit(!staff&&payment==="Confirmed"&&!["Completed","Refund pending","Registration approved","Certificate processing","Documents available"].includes(stage));
     stage="Refund pending";message=note();
   }else if(action==="cancel"){
     permit(!staff&&!proof&&["Draft","Awaiting documents","Awaiting payment"].includes(stage)&&["Unpaid","Failed"].includes(payment));
     stage="Cancelled";message=note();
   }else if(action==="finishProof"){
     permit(can("verify")&&proof&&stage==="Under internal review"&&!!a.submitted);
     check(allApproved(),"Review each current document first.");
     message="Evidence reviewed. Authority and banking decisions remain separate.";
     stage="Completed";
   }else if(action==="advance"){
     permit(processCase&&payment==="Confirmed"&&!proof);
     const next=text(b.stage,80);
     const options=transitions[stage]??[];
     const extra=["Under internal review","Ready for filing","Resubmitted","Under CAC review","Application received"].includes(stage);
     check((options.includes(next)||extra&&["Rejected","Additional information required","Document correction required"].includes(next))&&!c.disabledStages.includes(next),"Stage change unavailable.",409);
     message=note();
     if(["Ready for filing","Submitted to CAC"].includes(next))check(confirmed,"The owner must confirm the current filing revision.",409);
     if(["Ready for filing","Submitted to CAC","Under CAC review","Registration approved","Documents available","Completed"].includes(next))check(allApproved(),"Review the current supporting documents first.");
     if(["Name approved","Submitted to CAC","Registration approved"].includes(next)){
       check(current.some(f=>f.category==="evidence"&&f.status==="Approved"&&f.slot===next),"Upload independently reviewed evidence for this decision.");
       message+=" · Reference "+text(b.reference,100);
     }
     if(next==="Registration approved"){
       const number=text(b.number,40).toUpperCase().replace(/\s/g,""),name=text(b.name,160),registered=date(b.date);
       check(/^[A-Z0-9][A-Z0-9/-]{2,39}$/.test(number)&&registered<=today());
       await one("SELECT pg_advisory_xact_lock(hashtext($1))","NG:"+number);
       check(!await one("SELECT 1 FROM business_accounts WHERE reg_country='NG' AND upper(replace(reg_number,' ',''))=$1 AND id<>$2",number,a.company),"Registration number already associated with a business.");
       await rows("INSERT INTO assisted.upgrades(company,application,registration_number,registered_name,registered_on) VALUES($1,$2,$3,$4,$5)",a.company,id,number,name,registered);
     }
     if(["Documents available","Completed"].includes(next))check(current.some(f=>f.category==="official"&&f.slot==="Certificate"&&f.status==="Approved"),"An independently approved certificate is required.");
     stage=next;
   }else if(action==="authorise"){
     permit(!staff&&stage==="Completed"&&b.consent===true);
     check(await one(`UPDATE assisted.upgrades SET authorised_at=now(),verification='Provider verification requested'
       WHERE application=$1 AND authorised_at IS NULL RETURNING company`,id),"Verification already requested.");
     message="Authorisation recorded. Provider review is pending. No account or balance has changed.";
   }else check(false,"Unknown registration action.");
   if(action==="save"||action==="submit"||action==="upload"&&b.category==="customer")
     await rows("UPDATE assisted.cases SET content_version=content_version+1 WHERE id=$1",id);
   await rows(`UPDATE assisted.cases SET stage=$2,payment=$3,revision=revision+1,updated_at=now(),
     completed_at=CASE WHEN $2='Completed' THEN coalesce(completed_at,now()) ELSE completed_at END WHERE id=$1`,id,stage,payment);
   await event(id,stage,action,message,internal);
   if(!internal&&action!=="save"&&(a.submitted||action==="submit")){
     const recipient=staff||action==="testCheckout"?a.owner_id:(await one("SELECT u.id FROM admin_users m JOIN users u ON lower(m.email)=lower(u.email) WHERE m.id=$1 AND m.active AND u.status='active'",a.officer))?.id;
     if(recipient)await rows(`INSERT INTO notifications(user_id,channel,kind,title,body,sent_at)
       VALUES($1,'in_app','support','Registration Centre',$2,now())`,recipient,"Application "+a.number+" has an update. Sign in to review it.");
   }
   return {id};
 });
}
