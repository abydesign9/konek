import {readApi} from "@/lib/books/readApi";
export const dynamic="force-dynamic";
export function GET(req:Request){return readApi(req,false);}
