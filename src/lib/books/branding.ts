import {deflateSync} from "node:zlib";
import type {Pool} from "pg";
import {check} from "./math";

// Fixed RGBA input, no user-supplied file structure, metadata or remote URL.
// Use PNG's standard CRC-32 over each chunk type and its data.
function chunk(type:string,data:Buffer){
  const bytes=Buffer.concat([Buffer.from(type,"ascii"),data]);
  let crc=0xffffffff;
  for(const byte of bytes){
    crc^=byte;
    for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  const length=Buffer.alloc(4),checksum=Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  checksum.writeUInt32BE((crc^0xffffffff)>>>0);
  return Buffer.concat([length,bytes,checksum]);
}
export function documentPng(input:unknown){
  check(typeof input==="string"&&input.length===43008,"Use a 144 by 56 pixel document logo.");
  const pixels=Buffer.from(input,"base64");
  check(pixels.length===144*56*4&&pixels.toString("base64")===input,"Invalid logo pixels.");
  const header=Buffer.alloc(13);
  header.writeUInt32BE(144);header.writeUInt32BE(56,4);header[8]=8;header[9]=6;
  const rows=Buffer.alloc(577*56);
  for(let y=0;y<56;y++)pixels.copy(rows,577*y+1,576*y,576*(y+1));
  return Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",header),
    chunk("IDAT",deflateSync(rows)),chunk("IEND",Buffer.alloc(0))]).toString("base64");
}
export async function customerLogo(db:Pick<Pool,"query">,company:string,digest?:string):Promise<string|undefined>{
  if(!digest)return;
  return (await db.query("SELECT png FROM business_books.document_logos WHERE company=$1 AND digest=$2",[company,digest])).rows[0]?.png;
}
