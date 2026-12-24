import {serveCards} from "@/lib/cards/http";
export async function GET(req:Request){return serveCards(req,true);}
export async function POST(req:Request){return serveCards(req,true);}
