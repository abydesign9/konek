import { query, withTransaction } from "@/lib/db";
import type {Pool} from "pg";

export class NotFoundError extends Error {
  constructor() {
    super("Employee not found");
    this.name = "NotFoundError";
  }
}

export interface EmployeeRow {
  id: string;
  full_name: string;
  department: string | null;
  phone: string;
  network: string;
  status: string;
  created_at: string;
  revision:string;
}

export async function listEmployees(businessAccountId: string): Promise<EmployeeRow[]> {
  const { rows } = await query<EmployeeRow>(
    `SELECT id, full_name, department, phone, network, status, created_at, updated_at::text AS revision
     FROM business_employees WHERE business_account_id = $1
     ORDER BY full_name ASC`,
    [businessAccountId]
  );
  return rows;
}

export interface EmployeeInput {
  fullName: string;
  department?: string | null;
  phone: string;
  network: string;
}

export function validEmployee(row:EmployeeInput){
  return typeof row?.fullName==="string" && !!row.fullName.trim() && row.fullName.length<=120 &&
    (row.department==null||typeof row.department==="string"&&row.department.length<=120) &&
    typeof row.phone==="string" && /^\+?\d{10,15}$/.test(row.phone.trim()) &&
    ["mtn","glo","airtel","9mobile"].includes(row.network);
}

type DB=Pick<Pool,"query">;
export class StaleEmployee extends Error {}
async function record(db:DB,actor:string,company:string,id:string,action:string,detail:Record<string,unknown>){
  await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
    VALUES($1,$2,'business_employee',$3,$4)`,[actor,"business_employee_"+action,id,{businessId:company,...detail}]);
}

// One statement keeps the roster and its audit entries atomic, including imports.
// A stable order avoids taking conflicting phone locks in opposite orders.
async function store(company:string,rows:EmployeeInput[],actor:string){
  const values=rows.map(row=>({name:row.fullName.trim(),department:row.department?.trim()||null,
    phone:row.phone.trim(),network:row.network}));
  const result=await query<{id:string;inserted:boolean}>(`WITH changed AS (
    INSERT INTO business_employees(business_account_id,full_name,department,phone,network,created_by)
    SELECT $1,r.name,r.department,r.phone,r.network,$2
    FROM jsonb_to_recordset($3::jsonb) r(name text,department text,phone text,network text)
    ORDER BY r.phone
    ON CONFLICT (business_account_id,phone) DO UPDATE SET full_name=excluded.full_name,
      department=excluded.department, network=excluded.network, updated_at=clock_timestamp()
    RETURNING id,(xmax=0) AS inserted
  ), logged AS (
    INSERT INTO audit_log(actor,action,entity,entity_id,detail)
    SELECT $2::uuid::text,CASE WHEN inserted THEN 'business_employee_added' ELSE 'business_employee_updated' END,
      'business_employee',id::text,jsonb_build_object('businessId',$1::uuid,'source','directory')
    FROM changed
  ) SELECT * FROM changed`,[company,actor,JSON.stringify(values)]);
  return result.rows;
}
export async function addEmployee(company:string,row:EmployeeInput,actor:string){
  const [saved]=await store(company,[row],actor);
  return {id:saved.id};
}
export async function addEmployeesBulk(company:string,rows:EmployeeInput[],actor:string){
  const saved=await store(company,rows,actor);
  const added=saved.filter(row=>row.inserted).length;
  return {added,updated:saved.length-added};
}

type Change={profile:EmployeeInput}|{status:"active"|"inactive"}|{remove:true};
async function changeEmployee(id:string,company:string,actor:string,change:Change,revision?:string){
  return withTransaction(async db=>{
    const {rows:[previous]}=await db.query(`SELECT full_name,department,network,phone,status,updated_at::text AS revision
      FROM business_employees WHERE business_account_id=$1 AND id=$2 FOR UPDATE`,[company,id]);
    if(!previous)throw new NotFoundError();
    if(revision!==undefined&&revision!==previous.revision)throw new StaleEmployee();
    if("remove" in change){
      await db.query("DELETE FROM business_employees WHERE business_account_id=$1 AND id=$2",[company,id]);
      await record(db,actor,company,id,"deleted",{before:previous.status,after:"removed"});
    }else if("status" in change){
      if(previous.status===change.status)return;
      await db.query("UPDATE business_employees SET status=$3,updated_at=clock_timestamp() WHERE business_account_id=$1 AND id=$2",[company,id,change.status]);
      await record(db,actor,company,id,"status_changed",{before:previous.status,after:change.status,status:change.status});
    }else{
      const row=change.profile;
      const next={full_name:row.fullName.trim(),department:row.department?.trim()||null,phone:row.phone.trim(),network:row.network};
      const fields=Object.entries(next).filter(([key,value])=>previous[key]!==value).map(([key])=>key);
      if(!fields.length)return;
      await db.query(`UPDATE business_employees SET full_name=$3,department=$4,phone=$5,network=$6,updated_at=clock_timestamp()
        WHERE business_account_id=$1 AND id=$2`,[company,id,next.full_name,next.department,next.phone,next.network]);
      await record(db,actor,company,id,"updated",{fields});
    }
  });
}
export function updateEmployee(id:string,company:string,profile:EmployeeInput,actor:string,revision:string){
  return changeEmployee(id,company,actor,{profile},revision);
}
export function setEmployeeStatus(id:string,company:string,status:"active"|"inactive",actor:string,revision?:string){
  return changeEmployee(id,company,actor,{status},revision);
}
export function deleteEmployee(id:string,company:string,actor:string,revision?:string){
  return changeEmployee(id,company,actor,{remove:true},revision);
}
