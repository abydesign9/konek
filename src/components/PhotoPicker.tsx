"use client";
import { useState } from "react";

export function PhotoPicker({onChange}:{onChange:(picture:string|null)=>void}) {
 const [message,setMessage]=useState("");
 async function prepare(file: File) {
   if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>5*1024*1024){
     setMessage("Choose a PNG, JPEG or WebP under 5 MB.");return;
   }
   try{
     const image=await createImageBitmap(file);
     const canvas=document.createElement("canvas");
     canvas.width=canvas.height=240;
     const ctx=canvas.getContext("2d");
     if(!ctx)throw Error();
     const side=Math.min(image.width,image.height);
     ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,240,240);
     image.close();
     onChange(canvas.toDataURL("image/jpeg",0.82));
     setMessage("Check the crop above and save your changes.");
   }catch{setMessage("Could not read this photo. Choose another image.")}
 }
 return <div className="my-3"><label className="rv-action cursor-pointer">Upload photo
 <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)void prepare(file)}}/></label>
 <button type="button" className="ml-3 text-sm" onClick={()=>{onChange("");setMessage("Save to use your initials.")}}>Use initials</button>
 <p className="text-xs" role="status">{message}</p></div>
}
