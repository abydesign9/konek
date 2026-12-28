import {expect,it} from "vitest";
import {visibleAdminPage} from "@/lib/admin/navigation";
import {invoiceLayouts} from "./model";

it("keeps staff navigation tied to grants",()=>{
 const support={role:"support",registration:true,grants:["support.reply"]};
 expect(visibleAdminPage("/admin/dashboard/support",support)).toBe(true);
 expect(visibleAdminPage("/admin/dashboard?range=mtd",support)).toBe(false);
 expect(visibleAdminPage("/admin/dashboard/transactions",support)).toBe(false);
 expect(visibleAdminPage("/admin/registration",support)).toBe(false);
 expect(visibleAdminPage("/admin/registration",{...support,grants:["cac.review","cac.process"],registration:false})).toBe(false);
 expect(visibleAdminPage("/admin/registration",{...support,grants:["cac.process"]})).toBe(true);
 expect(visibleAdminPage("/admin/audit",{...support,grants:["roles.manage"]})).toBe(false);
 expect(visibleAdminPage("/admin",{...support,role:""})).toBe(false);
});
it("offers fifteen distinct invoice layouts",()=>{
 expect(invoiceLayouts).toHaveLength(15);
 expect(new Set(invoiceLayouts).size).toBe(15);
});
