import {serveCards} from "@/lib/cards/http";
export async function GET(req:Request){return serveCards(req,false);}
export async function POST(req:Request){return serveCards(req,false);}
