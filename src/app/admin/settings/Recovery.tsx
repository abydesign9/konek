"use client";
import {useState} from "react";
import {useAdminAccess} from "@/components/AdminAccess";

export function Recovery(){
 const {role,grants}=useAdminAccess();
 const [busy,lock]=useState(false),[message,say]=useState("");
 if(role!=="super_admin"||!grants.includes("admin_users.manage"))return null;
 return <details className="rv-surface mb-6">
  <summary className="cursor-pointer font-semibold">Staff authenticator recovery</summary>
  <p className="my-3">Confirm the requester’s identity through a separate trusted channel. Approval closes all staff sessions for that account and permanently revokes its old authenticator.</p>
  <form className="grid gap-3" onSubmit={async e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const body=Object.fromEntries(new FormData(form));
    if(!confirm("Revoke access for "+body.email+" and require fresh pairing?"))return;
    lock(true);say("");
    try{
     const res=await fetch("/api/admin/settings/recovery",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,verified:body.verified==="on"})});
     const data=await res.json();
     if(res.ok){form.reset();say("Old access revoked. Ask the requester to check approval in the original browser.");}
     else say(data.error||"Review unavailable.");
    }catch{say("Could not confirm approval. Check the audit trail before retrying.");}
    finally{lock(false);}
  }}>
   <label>Staff email<input className="block w-full border p-3" type="email" name="email" required/></label>
   <label>Recovery request ID<input className="block w-full border p-3" name="request" required/></label>
   <label>Verification case reference<input className="block w-full border p-3" name="evidence" placeholder="SR-16" required/></label>
   <label>Your latest authenticator code<input className="block w-full border p-3" name="code" type="password" autoComplete="one-time-code" inputMode="numeric" maxLength={6} required/></label>
   <label><input type="checkbox" name="verified" required/> I independently verified the identity and request.</label>
   <button disabled={busy} className="rv-ctl">Revoke old access and allow pairing</button>
   <p role="status">{message}</p>
  </form>
 </details>;
}
