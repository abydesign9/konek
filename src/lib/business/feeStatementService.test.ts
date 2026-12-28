import {expect,it,vi} from "vitest";
import {listFeeStatement} from "./feeStatementService";
const query=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/db",()=>({query}));
it("retains unsuccessful fees in history and only totals completed charges per currency",async()=>{
 const rows=[
  {currency:"NGN",amount_minor:"540000",status:"completed"},
  {currency:"NGN",amount_minor:"300",status:"completed"},
  {currency:"USD",amount_minor:"500",status:"completed"},
  {currency:"NGN",amount_minor:"112000",status:"pending"},
  {currency:"USD",amount_minor:"100",status:"failed"}
 ];
 query.mockResolvedValue({rows});
 const result=await listFeeStatement("workspace");
 expect(query).toHaveBeenCalledWith(expect.stringContaining("business_account_id = $1"),["workspace",["card_fee"]]);
 expect(result.entries).toEqual(rows);
 expect(result.totalsByCurrency).toEqual({NGN:540300,USD:500});
});
