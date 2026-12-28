import type {Pool} from "pg";
import {simulationAllowed} from "@/lib/security/programmes";

export async function syntheticBooks(db:Pick<Pool,"query">){
 if(process.env.BUSINESS_BOOKS!=="true"||!simulationAllowed())return false;
 const result=await db.query(`SELECT current_database()='konek_synthetic' AND current_user='konek_fixture'
   AND inet_server_addr() IS NULL AND current_setting('listen_addresses')='' AS allowed`);
 return result.rows[0]?.allowed===true;
}
