// The four supported wallet currencies all use two decimal places.
export function decimalMinor(value:string | number | bigint) {
  const amount = BigInt(value);
  const digits = (amount < 0n ? -amount : amount).toString().padStart(3,"0");
  return (amount < 0n ? "-" : "") + digits.slice(0,-2) + "." + digits.slice(-2);
}

export function walletAmount(value:string | number, currency:"NGN"|"USD"|"GBP"|"EUR") {
  const [whole,cents] = decimalMinor(value).split(".");
  const symbol = {NGN:"₦", USD:"$", GBP:"£", EUR:"€"}[currency];
  return symbol + whole.replace(/\B(?=(\d{3})+(?!\d))/g,",") + "." + cents;
}
