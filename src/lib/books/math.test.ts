import {expect,it} from "vitest";
import {commission,minor,salary,totals,portion} from "./math";
import {csv} from "./report";
const line={item:"a",name:"Setup",unit:"job",quantity:1,price:100000000,discount:0};
it("computes the 70/30 example at integer precision",()=>{
  expect(totals([line],0,0,0,0,7000,0).deposit).toBe(70000000);
  expect(totals([{...line,price:1200,quantity:2,discount:100}],300,750,50,25,0,200)).toMatchObject({net:2000,tax:150,total:2225,deposit:200});
  expect(portion(1,5000)).toBe(1);
  expect(commission(500000000,500,350000000,500000000)).toEqual({potential:25000000,earned:17500000,remaining:7500000});
});
it("rejects invalid values, duplicate deposits and negative net pay",()=>{
  for(const n of ["-1","1e3","1.123"])expect(minor(n)).toBe(-1);
  expect(()=>totals([line],0,0,0,0,100,1)).toThrow();
  expect(()=>salary(100,0,0,0,101)).toThrow();
  expect(salary(100,30,10,20,15)).toEqual({gross:160,net:145});
  expect(csv([[" =SUM(1)",'a"b',-100]])).toBe('"\' =SUM(1)","a""b","-100"');
});
