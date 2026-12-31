// Synthetic programme terms shared with the authenticated transfer engine.
export const rates:Record<string,number>={USD:1500,GBP:1950,EUR:1650};
export const familyMaximum=100000;
export function pricing(gross:number,source:string,family:boolean){
 const fee=family?0:Math.ceil(gross/200);
 return {fee,net:(gross-fee)*rates[source],rate:rates[source]};
}
export function estimate(direction:string,raw:string){
 if(!["send","receive"].includes(direction)||!/^\d{1,8}(?:\.\d{1,2})?$/.test(raw))return {error:"Use a positive amount with up to two decimal places."};
 const [whole,fraction=""]=raw.split(".");
 const minor=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 const gross=direction==="send"?minor:Math.ceil(minor/rates.GBP);
 if(gross<100||(direction==="receive"&&minor<100*rates.GBP))return {error:"The minimum is £1 or its equivalent."};
 if(gross>familyMaximum)return {error:"The maximum is £1,000 or its equivalent."};
 const terms=pricing(gross,"GBP",true);
 return {...terms,gross,rounded:direction==="receive"&&terms.net!==minor};
}
