import {it,expect} from "vitest";
import {contactPhone} from "./contact";
import {exchange} from "../demo/exchange";
it("normalizes local and international contact numbers",()=>{
 expect(contactPhone("0801 123 4567")).toBe("+2348011234567");
 expect(contactPhone("+44 7700 900123")).toBe("+447700900123");
 for(const v of ["123","0800abc","+",null,{}])expect(contactPhone(v)).toBeNull();
});
it("uses the supplied rate and floors the spread in either direction",()=>{
 const rates={USD:1600,GBP:1950,EUR:1650,spread:0.015};
 expect(exchange(160000,rates,"USD")).toBe(98);
 expect(exchange(100,rates,"USD",true)).toBe(157600);
 expect(exchange(195000,rates,"GBP")).toBe(98);
});
