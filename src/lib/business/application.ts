const categories=["sme","hr_bulk","reward_platform","travel_corporate","white_label"];
const products=["distributions","collections","cards","travel","funding","vendor_payments"];
export class InvalidApplication extends Error {}
export function parseApplication(data:unknown) {
  if (!data || typeof data!=="object") throw new InvalidApplication("Enter your business details.");
  const input=data as Record<string,unknown>;
  const text=(key:string,max:number,min=2)=>{
    const value=input[key];
    if(typeof value!=="string" || value.trim().length<min || value.length>max || Array.from(value).some(c=>c.charCodeAt(0)<32))
      throw new InvalidApplication("Check the "+key+" field.");
    return value.trim();
  };
  const names=(key:string)=>{
    const list=input[key];
    if (!Array.isArray(list) || !list.length || list.length>20 ||
        list.some(n=>typeof n!=="string" || n.trim().length<2 || n.length>120 || Array.from(n as string).some(c=>c.charCodeAt(0)<32)))
      throw new InvalidApplication("Enter one to twenty names for "+key+".");
    return list.map((n:string)=>n.trim());
  };
  const requested=input.products;
  if (!Array.isArray(requested) || !requested.length || requested.length>products.length ||
      new Set(requested).size!==requested.length || requested.some(p=>!products.includes(p)))
    throw new InvalidApplication("Choose the products you need.");
  const businessType=text("businessType",32),regNumber=text("regNumber",40).toUpperCase().replace(/\s+/g,"");
  const authorityRef=text("authorityRef",80);
  const volume=text("monthlyNgn",18,1);
  if (!/^\d{1,13}([.]\d{1,2})?$/.test(volume)) throw new InvalidApplication("Enter a positive monthly amount in NGN.");
  const [whole,fraction=""]=volume.split(".");
  const monthlyMinor=Number(whole+fraction.padEnd(2,"0"));
  if (!Number.isSafeInteger(monthlyMinor) || monthlyMinor<1 || !categories.includes(businessType) ||
      input.jurisdiction!=="NG" || !/^[A-Z0-9][A-Z0-9/-]{2,39}$/.test(regNumber) ||
      !/^[A-Za-z0-9_.:-]{6,80}$/.test(authorityRef) || input.consent!==true)
    throw new InvalidApplication("Check your registration, authority reference and consent.");
  const brand=input.brand?text("brand",80):null;
  return {brand,legalName:text("legalName",160),regNumber,businessType,jurisdiction:"NG",
    products:requested as string[],details:{activity:text("activity",300),monthlyMinor,authorityRef,
      directors:names("directors"),owners:names("owners")}};
}
