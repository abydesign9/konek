export function parseNaira(value:string) {
  if (!/^\d{1,14}(\.\d{1,2})?$/.test(value)) return null;
  const [whole,fraction=""]=value.split(".");
  const amount=Number(whole+fraction.padEnd(2,"0"));
  return Number.isSafeInteger(amount)&&amount>0?amount:null;
}
