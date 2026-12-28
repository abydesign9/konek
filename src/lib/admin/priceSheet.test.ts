import { describe, expect, it } from "vitest";
import { parsePriceSheet,reviewPrices } from "./priceSheet";

describe("price sheet parser", () => {
  it("parses a standard sheet and converts money to minor units", () => {
    const csv = [
      "service_type,external_id,name,network,currency,cost,price",
      "data,mtn-1gb,1GB Monthly,MTN,NGN,550,600",
    ].join("\n");

    const { rows, errors } = parsePriceSheet(csv);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      serviceType: "data",
      externalId: "mtn-1gb",
      name: "1GB Monthly",
      network: "MTN",
      currency: "NGN",
      costMinor: 55000, // ₦550.00
      priceMinor: 60000, // ₦600.00
    });
  });

  it("accepts finance-style header aliases", () => {
    const csv = ["Product,SKU,Plan Name,Provider,Buying Price", "cable,dstv-compact,DStv Compact,DStv,18400"].join("\n");
    const { rows, errors } = parsePriceSheet(csv);
    expect(errors).toEqual([]);
    expect(rows[0].serviceType).toBe("cable");
    expect(rows[0].externalId).toBe("dstv-compact");
    expect(rows[0].costMinor).toBe(1840000);
  });

  it("leaves price null so the importer can apply the markup", () => {
    const csv = ["service_type,code,name,cost", "data,glo-2gb,2GB,1000"].join("\n");
    const { rows } = parsePriceSheet(csv);
    expect(rows[0].priceMinor).toBeNull();
  });

  it("strips currency symbols, thousands separators and handles decimals", () => {
    const csv = ["service_type,code,name,cost,price", 'data,x,"Big, bundle","₦1,500.50","₦2,000"'].join("\n");
    const { rows, errors } = parsePriceSheet(csv);
    expect(errors).toEqual([]);
    expect(rows[0].name).toBe("Big, bundle"); // quoted comma survived
    expect(rows[0].costMinor).toBe(150050);
    expect(rows[0].priceMinor).toBe(200000);
  });

  it("supports tab-separated files", () => {
    const tsv = ["service_type\tcode\tname\tcost", "esim\tus-1gb\tUSA 1GB\t4.5"].join("\n");
    const { rows, errors } = parsePriceSheet(tsv);
    expect(errors).toEqual([]);
    expect(rows[0].costMinor).toBe(450);
  });

  it("falls back to the chosen service type when the sheet has no column", () => {
    const csv = ["code,name,cost", "waec,WAEC pin,4500"].join("\n");
    const { rows, errors } = parsePriceSheet(csv, "exam_pin");
    expect(errors).toEqual([]);
    expect(rows[0].serviceType).toBe("exam_pin");
  });

  it("reports missing required columns instead of importing garbage", () => {
    const csv = ["foo,bar", "1,2"].join("\n");
    const { rows, errors } = parsePriceSheet(csv);
    expect(rows).toHaveLength(0);
    expect(errors.join(" ")).toMatch(/code/i);
  });

  it("skips blank lines but flags unusable rows", () => {
    const csv = ["service_type,code,name,cost", "data,a,A,100", "", "data,b,B,notanumber"].join("\n");
    const { rows, errors } = parsePriceSheet(csv);
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/no usable cost or price/i);
  });
});

it("reviews 50 catalogue rows by vendor and service, keeping duplicate row 28 available for correction",()=>{
 const rows=Array.from({length:50},(_,i)=>({serviceType:"data",externalId:"SKU"+(i===27?4:i),costMinor:2500,priceMinor:4000,name:"Test",currency:"NGN",network:""}));
 const items=rows.filter((_,i)=>i!==27).slice(0,37).map(x=>({service_type:x.serviceType,external_id:x.externalId,vendor:"manual",price_minor:"3000",currency:"NGN"}));
 const diff=reviewPrices(rows,items,"manual",20);
 expect(diff.filter(x=>!x.duplicate&&x.prior)).toHaveLength(37);
 expect(diff.filter(x=>!x.duplicate&&!x.prior)).toHaveLength(12);
 expect(diff.filter(x=>x.duplicate)).toMatchObject([{row:28,sku:"SKU4",proposed:4000,prior:{amount:"3000"}}]);
 rows[27].externalId="SKU27";
 expect(reviewPrices(rows,items,"manual",20).some(x=>x.duplicate)).toBe(false);
 expect(reviewPrices(rows,items,"other",20).some(x=>x.prior)).toBe(false);
});
