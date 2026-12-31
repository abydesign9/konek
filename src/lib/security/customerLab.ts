import {simulationAllowed} from "./programmes";

// Never trust a public build variable or an HTTP header as authority.
export function customerLab(){
  const socket=process.env.PGHOST;
  if(!socket?.endsWith("/konek-lab-02/run")||!socket.startsWith("/")||socket.includes("..")||
     process.env.DATABASE_URL!==`postgresql://konek_fixture@localhost:55473/konek_synthetic?host=${socket}&sslmode=disable`)return false;
  return typeof window === "undefined" && simulationAllowed() &&
    process.env.PGDATABASE==="konek_synthetic" && process.env.PGUSER==="konek_fixture" &&
    (process.env.NODE_ENV==="test" || process.env.RAVIION_CUSTOMER_LAB==="true");
}
