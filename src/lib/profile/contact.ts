export function contactPhone(value:unknown){
 if(typeof value!=="string"||value.length>32)return null;
 const digits=value.replace(/[ ()-]/g,"");
 if(/^0[789][01]\d{8}$/.test(digits))return "+234"+digits.slice(1);
 if(/^234[789][01]\d{8}$/.test(digits))return "+"+digits;
 return /^\+[1-9]\d{7,14}$/.test(digits)?digits:null;
}
