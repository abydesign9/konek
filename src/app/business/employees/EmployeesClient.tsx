"use client";
import {RosterUpload} from "@/components/RosterUpload";
import { businessFetch, downloadBusinessFile } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
import { BusinessShell } from "@/components/BusinessShell";
import { NetworkLogo } from "@/components/NetworkLogo";

interface Employee {
  id: string;
  full_name: string;
  department: string | null;
  phone: string;
  network: string;
  status: string;
}

const NETWORKS = ["mtn", "glo", "airtel", "9mobile"];

export function EmployeesClient() {
  const [businessName, setBusinessName] = useState<string | undefined>();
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

  function load() {
    businessFetch("/api/business/me")
      .then((r) => r.json())
      .then((d) => {
        setBusinessName(d.business?.legal_name);
        setCanManage(d.role === "owner" || d.role === "admin" || d.role === "hr");
      });
    businessFetch("/api/business/employees")
      .then((r) => r.json())
      .then((d) => setEmployees(d.employees ?? []));
  }
  useEffect(load, []);

  function resetForm() {
    setFullName("");
    setDepartment("");
    setPhone("");
    setNetwork("mtn");
    setShowAdd(null);
    setError(null);
  }

  async function addSingle() {
    if (!fullName.trim() || phone.length < 10) {
      setError("Name and a valid phone number are required");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await businessFetch("/api/business/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, department: department || null, phone, network }),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Could not add employee");
      return;
    }
    resetForm();
    load();
  }

  async function addBulk() {
    const rows = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, dept, net, ph] = line.split(",").map((s) => s.trim());
        return { fullName: name, department: dept || null, network: net, phone: ph };
      });
    if (rows.length === 0) {
      setError("Add at least one row");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await businessFetch("/api/business/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Could not import employees");
      return;
    }
    resetForm();
    load();
  }

  async function toggleStatus(e: Employee) {
    const next = e.status === "active" ? "inactive" : "active";
    await businessFetch(`/api/business/employees/${e.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    load();
  }

  async function remove(id: string) {
    if (!confirm("Remove this employee from your directory?")) return;
    await businessFetch(`/api/business/employees/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <BusinessShell businessName={businessName}>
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
                placeholder="Phone number"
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
            <p className="mb-3 text-xs text-text-secondary">One employee per line: name, department, network, phone</p>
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

        <div className="raviion-card-shadow mt-5 overflow-hidden rounded-2xl bg-white"><h2 className="px-5 pt-5">Directory</h2>
          {employees === null && <p className="px-5 py-8 text-center text-sm text-text-secondary">Loading…</p>}
          {employees?.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-text-secondary">
              No employees yet. Add your first one to start distributing benefits.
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
                    <td className="break-words px-5 py-3.5 font-semibold text-indigo"><span aria-hidden="true" className="mr-3 hidden h-9 w-9 place-items-center rounded-full bg-indigo/5 text-sm xl:inline-grid">{e.full_name.slice(0,1).toUpperCase()}</span>{e.full_name}</td>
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
                        <button onClick={() => toggleStatus(e)} className="mr-3 text-xs font-semibold text-indigo hover:underline">
                          {e.status === "active" ? "Deactivate" : "Activate"}
                        </button>
                        <button onClick={() => remove(e.id)} className="text-xs font-semibold text-red-600 hover:underline">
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
