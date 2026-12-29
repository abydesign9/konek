import {useState} from "react";
import type {Desk} from "@/lib/books/model";

export function Branding({data}:{data:Desk}){
 const prefs=data.preferences;
 const old=data.logos?.[prefs.logo];
 const [preview,set]=useState(old?"data:image/png;base64,"+old:"");
 const [pixels,store]=useState<string>(),[custom,choose]=useState(!!prefs.ink);
 const [loading,lock]=useState(false),[error,warn]=useState("");
 async function upload(file?:File){
   if(!file)return;
   lock(true);warn("");
   try{
     if(!["image/png","image/jpeg"].includes(file.type)||!file.size||file.size>2097152)throw Error();
     const bitmap=await createImageBitmap(file);
     try{
       const canvas=document.createElement("canvas");canvas.width=144;canvas.height=56;
       const g=canvas.getContext("2d");
       if(!g)throw Error();
       const ratio=Math.min(144/bitmap.width,56/bitmap.height);
       const w=bitmap.width*ratio,h=bitmap.height*ratio;
       g.drawImage(bitmap,(144-w)/2,(56-h)/2,w,h);
       store(btoa(String.fromCharCode(...g.getImageData(0,0,144,56).data)));
       set(canvas.toDataURL("image/png"));
     }finally{bitmap.close();}
   }catch{warn("Use a readable PNG or JPEG up to 2 MB. The previous logo is unchanged.");}
   finally{lock(false);}
 }
 return <section className="brand-fields">
   <h3>Document identity</h3>
   <p className="muted">Applies to new quotations and invoices. Earlier documents keep their original branding.</p>
   {preview&&<div className="bar my-3"><span role="img" aria-label="Logo preview" className="brand-logo" style={{backgroundImage:"url("+preview+")"}}/>
     <button type="button" disabled={loading} onClick={()=>{set("");store("");warn("");}}>Remove logo</button></div>}
   <label>Business logo · PNG or JPEG<input type="file" accept="image/png,image/jpeg" disabled={loading} onChange={e=>void upload(e.target.files?.[0])}/></label>
   {pixels!==undefined&&<input type="hidden" name="logoPixels" value={pixels}/>}
   {loading&&<p role="status">Preparing logo…</p>}
   {error&&<p role="alert" className="alert">{error}</p>}
   <label className="mt-3"><input type="checkbox" checked={custom} onChange={e=>choose(e.target.checked)}/>Use a custom brand colour</label>
   {custom?<label>Dark document colour<input type="color" name="ink" defaultValue={prefs.ink||"#4134b7"}/></label>:<input type="hidden" name="ink" value=""/>}
   <div className="fields mt-3">
    <label>Document font<select name="typeface" defaultValue={prefs.typeface||"Sans"}>
     <option value="Sans">Sans serif</option><option value="Serif">Serif</option><option value="Mono">Monospaced</option>
    </select></label>
    <label>Line spacing<select name="spacing" defaultValue={prefs.spacing||"Comfortable"}>
     <option>Comfortable</option><option>Compact</option>
    </select></label>
   </div>
   <p className="muted">Applies to new sales documents. Issued copies keep their original design.</p>
   <label className="mt-3">Authorised signatory (optional)<input name="signer" maxLength={80} defaultValue={prefs.signer}/></label>
   <p className="muted">This prints a name on customer documents. It does not provide a digital signature.</p>
   {loading&&<input name="preparingLogo" type="hidden" value="yes"/>}
 </section>;
}
