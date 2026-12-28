import {it,expect} from "vitest";
import {reportFile} from "./presentation";
it("keeps each filtered record once across paginated slides and the document, escaping untrusted cells",()=>{
 const rows=[["Sales and margin","Lagos","NGN"],...Array.from({length:22},(_,i)=>["INV-"+String(i).padStart(3,"0"),"<img src=x>",i])];
 for(const format of ["slides","document"] as const){
   const html=reportFile(rows,format);
   expect(html).toContain("Sales and margin · Lagos · NGN");
   expect(html.match(/<section>/g)).toHaveLength(format==="slides"?4:1);
   expect(html.match(/<tr>/g)).toHaveLength(22);
   expect(html).not.toContain("<img");expect(html).toContain("&lt;img");
   for(const [ref] of rows.slice(1))expect(html.split(String(ref))).toHaveLength(2);
 }
});
