import {check,integer,portion} from "@/lib/books/math";
export const proofCode="VERIFICATION";
export const types=["text","textarea","email","tel","date","number","currency","select","radio","checkbox","address","file","proprietors","directors","shareholders","percentage","declaration"];
export const fees=["government","reservation","statutory","partner","processing","paymentExpense","fixed","rateBps","tax","discount"] as const;
export type Costs=Record<typeof fees[number],number>&{passCosts:boolean};
export type Field={key:string;label:string;section:string;type:string;required?:boolean;choices?:string[];when?:string;equals?:string;disabled?:boolean;archived?:boolean;personDetails?:boolean;limit?:number};
export const complaintTypes=["Payment issues","Registration delays","Document rejection","Incorrect business information","Name reservation","Missing documents","Refunds","Registration errors","Poor service","Other"];
export const ticketStates=["Open","Assigned","In progress","Awaiting customer","Escalated","Resolved","Closed","Reopened"];
export const transitions:Record<string,string[]>={
 "Payment confirmed":["Application received"],
 "Application received":["Under internal review"],
 "Under internal review":["Name reservation in progress","Ready for filing"],
 "Name reservation in progress":["Name approved","Name rejected"],
 "Name rejected":["Name reservation in progress"],
 "Name approved":["Ready for filing"],
 "Ready for filing":["Submitted to CAC"],
 "Submitted to CAC":["Under CAC review","Queried by CAC"],
 "Under CAC review":["Queried by CAC","Registration approved"],
 "Resubmitted":["Under internal review","Under CAC review"],
 "Registration approved":["Certificate processing"],
 "Certificate processing":["Documents available"],
 "Documents available":["Completed"]
};
export const corrections=["Additional information required","Document correction required","Queried by CAC","Name rejected"];
export type Config={name:string;category:string;description:string;eligibility:string;requirements:string;instructions:string;terms:string;duration:string;fields:Field[];costs:Costs;categories:string[];templates:string[];partner:string;responseHours:number;disabledStages:string[]};
export const descriptions=["name","category","description","eligibility","requirements","instructions","terms","duration","partner"] as const;
export function initial(name:string,category:string):Config{
 const field=(key:string,label:string,section:string,type="text"):Field=>({key,label,section,type,required:false});
 return {name,category,description:"",eligibility:"",requirements:"",instructions:"",terms:"",duration:"",partner:"",
  costs:{government:0,reservation:0,statutory:0,partner:0,processing:0,paymentExpense:0,fixed:0,rateBps:0,tax:0,discount:0,passCosts:false},
  categories:complaintTypes,templates:[],disabledStages:[],responseHours:0,fields:[
   field("names","Proposed business names","Proposed names","textarea"),field("activity","Principal activities","Business activities","textarea"),
   field("address","Business address","Business address","address"),field("email","Contact email","Contacts","email"),field("phone","Telephone","Contacts","tel"),
   ...(category==="BN"?[field("proprietors","Proprietors","Proprietor information","proprietors")]:
     [field("directors","Directors","Director information","directors"),field("shareholders","Shareholders","Shareholder information","shareholders"),
      field("capital","Share capital","Share capital","currency")]),
   field("ownership","Beneficial owners, if applicable","Ownership","textarea"),
   field("declaration","I have checked these details and agree to the service terms","Declarations","declaration")
 ]};
}
export function price(c:Costs){
 for(const f of fees)integer(c[f],f==="rateBps"?10000:1e11);
 check(typeof c.passCosts==="boolean");
 const government=c.government+c.reservation+c.statutory,direct=c.partner+c.processing;
 const passed=c.passCosts?direct+c.paymentExpense:0;
 const service=c.fixed+portion(government+passed,c.rateBps)-c.discount;
 check(service>=0,"Discount exceeds the service charge.");
 return {government,direct,passed,service,expense:c.paymentExpense,tax:c.tax,total:government+passed+service+c.tax,
   contribution:service+passed-direct-c.paymentExpense};
}
export function text(v:unknown,max=2000,required=true){
 check(typeof v==="string"&&v.length<=max&&(!required||v.trim())&&!/[\x00-\x08\x0b-\x1f]/.test(v),"Check the required information and field lengths.");
 return v.trim();
}
export function config(c:Config,enabled:boolean){
 check(c&&typeof c==="object"&&c.costs&&Array.isArray(c.fields)&&c.fields.length<=80);
 for(const k of descriptions)text(c[k],k==="name"||k==="category"?100:2000,enabled&&k!=="partner");
 for(const list of [c.templates,c.categories,c.disabledStages]){
   check(Array.isArray(list)&&list.length<=40);
   for(const item of list)text(item,400);
 }
 integer(c.responseHours,8760);
 const keys=new Set<string>();
 for(const f of c.fields){
   text(f.label,180);text(f.section,100);
   check(/^[a-z][A-Za-z0-9_]{0,39}$/.test(f.key)&&!keys.has(f.key)&&!Object.hasOwn(Object.prototype,f.key)&&types.includes(f.type),"Use unique field keys beginning with a lowercase letter.");
   check(!/password|one.time code|authenticator|\botp\b/i.test(f.label),"Do not request credentials.");
   if(f.when)check(keys.has(f.when)&&!!text(f.equals,300),"Conditions must reference a previous field.");
   if(f.personDetails!==undefined)check(typeof f.personDetails==="boolean"&&(!f.personDetails||peopleTypes.includes(f.type)),"Choose a person field for contact details.");
   if(f.limit)integer(f.limit,2000,1);
   if(["select","radio"].includes(f.type)){
     check(Array.isArray(f.choices)&&f.choices.length>0&&f.choices.length<=40,"Add the available choices.");
     for(const choice of f.choices)text(choice,100);
   }
   keys.add(f.key);
 }
 check(!enabled||(c.categories.length&&c.fields.some(f=>!f.disabled&&!f.archived&&f.type==="declaration"&&f.required&&!f.when)),"Enable a required declaration and complaint categories before publishing.");
 return price(c.costs);
}
export type Answers=Record<string,string>;
export const peopleTypes=["proprietors","directors","shareholders"];
export type Person={name:string;email?:string;phone?:string;address?:string;share?:string};
export function peopleFrom(value:string):Person[]{
 if(!value)return [];
 try{const entries=JSON.parse(value);if(Array.isArray(entries))return entries;}catch{/* reject below */}
 throw new Error("Check the person details.");
}
export function displayAnswer(f:Field|undefined,value:string){
 if(!f?.personDetails||!value)return value||"—";
 return peopleFrom(value).map(p=>[p.name,p.email,p.phone,p.address,p.share&&p.share+"%"].filter(Boolean).join(" · ")).join("\n");
}
function validatePeople(f:Field,value:unknown,submit:boolean){
 const error="Check "+f.label;
 check(typeof value==="string"&&value.length<=48000,error);
 let people:Person[]=[];
 try{people=peopleFrom(value);}catch{check(false,error);}
 check(people.length<=30,error);
 const shares=f.type==="shareholders";
 let total=0;
 const result:Person[]=[];
 for(const p of people){
   check(p&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).every(k=>
     ["name","email","phone","address"].includes(k)||shares&&k==="share"),error);
   const name=text(p.name??"",180,false),email=text(p.email??"",254,false),phone=text(p.phone??"",24,false),
     address=text(p.address??"",500,false),share=text(p.share??"",6,false);
   if(!(name||email||phone||address||share))continue;
   if(submit){
     check(name.length>=2,error);
     if(email)check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),error);
     if(phone)check(/^\+?[0-9 ()-]{7,24}$/.test(phone)&&phone.replace(/\D/g,"").length>=7,error);
     if(shares){
       check(/^\d{1,3}(?:\.\d{1,2})?$/.test(share),error);
       const [whole,fraction=""]=share.split(".");
       const points=Number(whole)*100+Number(fraction.padEnd(2,"0"));
       check(points>0&&points<=10000,error);total+=points;
     }
   }
   result.push({name,email,phone,address,...(shares?{share}:{})});
 }
 check(!submit||!f.required||result.length>0,"Complete "+f.label);
 if(submit&&shares&&result.length)check(total===10000,"Shareholder percentages must total 100.");
 return result.length?JSON.stringify(result):"";
}
export function visible(f:Field,a:Answers){
 return !f.archived&&!f.disabled&&(!f.when||a[f.when]===f.equals);
}
export function validate(fields:Field[],input:Answers,submit:boolean){
 check(input&&typeof input==="object"&&!Array.isArray(input));
 const out:Answers={};
 for(const f of fields){
   if(!visible(f,out)||f.type==="file")continue;
   if(f.personDetails){
     const people=validatePeople(f,input[f.key]??"",submit);
     if(people)out[f.key]=people;
     continue;
   }
   const value=text(input[f.key]??"",f.limit||2000,false);
   if(!value){check(!submit||!f.required,"Complete "+f.label);continue;}
   const error="Check "+f.label;
   if(f.type==="email")check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value),error);
   if(f.type==="tel")check(/^\+?[0-9 ()-]{7,24}$/.test(value),error);
   if(f.type==="date")check(/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().startsWith(value),error);
   if(["number","percentage","currency"].includes(f.type))check(/^\d{1,13}(\.\d{1,2})?$/.test(value)&&(f.type!=="percentage"||Number(value)<=100),error);
   if(["checkbox","declaration"].includes(f.type))check(value==="yes",error);
   if(["radio","select"].includes(f.type))check(f.choices?.includes(value),error);
   if(["directors","proprietors","shareholders"].includes(f.type)){
     const people=value.split("\n");
     check(people.length<=30&&people.every(p=>p.trim().length>=2&&p.length<=180),error);
     if(f.type==="shareholders"){
       const shares=people.map(p=>p.match(/^.+\|\s*(\d{1,3}(?:\.\d{1,2})?)$/)?.[1]);
       check(shares.every(x=>Number(x)>0&&Number(x)<=100)&&shares.reduce((s,x)=>s+Math.round(Number(x)*100),0)===10000,"Shareholder percentages must total 100.");
     }
   }
   out[f.key]=value;
 }
 return out;
}
export type Service={code:string;version:number;enabled:boolean;effective:string;config:Config;total:number};
export type CaseRow={overdue_tickets?:number;resolution_hours?:number|null;id:string;number:string;stage:string;payment:string;code:string;version:number;officer:string|null;revision:number;created_at:string;updated_at:string;completed_at:string|null;total:number;unread:number;open_tickets:number;price?:ReturnType<typeof price>};
export type Doc={ticket?:string;id:string;category:string;slot:string;version:number;status:string;mime:string;size_bytes:number;created_at:string};
export type Ticket={rating?:number;comment?:string;number:string;category:string;status:string;priority:string;created_at:string;resolved_at:string|null;officer:string|null;subject:string;description:string;resolution?:string};
export type Detail=CaseRow&{charges?:Pick<ReturnType<typeof price>,"government"|"passed"|"service"|"tax">;contentVersion?:number;confirmed?:boolean;consents?:{version:number;service_version:number;case_revision:number;created_at:string}[];authorised?:boolean;decision?:{payee:string;result:string};config:Config;answers?:Answers;submitted?:Answers;files:Doc[];tickets:Ticket[];
 events:{id:string;kind:string;stage:string;staff:boolean;internal:boolean;message:string;created_at:string}[];
 payments:{reference:string;amount:number;kind:string;created_at:string}[]};
export type State={services:Service[];cases:CaseRow[];grants:string[];officers:{id:string;role:string}[];identity?:{legal_name:string;brand_name:string;management_only:boolean;kyb_status:string;registered_name?:string;registration_number?:string;verification?:string};detail?:Detail;sampleOnly?:boolean;fixture:boolean};

// Use the same field validation as submission. Only the latest customer upload
// in each slot can satisfy a requirement or need replacement.
export function applicationReview(fields:Field[],answers:Answers,files:Pick<Doc,"slot"|"category"|"version"|"status">[],proof:boolean){
 const issues:string[]=[];
 let values=answers;
 try{values=validate(fields,answers,true);}
 catch(err){issues.push(err instanceof Error?err.message:"Review your answers.");}
 const latest=new Map<string,typeof files[number]>();
 for(const file of files){
   if(file.category!=="customer")continue;
   const prior=latest.get(file.slot);
   if(!prior||prior.version<file.version)latest.set(file.slot,file);
 }
 for(const field of fields){
   if(field.type==="file"&&field.required&&visible(field,values)&&!latest.has(field.key))issues.push("Upload "+field.label);
 }
 for(const file of latest.values()){
   if(file.status==="Rejected")issues.push("Replace "+(fields.find(f=>f.key===file.slot)?.label??file.slot));
 }
 if(proof&&!latest.size&&!issues.some(i=>i.startsWith("Upload ")))issues.push("Attach the requested evidence.");
 return issues;
}
