/** @param {HTMLElement|null} root */
export function mountReels(root){
 if(!root)return
 const clean=[]
 for(const reel of root.querySelectorAll(".rv-reel")){
  const rail=reel.querySelector(".rv-rail")
  const slides=[...rail.children], buttons=[...reel.querySelectorAll("[data-index]")]
  const play=reel.querySelector("[data-play]")
  const reduce=matchMedia("(prefers-reduced-motion: reduce)")
  let index=0, visible=false, paused=reduce.matches||!play, timer, resizeTimer
  const controller=new AbortController()
  const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal})
  function schedule(){
   clearTimeout(timer)
   if(play){
    play.textContent=paused?"Play":"Pause"
    play.setAttribute("aria-label",paused?"Play slides":"Pause slides")
   }
   if(!paused&&visible&&!document.hidden)timer=setTimeout(()=>go(index+1),7500)
  }
  function mark(i){
   index=i
   buttons.forEach((b,n)=>b.setAttribute("aria-pressed",String(n===i)))
   slides.forEach((slide,n)=>{slide.inert=n!==i;slide.querySelector("a").tabIndex=n===i?0:-1})
   reel.querySelector("output").textContent=(i+1)+" / "+slides.length
  }
  function go(n,instant=false){
   mark((n+slides.length)%slides.length)
   rail.scrollTo({left:slides[index].offsetLeft-slides[0].offsetLeft,behavior:instant||reduce.matches?"instant":"smooth"})
   schedule()
  }
  function pause(){paused=true;schedule()}
  buttons.forEach((b,i)=>listen(b,"click",()=>{pause();go(i)}))
  if(play)listen(play,"click",()=>{paused=!paused;schedule()})
  listen(reel,"keydown",e=>{
   if(!["ArrowRight","ArrowLeft","Home","End"].includes(e.key))return
   e.preventDefault()
   pause()
   go(e.key==="Home"?0:e.key==="End"?slides.length-1:index+(e.key==="ArrowRight"?1:-1))
   buttons[index].focus({preventScroll:true})
  })
  listen(reel,"focusin",e=>{if(e.target!==play)pause()})
  listen(rail,"pointerdown",pause)
  listen(rail,"wheel",e=>{if(e.deltaX)pause()})
  listen(rail,"scroll",()=>{
   const width=slides[1].offsetLeft-slides[0].offsetLeft
   if(width>0)mark(Math.min(slides.length-1,Math.max(0,Math.round(rail.scrollLeft/width))))
  })
  listen(document,"visibilitychange",schedule)
  listen(reduce,"change",pause)
  listen(window,"resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>go(index,true),120)})
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()},{threshold:0.25})
  observer.observe(rail)
  mark(0)
  schedule()
  clean.push(()=>{controller.abort();observer.disconnect();clearTimeout(timer);clearTimeout(resizeTimer)})
 }
 return ()=>clean.forEach(fn=>fn())
}
