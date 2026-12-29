"use client";
import {RosterUpload} from "@/components/RosterUpload";
import { businessFetch, downloadBusinessFile } from "@/lib/business/scopedFetch";

import { useEffect, useState, useRef } from "react";
import { BusinessShell } from "@/components/BusinessShell";
import { NetworkLogo } from "@/components/NetworkLogo";

interface Employee {
  id: string;
  full_name: string;
  department: string | null;
  phone: string;
  network: string;
  status: string;
  revision:string;
  created_at:string;
}

const NETWORKS = ["mtn", "glo", "airtel", "9mobile"];

export function EmployeesClient() {
  const [canManage, setCanManage] = useState(false);
  const [employees, setEmployees] = useState<Employee[] | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const visible = employees?.filter(e => (statusFilter === "all" || e.status === statusFilter) && [e.full_name,e.department,e.phone].some(v => v?.toLowerCase().includes(search.trim().toLowerCase())));
  const [showAdd, setShowAdd] = useState<"single" | "bulk" | null>(null);

  const [fullName, setFullName] = useState("");
  const [department, setDepartment] = useState("");
  const [phone, setPhone] = useState("");
  const [network, setNetwork] = useState("mtn");
  const [bulkText, setBulkText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected,select]=useState<Employee|null>(null);
  const [payroll,payAccess]=useState(false);
  const [notice,notify]=useState("");
  const [failed,fail]=useState(false);
  const version=useRef(0);
  async function load(signal?:AbortSignal){
    const id=++version.current;
    try{
      const list=await businessFetch("/api/business/employees",{signal});
      const rows=await list.json();
      if(signal?.aborted||version.current!==id)return;
      if(!list.ok||!Array.isArray(rows.employees))throw Error();
      fail(false);
      setCanManage(rows.canManage===true);
      payAccess(rows.payroll===true);
      setEmployees(rows.employees);
    }catch{
      if(!signal?.aborted&&version.current===id){fail(true);setEmployees(null);setCanManage(false);payAccess(false);}
    }
  }
  useEffect(()=>{
    const controller=new AbortController();
    void load(controller.signal);
    return ()=>controller.abort();
  },[]);
  async function save(method:string,payload:unknown,person?:Employee){
    if(saving)return;
    setSaving(true);setError(null);notify("");
    try{
      const response=await businessFetch("/api/business/employees"+(person?"/"+person.id:""),{
        method,headers:{"Content-Type":"application/json",...(person?{"x-employee-revision":person.revision}:{})},
        body:payload?JSON.stringify(payload):undefined});
      const result=await response.json();
      if(!response.ok){setError(result.error||"Could not update the directory.");return;}
      notify(method==="DELETE"?"Employee removed.":typeof result.added==="number"?
        result.added+" added · "+result.updated+" updated":"Employee saved.");
      select(null);resetForm();setBulkText("");
      await load();
    }catch{setError("Update not confirmed. Refresh the directory before retrying.");}
    finally{setSaving(false);}
  }

  function resetForm() {
    setFullName("");
    setDepartment("");
    setPhone("");
    setNetwork("mtn");
    setShowAdd(null);
    setError(null);
  }

  function addSingle(){
    return save("POST",{fullName,department:department||null,phone,network});
  }
  function addBulk(){
    const lines=bulkText.split("\n").map(l=>l.trim()).filter(Boolean);
    if(!lines.length||lines.some(l=>l.split(",").length!==4)){
      setError("Enter four columns on every row.");return;
    }
    const rows=lines.map(line=>{
      const [fullName,department,network,phone]=line.split(",").map(s=>s.trim());
      return {fullName,department,network:network.toLowerCase(),phone};
    });
    return save("POST",{rows});
  }
  function toggleStatus(e:Employee){
    return save("PATCH",{status:e.status==="active"?"inactive":"active",revision:e.revision},e);
  }
  function remove(e:Employee){
    if(confirm("Remove "+e.full_name+" from this directory?"))void save("DELETE",null,e);
  }

  return (
    <BusinessShell>
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">People</h1>
            <p className="mt-1 text-sm text-text-secondary">Manage your directory, employee benefits and payroll records.</p>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={()=>downloadBusinessFile("/api/business/employees/export")}
                className="min-h-11 rounded-xl border border-border-soft bg-white px-4 py-2 text-sm font-semibold text-indigo hover:bg-hover-tint"
              >
                Export
              </button>
              <button
                onClick={() => setShowAdd("bulk")}
                className="min-h-11 rounded-xl border border-border-soft bg-white px-4 py-2 text-sm font-semibold text-indigo hover:bg-hover-tint"
              >
                Import employees
              </button>
              <button
                onClick={() => setShowAdd("single")}
                className="min-h-11 rounded-xl bg-indigo px-4 py-2 text-sm font-semibold text-white hover:bg-indigo/90"
              >
                Add employee
              </button>
            </div>
          )}
        </div>

        {canManage && <RosterUpload employees={text=>{setBulkText(text);setShowAdd("bulk");setError(null)}}/>}
        {showAdd === "single" && (
          <div className="raviion-card-shadow mt-5 rounded-2xl bg-white p-5">
            <p className="mb-3 font-heading text-sm font-bold text-indigo">Add employee</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                aria-label="Full name" value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                className="min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm"
              />
              <input
                aria-label="Department (optional)" value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Department (optional)"
                className="min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm"
              />
              <input
                aria-label="Phone number" value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number" type="tel"
                className="min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm"
              />
              <select
                aria-label="Mobile network" value={network}
                onChange={(e) => setNetwork(e.target.value)}
                className="min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm capitalize"
              >
                {NETWORKS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button onClick={addSingle} disabled={saving} className="min-h-11 rounded-xl bg-indigo px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? "Adding…" : "Add"}
              </button>
              <button onClick={resetForm} className="rounded-lg border border-border-soft px-4 py-2 text-sm font-semibold text-indigo">
                Cancel
              </button>
            </div>
          </div>
        )}

        {showAdd === "bulk" && (
          <div className="raviion-card-shadow mt-5 rounded-2xl bg-white p-5">
            <p className="mb-1 font-heading text-sm font-bold text-indigo">Import employee list</p>
            <p className="mb-3 text-xs text-text-secondary">Enter name, department, network and phone on each line. Existing numbers update the matching employee.</p>
            <textarea
              aria-label="Employee list, one per line in name, department, network, phone order" value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={5}
              className="w-full min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm font-mono"
            />
            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button onClick={addBulk} disabled={saving} className="min-h-11 rounded-xl bg-indigo px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? "Importing…" : "Import"}
              </button>
              <button onClick={resetForm} className="rounded-lg border border-border-soft px-4 py-2 text-sm font-semibold text-indigo">
                Cancel
              </button>
            </div>
          </div>
        )}

        {notice&&<p role="status" className="my-3 text-sm font-semibold text-indigo">{notice}</p>}
        {error&&!selected&&!showAdd&&<p role="alert" className="my-3 text-sm text-red-600">{error}</p>}
        {failed&&<div role="alert" className="my-5">Directory unavailable. Check your access. <button className="rv-ctl" onClick={()=>void load()}>Retry</button></div>}
        {selected&&<EmployeeProfile person={selected} edit={canManage} payroll={payroll} error={error} busy={saving}
          close={()=>{select(null);setError(null)}} submit={profile=>void save("PATCH",{profile,revision:selected.revision},selected)}/>}
        <div className="raviion-card-shadow mt-5 overflow-hidden rounded-2xl bg-white"><h2 className="px-5 pt-5">Directory</h2>
          {employees === null && !failed && <p className="px-5 py-8 text-center text-sm text-text-secondary">Loading…</p>}
          {employees?.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-text-secondary">
              {canManage?"No employees yet. Add your first employee to start distributing benefits.":"No employees have been added yet."}
            </p>
          )}
          {employees && employees.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft p-4">
            <div className="flex flex-wrap gap-1 rounded-xl bg-indigo/5 p-1">
              {["all","active","inactive"].map(status => (
                <button key={status} type="button" aria-pressed={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-10 rounded-lg px-2 text-xs font-semibold capitalize sm:px-4 sm:text-sm ${statusFilter === status ? "bg-indigo text-white" : "text-indigo"}`}>
                  {status} {status === "all" ? employees.length : employees.filter(e => e.status === status).length}
                </button>
              ))}
            </div>
            <input type="search" aria-label="Find an employee" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, department or phone" className="min-h-11 w-full sm:max-w-xs rounded-xl border border-border-soft bg-white px-3 text-sm text-indigo" /></div>}
          {employees && employees.length > 0 && visible?.length === 0 && <p role="status" className="p-5 text-center text-sm text-text-secondary">No employees match these filters.</p>}
          {visible && visible.length > 0 && (
            <table className="konek-directory w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border-soft text-xs uppercase tracking-wide text-text-secondary">
                  <th className="px-5 py-3 font-semibold">Employee</th>
                  <th className="px-5 py-3 font-semibold">Department</th>
                  <th className="px-5 py-3 font-semibold">Phone</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  {canManage && <th className="px-5 py-3" />}
                </tr>
              </thead>
              <tbody>
                {visible.map((e) => (
                  <tr key={e.id} className="border-b border-border-soft last:border-0 hover:bg-hover-tint">
                    <td className="break-words px-5 py-3.5 font-semibold text-indigo"><span aria-hidden="true" className="mr-3 hidden h-9 w-9 place-items-center rounded-full bg-indigo/5 text-sm xl:inline-grid">{e.full_name.slice(0,1).toUpperCase()}</span><button type="button" disabled={saving} aria-haspopup="dialog" onClick={()=>{resetForm();notify("");select(e)}}
                      className="min-h-10 max-w-full break-words text-left font-semibold text-indigo underline decoration-indigo/30 underline-offset-4 hover:decoration-indigo">{e.full_name}</button></td>
                    <td className="break-words px-5 py-3.5 text-text-secondary">{e.department || "—"}</td>
                    <td className="px-5 py-3.5">
                      <span className="flex items-center gap-2">
                        <NetworkLogo network={e.network} size={20} />
                        <span className="text-text-secondary">{e.phone}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                          e.status === "active" ? "bg-raviion-green/15 text-raviion-green" : "bg-text-secondary/10 text-text-secondary"
                        }`}
                      >
                        {e.status}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right xl:whitespace-nowrap">
                        <button disabled={saving} onClick={() => toggleStatus(e)} className="mr-3 text-xs font-semibold text-indigo hover:underline">
                          {e.status === "active" ? "Deactivate" : "Activate"}
                        </button>
                        <button disabled={saving} onClick={() => remove(e)} className="text-xs font-semibold text-red-600 hover:underline">
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </BusinessShell>
  );
}

function EmployeeProfile({person,edit,payroll,close,busy,error,submit}:{
  person:Employee;edit:boolean;payroll:boolean;close:()=>void;busy:boolean;error:string|null;submit:(profile:object)=>void
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [editing,setEditing]=useState(false);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const field="block w-full rounded-xl border border-border-soft bg-white p-3 text-base text-indigo";
  return <dialog ref={dialog} aria-labelledby="employee-heading" onCancel={event=>{event.preventDefault();if(!busy)close()}}
    className="m-auto max-h-[90dvh] w-[min(92vw,32rem)] overflow-auto rounded-3xl bg-white p-0 text-indigo shadow-xl backdrop:bg-indigo/40">
    <header className="flex items-start justify-between gap-3 bg-indigo/5 p-5">
      <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide">Employee profile</p>
        <h2 id="employee-heading" className="mt-1 break-words font-heading text-xl font-bold">{person.full_name}</h2>
        <p className="mt-1 text-sm capitalize">{person.status} · Added {new Date(person.created_at).toLocaleDateString("en-GB",{dateStyle:"medium"})}</p>
      </div>
      <button type="button" disabled={busy} onClick={close} className="rv-ctl">Close</button>
    </header>
    {editing?<form className="grid gap-4 p-5 text-sm" onSubmit={event=>{
      event.preventDefault();
      submit(Object.fromEntries(new FormData(event.currentTarget)));
    }}>
      <label>Full name<input name="fullName" maxLength={120} defaultValue={person.full_name} required className={field}/></label>
      <label>Department<input name="department" maxLength={120} defaultValue={person.department||""} className={field}/></label>
      <label>Phone number<input name="phone" type="tel" required defaultValue={person.phone} className={field}/></label>
      <label>Mobile network<select name="network" defaultValue={person.network} className={field}>
        {NETWORKS.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
      <p>These changes affect the directory. Sign-in and bank details stay the same.</p>
      {error&&<p role="alert" className="text-red-600">{error}</p>}
      <div className="flex gap-3"><button disabled={busy} type="submit" className="rounded-xl bg-indigo px-4 py-3 font-semibold text-white">{busy?"Saving…":"Save changes"}</button>
        <button disabled={busy} type="button" onClick={()=>setEditing(false)} className="rv-ctl">Cancel</button></div>
    </form>:<div className="grid gap-5 p-5">
      <dl className="grid gap-4 text-sm">
        {[["Department",person.department||"Unassigned"],["Phone",person.phone],["Mobile network",person.network.toUpperCase()]].map(([label,value])=>
          <div key={label} className="flex flex-wrap justify-between gap-2 border-b border-border-soft pb-3"><dt>{label}</dt><dd className="min-w-0 break-words font-semibold">{value}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-3 text-sm">
        {edit&&<button type="button" onClick={()=>setEditing(true)} className="rounded-xl bg-indigo px-4 py-3 font-semibold text-white">Edit profile</button>}
        {payroll&&<a className="rv-ctl" href={"/business/books?view=Payroll&employee="+person.id}>Employment and pay</a>}
      </div>
    </div>}
  </dialog>;
}
