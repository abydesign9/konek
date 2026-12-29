"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import type {ComponentProps} from "react";

export function accountPath(path:string,business:boolean){
 if(!business)return path;
 if(["/profile","/home","/wallet"].includes(path))return "/business";
 if(path==="/login")return "/business-login";
 if(path==="/support/faq")return "/faq";
 return /^\/(kyc|settings|support|profile\/account)(?:[/?#]|$)/.test(path)?"/business-account"+path:path;
}
export function accountFetch(url:string,init?:RequestInit){
 const scoped=window.location.pathname.startsWith("/business-account/");
 return fetch(scoped?url.replace(/^\/api\//,"/api/business-account/"):url,init);
}
export default function AccountLink({href,...props}:ComponentProps<typeof Link>){
 const business=usePathname().startsWith("/business-account/");
 return <Link {...props} href={typeof href==="string"?accountPath(href,business):href}/>;
}
