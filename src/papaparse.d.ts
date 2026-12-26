declare module "papaparse" {
 export function parse(input:string, options:{skipEmptyLines:"greedy";delimiter:string}):{data:string[][];errors:unknown[]};
}
