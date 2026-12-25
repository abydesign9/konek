// A supplier can report pending or failed with HTTP 200. Follow the actual
// transaction instead of treating a successful request as delivery.
export function receiptOutcome(status:number,body:unknown) {
  const data=body as {txnId?:unknown;error?:unknown}|null;
  if(status>=200 && status<300 && typeof data?.txnId==="string" &&
      /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.txnId)) {
    return {kind:"receipt",href:"/wallet/receipt/"+data.txnId} as const;
  }
  if([400,401,402,403,423,428,429].includes(status) && typeof data?.error==="string") {
    return {kind:"rejected",message:data.error} as const;
  }
  return {kind:"unconfirmed"} as const;
}
