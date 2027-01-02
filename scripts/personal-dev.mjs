// Local Personal checkout only. Never fall back to a configured remote database.
import {spawnSync} from "node:child_process";
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd(),true);
const env=process.env;
const db=new URL(env.DATABASE_URL||"postgres://invalid/");
if(env.VERCEL||env.VERCEL_ENV||env.NODE_ENV==="production"||
   (env.APP_ENV&&!["development","local","test"].includes(env.APP_ENV))||
   env.KONEK_LIVE_ROUTES?.trim()||!["postgres:","postgresql:"].includes(db.protocol)||
   !["localhost","127.0.0.1","[::1]"].includes(db.hostname)||
   db.pathname!=="/konek_synthetic"||db.username!=="konek_fixture"||
   [...db.searchParams].some(([key,value])=>!(key==="host"&&value.startsWith("/")||key==="sslmode"&&value==="disable"))){
  throw new Error("Use the isolated local konek_synthetic database with the konek_fixture role.");
}
const child=spawnSync(process.execPath,["node_modules/next/dist/bin/next","dev","--webpack","--hostname","127.0.0.1"],{
  stdio:"inherit",env:{...env,APP_ENV:"local",RAVIION_ISOLATED_CHECKOUT:"true",NEXT_PUBLIC_TEST_CHECKOUT:"true",
    ENABLE_MOCKS:"false",KONEK_PROVIDER_DISABLED:"true",KONEK_PROGRAMME_REVOKED:"true"}
});
process.exitCode=child.status??1;
