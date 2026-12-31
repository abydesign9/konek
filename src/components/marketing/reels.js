/** @param {HTMLElement|null} root */
export function mountReels(root){
 if(!root)return
 const clean=[]
 for(const reel of root.querySelectorAll(".rv-reel")){
  const rail=reel.querySelector(".rv-rail")
  const slides=[...rail.children], buttons=[...reel.querySelectorAll("[data-index]")]
  const play=reel.querySelector("[data-play]")
  const reduce=matchMedia("(prefers-reduced-motion: reduce)")
  let index=0, visible=false, paused=reduce.matches||!play, timer, touch
  const controller=new AbortController()
  const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal})
  function schedule(){
   clearTimeout(timer)
   if(play){
    play.textContent=paused?"Play":"Pause"
    play.setAttribute("aria-label",paused?"Play slides":"Pause slides")
   }
   if(!paused&&visible&&!document.hidden)timer=setTimeout(()=>go(index+1),7000)
  }
  function go(n){
   const old=index
   index=(n+slides.length)%slides.length
   buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)))
   slides.forEach((slide,i)=>{
    slide.getAnimations().forEach(a=>a.cancel())
    slide.inert=i!==index
    slide.dataset.current=String(i===index)
    slide.querySelectorAll('a').forEach(a=>a.tabIndex=i===index?0:-1)
   })
   if(old!==index&&!reduce.matches){
    const timing={duration:580,easing:"cubic-bezier(.65,0,.23,1)"}
    slides[old].animate([{transform:"translateY(0)",visibility:"visible"},{transform:"translateY(-100%)",visibility:"visible"}],timing)
    slides[index].animate([{transform:"translateY(100%)"},{transform:"translateY(0)"}],timing)
   }
   reel.querySelector("output").textContent=(index+1)+" / "+slides.length
   schedule()
  }
  function pause(){paused=true;schedule()}
  buttons.forEach((b,i)=>listen(b,"click",()=>{pause();go(i)}))
  if(play)listen(play,"click",()=>{paused=!paused;schedule()})
  listen(reel,"keydown",e=>{
   if(!["ArrowUp","ArrowDown","ArrowRight","ArrowLeft","Home","End"].includes(e.key))return
   e.preventDefault()
   pause()
   go(e.key==="Home"?0:e.key==="End"?slides.length-1:index+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1))
   buttons[index].focus({preventScroll:true})
  })
  listen(reel,"focusin",e=>{if(e.target!==play)pause()})
  listen(rail,"touchstart",e=>{touch=e.touches.length===1?e.touches[0]:null})
  listen(rail,"touchcancel",()=>{touch=null})
  listen(rail,"touchend",e=>{
   if(!touch)return
   const dy=touch.clientY-e.changedTouches[0].clientY, dx=touch.clientX-e.changedTouches[0].clientX
   touch=null
   if(Math.abs(dy)>45 && Math.abs(dy)>Math.abs(dx)){pause();go(index+(dy>0?1:-1))}
  })
  listen(document,"visibilitychange",schedule)
  listen(reduce,"change",pause)
  const observer=new IntersectionObserver(([entry])=>{visible=entry.intersectionRatio>=.25;schedule()},{threshold:[0,.25]})
  observer.observe(rail)
  go(0)
  clean.push(()=>{controller.abort();observer.disconnect();clearTimeout(timer)})
 }
 return ()=>clean.forEach(fn=>fn())
}
