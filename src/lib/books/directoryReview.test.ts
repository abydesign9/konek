import {expect,it} from "vitest";
import {openByContact,needsStock} from "./directoryReview";
it("groups merged customers once without mixing currencies or showing draft balances",()=>{
 const d={contact:"a",currency:"NGN",total:1000,credited:100,paid:200,due:"2027-01-02",state:"issued",kind:"invoice" as const,disputed:false};
 const map=openByContact([{id:"a"},{id:"b",merged_into:"a"}],[d,{...d,contact:"b",due:"2027-01-03"},{...d,currency:"USD",disputed:true},{...d,paid:900},{...d,state:"draft"},{...d,kind:"bill"},{...d,contact:"unknown"}],"2027-01-03");
 expect(map.size).toBe(1);
 expect(map.get("a")?.get("NGN")).toEqual({amount:1400,late:700,disputed:false});
 expect(map.get("a")?.get("USD")).toEqual({amount:700,late:700,disputed:true});
});
it("counts reservations but ignores services and archived stock",()=>{
 const x={kind:"stock" as const,quantity:4,reserved:3,minimum:1};
 expect(needsStock(x)).toBe(true);
 for(const item of [{...x,reserved:2},{...x,archived:true},{...x,kind:"service" as const}])expect(needsStock(item)).toBe(false);
});
