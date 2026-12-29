import {randomUUID} from "node:crypto";
import {beforeAll,expect,it} from "vitest";
import {query} from "@/lib/db";
import {addEmployeesBulk,deleteEmployee,listEmployees,NotFoundError,setEmployeeStatus,StaleEmployee,updateEmployee,validEmployee} from "./employeeService";

const actor=randomUUID(),company=randomUUID(),other=randomUUID();
const profile={fullName:"Amina A",department:"Sales",phone:"08000000001",network:"mtn"};
beforeAll(async()=>{
 if(!process.env.DATABASE_URL)return;
 if(!(await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL")).rowCount)
   throw Error("Disposable database required");
 await query("INSERT INTO users(id,email,full_name,referral_code,country_code) VALUES($1,$2,'Directory owner',$3,'NG')",[actor,actor+"@example.invalid",actor.slice(0,8)]);
 await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Directory Shop','verified','sme')",[company,actor]);
});

it("validates employee fields before persistence",()=>{
 expect(validEmployee(profile)).toBe(true);
 expect(validEmployee({...profile,phone:"not a phone"})).toBe(false);
 expect(validEmployee({...profile,fullName:"  "})).toBe(false);
 expect(validEmployee({...profile,department:"x".repeat(121)})).toBe(false);
});

it.skipIf(!process.env.DATABASE_URL)("preserves employee identity, rejects cross-company and stale writes, and records changes",async()=>{
 const another={...profile,phone:"08000000002",fullName:"Other"};
 expect(await addEmployeesBulk(company,[profile,another],actor)).toEqual({added:2,updated:0});
 const [employee]=await listEmployees(company);
 const {id,revision}=employee;
 await expect(updateEmployee(id,other,profile,actor,revision)).rejects.toThrow(NotFoundError);
 await expect(updateEmployee(id,company,another,actor,revision)).rejects.toMatchObject({code:"23505"});
 await updateEmployee(id,company,{...profile,department:"Operations"},actor,revision);
 await expect(setEmployeeStatus(id,company,"inactive",actor,revision)).rejects.toThrow(StaleEmployee);
 await expect(deleteEmployee(id,company,actor,revision)).rejects.toThrow(StaleEmployee);
 const [saved]=await listEmployees(company);
 expect(saved).toMatchObject({id,department:"Operations",status:"active"});
 await setEmployeeStatus(id,company,"inactive",actor,saved.revision);
 expect(await addEmployeesBulk(company,[profile],actor)).toEqual({added:0,updated:1});
 expect((await listEmployees(company))[0]).toMatchObject({id,status:"inactive"});
 const history=await query("SELECT actor,detail FROM audit_log WHERE entity_id=$1 AND entity='business_employee' ORDER BY id",[id]);
 expect(history.rows).toHaveLength(4);
 expect(history.rows[1]).toEqual({actor,detail:{businessId:company,fields:["department"]}});
 expect(history.rows[2].detail).toMatchObject({before:"active",after:"inactive"});
 await deleteEmployee(id,company,actor);
 expect(await listEmployees(company)).toHaveLength(1);
});

it.skipIf(!process.env.DATABASE_URL)("imports 500 employees atomically and does not partially apply conflicting rows",async()=>{
 const team=randomUUID(),entries=Array.from({length:500},(_,n)=>({...profile,phone:String(81000000000+n)}));
 await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Import Shop','verified','sme')",[team,actor]);
 expect(await addEmployeesBulk(team,entries,actor)).toEqual({added:500,updated:0});
 const duplicate={...profile,department:"Never committed"};
 await expect(addEmployeesBulk(team,[{...entries[0],department:"Never committed"},duplicate,duplicate],actor)).rejects.toMatchObject({code:"21000"});
 const after=await listEmployees(team);
 expect(after).toHaveLength(500);
 expect(after.every(e=>e.department==="Sales")).toBe(true);
 const log=await query("SELECT count(*)::int AS n FROM audit_log WHERE entity='business_employee' AND detail->>'businessId'=$1",[team]);
 expect(log.rows[0].n).toBe(500);
});
