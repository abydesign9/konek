import {check} from "./math";
export type Data=Record<string,unknown>;
export const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
export function text(v:unknown,max=120,required=false){
  if(v==null)v="";
  check(typeof v==="string"&&v.length<=max&&(!required||v.trim().length>0)&&!/[\x00-\x08\x0b-\x1f]/.test(v),"Check required fields and length.");
  return v.trim();
}
export function choose(v:unknown,list:string[]){
  check(typeof v==="string"&&list.includes(v),"Choose a valid option.");return v;
}
export function date(v:unknown){
  const s=text(v,10,true);
  check(/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s),"Choose a valid date.");
  return s;
}
export function data(v:unknown):Data{
  check(v&&typeof v==="object"&&!Array.isArray(v));return v as Data;
}
