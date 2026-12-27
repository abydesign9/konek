import {query} from "@/lib/db";

import {widgetNames} from "./widgets";
export type Widget=keyof typeof widgetNames;
export type Layout={order:Widget[];hidden:Widget[]};
export type Goal={name:string;target:number;saved:number};
export type Settings={layout:Layout;budget:number;goal:Goal|null;currency:string};
export type Setting=keyof Settings;
export type Saved<T>={value:T;revision:number};
type Personal={[K in Setting]?:Saved<Settings[K]>};

const amount=(n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
function widgets(value:unknown){
  return Array.isArray(value)&&value.length<=Object.keys(widgetNames).length&&new Set(value).size===value.length&&
    value.every(k=>typeof k==="string"&&Object.hasOwn(widgetNames,k));
}
export function validSetting(key:unknown,value:unknown){
  if(key==="currency")return typeof value==="string"&&["NGN","USD","GBP","EUR"].includes(value);
  if(key==="budget")return amount(value);
  if(key==="goal"&&value===null)return true;
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const v=value as Record<string,unknown>;
  if(key==="goal")return Object.keys(v).length===3&&typeof v.name==="string"&&!!v.name.trim()&&v.name.length<=48&&
    amount(v.target)&&v.target!==0&&amount(v.saved);
  return key==="layout"&&Object.keys(v).length===2&&widgets(v.order)&&Array.isArray(v.order)&&
    v.order.length===Object.keys(widgetNames).length&&widgets(v.hidden);
}
export async function personal(owner:string):Promise<Personal>{
  const {rows}=await query("SELECT setting,value,revision FROM raviion_personal.settings WHERE owner_id=$1",[owner]);
  return Object.fromEntries(rows.filter(r=>validSetting(r.setting,r.value)).map(r=>[r.setting,{value:r.value,revision:r.revision}]));
}
export async function updatePersonal(owner:string,key:Setting,value:unknown,revision:number){
  if(!validSetting(key,value)||!Number.isSafeInteger(revision)||revision<0)return undefined;
  const sql=revision===0?
    "INSERT INTO raviion_personal.settings(owner_id,setting,value) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING RETURNING revision":
    "UPDATE raviion_personal.settings SET value=$3::jsonb,revision=revision+1 WHERE owner_id=$1 AND setting=$2 AND revision=$4 RETURNING revision";
  const params=[owner,key,JSON.stringify(value)];
  const {rows}=await query(sql,revision?[...params,revision]:params);
  return rows[0]?.revision??null;
}
