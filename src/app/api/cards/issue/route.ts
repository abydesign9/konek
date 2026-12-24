import {serveCards} from "@/lib/cards/http";
export async function POST(req:Request){return serveCards(req,false,true);}
