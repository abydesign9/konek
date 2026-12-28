import {getContentPage} from "@/lib/content/contentPages";
export const dynamic="force-dynamic";
export async function GET(){
 const page=await getContentPage("homepage");
 return Response.json({page},{headers:{"Cache-Control":"no-store"}});
}
