// Approved lab fixtures only. Never redirect to a user-supplied destination.
export const purposes=["Tuition","Application","Exam","Credentials","Accommodation"];
export const schools=[
 {id:"north",name:"Northbridge University",country:"United Kingdom",split:true,rate:2100,method:"Separate requests"},
 {id:"vale",name:"Vale College",country:"United Kingdom",split:false,rate:2090,method:"One authorised payer"}
].map(s=>({...s,currency:"GBP",reviewer:"Education lab",reviewed:"2026-12-01",expires:"2027-12-01",
 source:"https://"+s.id+".example.invalid/fees",links:purposes.map(p=>({purpose:p,url:"https://"+s.id+".example.invalid/"+p.toLowerCase()}))}));
export function currentSchool(id:string,now=Date.now()){
 return schools.find(s=>s.id===id&&Date.parse(s.reviewed)<=now&&now<Date.parse(s.expires));
}
// Synthetic invoice registry. Amount and currency cannot be chosen by a sponsor.
export function invoice(purpose:string){
 return [{reference:"LAB-5000",total:500000},{reference:"LAB-100",total:10000},{reference:"LAB-200",total:20000},
 {reference:"LAB-150",total:15000},{reference:"LAB-900",total:90000}][purposes.indexOf(purpose)];
}
export function monthlyPayment(principal:number,apr:number,months:number){
 if(![principal,apr,months].every(Number.isFinite)||principal<=0||principal>10000000||apr<0||apr>100||!Number.isInteger(months)||months<1||months>360)return null;
 const r=apr/1200;
 return Math.round((r?principal*r/(1-(1+r)**-months):principal/months)*100)/100;
}
