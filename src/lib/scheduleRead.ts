// Don't start a duplicate initial read if React immediately disposes the effect.
// In-flight requests still need their own abort signal for dependency changes.
export function scheduleRead(read:()=>void){
 let cancelled=false;
 queueMicrotask(()=>{if(!cancelled)read();});
 return ()=>{cancelled=true;};
}
