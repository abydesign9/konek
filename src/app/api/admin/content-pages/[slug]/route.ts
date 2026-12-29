import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { roleHasPermission } from "@/lib/admin/permissions";
import { normaliseSections } from "@/lib/content/contentPages";
import { query, withTransaction } from "@/lib/db";

const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function editor(){
  const staff=await getAdminSession();
  if(!staff)return reply({error:"Sign in required."},401);
  if(!await roleHasPermission(staff.role,"marketing.manage"))return reply({error:"Access denied."},403);
  return staff;
}

export async function GET(req:NextRequest,{params: paramsPromise}:{params: Promise<{slug:string}>}){
  const params = await paramsPromise;
  const staff=await editor();
  if(staff instanceof NextResponse)return staff;
  const version=req.nextUrl.searchParams.get("revision");
  if(version!==null&&!/^[1-9][0-9]{0,8}$/.test(version))return reply({error:"Invalid revision."},400);
  const {rows:[page]}=await query(`SELECT p.slug,r.title,r.subtitle,r.sections,r.published,r.revision,
    r.updated_at AS "updatedAt",p.revision AS "currentRevision"
    FROM content_pages p JOIN admin_page_revisions r ON r.slug=p.slug
    AND r.revision=coalesce($2::int,p.revision) WHERE p.slug=$1`,[params.slug,version]);
  if(!page&&params.slug==="homepage"&&version===null)return reply({page:{
    slug:"homepage",title:"Your money. Your next move.",subtitle:null,sections:[],published:false,revision:0,currentRevision:0
  }});
  return page?reply({page}):reply({error:"Page or revision unavailable."},404);
}

export async function PUT(req:NextRequest,{params: paramsPromise}:{params: Promise<{slug:string}>}){
  const params = await paramsPromise;
  const staff=await editor();
  if(staff instanceof NextResponse)return staff;
  const body=await req.json().catch(()=>null);
  const current=body?.currentRevision,restore=body?.restoreRevision;
  if(!Number.isSafeInteger(current)||current<(params.slug==="homepage"?0:1)||current>2147483646)return reply({error:"Reload the current revision first."},409);
  if(restore!==undefined){
    if(!Number.isSafeInteger(restore)||restore<1||restore>=current)return reply({error:"Choose an earlier revision."},400);
  }else if(typeof body.title!=="string"||!body.title.trim()||body.title.length>200||
    !(body.subtitle===null||typeof body.subtitle==="string"&&body.subtitle.length<=400)||
    typeof body.published!=="boolean"||!Array.isArray(body.sections)||body.sections.length>100||
    !body.sections.every((s:Record<string,unknown>)=>s&&typeof s.label==="string"&&s.label.length<=80&&
     typeof s.heading==="string"&&s.heading.length<=160&&typeof s.body==="string"&&s.body.length<=6000)){
    return reply({error:"Check the page title and section lengths."},400);
  }
  return withTransaction(async db=>{
    const {rows:[old]}=await db.query("SELECT revision FROM content_pages WHERE slug=$1 FOR UPDATE",[params.slug]);
    if(!old&&params.slug==="homepage"&&current===0){
      const {rows:[page]}=await db.query(`INSERT INTO content_pages(slug,title,subtitle,sections,published,updated_by)
        VALUES('homepage',$1,$2,$3::jsonb,$4,$5) ON CONFLICT DO NOTHING
        RETURNING slug,title,subtitle,sections,published,revision,revision AS "currentRevision",updated_at AS "updatedAt"`,
        [body.title,body.subtitle,JSON.stringify(normaliseSections(body.sections)),body.published,staff.adminUserId]);
      if(!page)return reply({error:"Reload the latest revision."},409);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'content_page_updated','content_page','homepage',$2)",[staff.adminUserId,{before:0,revision:1,published:page.published}]);
      return reply({ok:true,page});
    }
    if(!old)return reply({error:"Page not found."},404);
    if(old.revision!==current)return reply({error:"Someone saved a newer revision. Reload before saving."},409);
    const source=restore===undefined?body:(await db.query(
      "SELECT * FROM admin_page_revisions WHERE slug=$1 AND revision=$2",[params.slug,restore])).rows[0];
    if(!source)return reply({error:"Revision unavailable."},404);
    const {rows:[page]}=await db.query(`UPDATE content_pages SET title=$2,subtitle=$3,sections=$4::jsonb,published=$5,
      updated_by=$6,updated_at=now() WHERE slug=$1 RETURNING slug,title,subtitle,sections,published,revision,
      revision AS "currentRevision",updated_at AS "updatedAt"`,
      [params.slug,source.title,source.subtitle,JSON.stringify(restore?source.sections:normaliseSections(source.sections)),source.published,staff.adminUserId]);
    await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES($1,'content_page_updated','content_page',$2,$3)`,
      [staff.adminUserId,params.slug,{before:current,revision:page.revision,restoredFrom:restore??null,published:page.published}]);
    return reply({ok:true,page});
  });
}
