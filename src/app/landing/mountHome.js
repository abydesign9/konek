import {displayRates} from "@/lib/money/displayRates";
export function mountHome(root){
const controller=new AbortController()
const {signal}=controller

const $=s=>root.querySelector(s), nav=$('nav'),menu=$('.menu'),buttons=root.querySelectorAll('nav button');
function closeMenus(){buttons.forEach(b=>{b.nextElementSibling.hidden=true;b.setAttribute('aria-expanded',false)})}
function hide(){closeMenus();nav.classList.remove('open');menu.setAttribute('aria-expanded',false)}
buttons.forEach(b=>b.onclick=()=>{let closed=b.nextElementSibling.hidden;closeMenus();b.nextElementSibling.hidden=!closed;b.setAttribute('aria-expanded',closed)})
menu.onclick=()=>{closeMenus();menu.setAttribute('aria-expanded',nav.classList.toggle('open'))}
document.addEventListener("click",e=>{if(!e.target.closest('header')||e.target.closest('a'))hide()},{signal})
document.addEventListener("keydown",e=>{if(e.key==='Escape'){let opener=$('header button[aria-expanded=true]');hide();opener?.focus()}},{signal})
let rates=null;
const currency={GBP:"£",EUR:"€",USD:"$"},send=$('#send'),receive=$('#receive'),out=$('output'),buttonsFX=[...root.querySelectorAll('.codes button')]
let source=send,code='GBP'
const fmt=n=>(n/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2})
function calculate(){
const [rate,fee]=rates?.[code]??[0,0],sym=currency[code],other=source===send?receive:send
const v=source.value.trim(),valid=/^(?:[0-9]{1,8}|[0-9]{1,3}(?:,[0-9]{3}){1,2})(?:[.][0-9]{0,2})?$/.test(v)
const a=Math.round(Number(v.replaceAll(',',''))*100),factor=Math.round(rate*100),gross=source===send?a:Math.ceil(a*100/factor)
$('#code').textContent=code;$('#r').textContent='1 '+code+' = ₦'+fmt(factor);$('#charge').textContent=sym+fmt(fee)
buttonsFX.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent.trim()===code)))
$('.go').setAttribute('aria-disabled','true');other.value='';$('#total').textContent='—';out.textContent=''
if(!rate){
 $('#r').textContent='Rate unavailable';$('#charge').textContent='—';
 out.textContent='Please check back for updated exchange rates.';return
}
if(!valid||a<=0||gross>100000||gross<100||source===receive&&a<factor){out.textContent='Enter '+sym+'1 to '+sym+'1,000 or the equivalent in naira.';return}
let net=Math.round(gross*factor/100)
$('.go').removeAttribute('aria-disabled');other.value=fmt(source===send?net:gross);$('#total').textContent=sym+fmt(gross+fee)
if(source===receive&&net!==a)out.textContent='After rounding, your recipient gets ₦'+fmt(net)+'.'
}
for(const x of [send,receive]){x.onblur=()=>{if(/^[0-9]+([.][0-9]{0,2})?$/.test(x.value)&&x.value.length<=11)x.value=fmt(Math.round(Number(x.value)*100))};
 x.onfocus=()=>{x.select()}
 x.oninput=()=>{source=x;calculate()}
}
buttonsFX.forEach(b=>b.onclick=()=>{code=b.textContent.trim();calculate()})
$('#reset').onclick=()=>{source=send;send.value='100.00';calculate()}
calculate()
$('.go').addEventListener('click',e=>{if(e.currentTarget.hasAttribute('aria-disabled'))e.preventDefault()})
const names={GBP:'British pound',EUR:'Euro',USD:'US dollar',NGN:'Nigerian naira'}
const tablist=Array.from(root.querySelectorAll('[data-wallet]'))
tablist.forEach(btn=>btn.onclick=()=>{
 const c=btn.dataset.wallet
 tablist.forEach(t=>t.setAttribute('aria-pressed',String(btn===t)))
 const dest=c==='NGN'?'Receive local transfers in naira.':!rates?'View account details after login':'1 '+c+' = ₦'+fmt(Math.round(rates[c][0]*100))
 $('#walletinfo').textContent=names[c]+'  ·  '+dest
})
tablist[0].click()
let fetching=false
async function refresh(){
 if(fetching || signal.aborted || document.hidden)return
 fetching=true
 try {
  const response=await fetch('/api/public/transfer-rates',{signal,cache:'no-store'})
  rates=response.ok?displayRates((await response.json()).rates):null
 }catch{rates=null}
 finally{fetching=false}
 if(signal.aborted)return
 calculate()
 tablist.find(t=>t.getAttribute('aria-pressed')==='true')?.click()
}
refresh()
const poll=setInterval(refresh,60000)
document.addEventListener('visibilitychange',refresh,{signal})
root.querySelectorAll('.faq details').forEach(d=>d.ontoggle=()=>{if(d.open)root.querySelectorAll('.faq details[open]').forEach(o=>{if(o!==d)o.open=false})})
let reveal;
if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&'IntersectionObserver' in window){
 reveal=new IntersectionObserver(entries=>entries.forEach(({isIntersecting,target})=>{
 if(!isIntersecting)return
 reveal.unobserve(target)
 if(target.getBoundingClientRect().top>0)target.animate([{transform:'translateY(24px)',opacity:.45},{transform:'translateY(0)',opacity:1}],{duration:580,easing:'cubic-bezier(.18,.78,.22,1)'})
 }),{threshold:.1})
 root.querySelectorAll('.storyhead,.steps>div,.earncopy,.protect>div,.biz>div,.features>article,.end h2').forEach(el=>reveal.observe(el))
}

const reduce=matchMedia('(prefers-reduced-motion: reduce)'),slides=[...root.querySelectorAll('.rv-stack article')]
let pending=false
function move(){
 if(signal.aborted)return
 pending=false
 const y=Math.min(scrollY,750)
 $('.visual .card').style.translate='0 '+(reduce.matches?0:-y*.09)+'px'
 $('.wallet').style.translate='0 '+(reduce.matches?0:y*.085)+'px'
 slides.forEach((slide,i)=>{
 let next=slides[i+1], t=0
 if(!reduce.matches&&next&&innerHeight>=620)t=Math.min(1,Math.max(0,1-(next.getBoundingClientRect().top-innerHeight*.06)/slide.offsetHeight))
 slide.style.transform='scale('+(1-t*.048)+')'
 slide.style.filter=t?'brightness('+(1-.24*t)+')':'none'
 })
}
function tick(){if(!pending){pending=true;requestAnimationFrame(move)}}
window.addEventListener('scroll',tick,{passive:true,signal});window.addEventListener('resize',tick,{signal});reduce.addEventListener('change',tick,{signal});move()
if(!reduce.matches)root.querySelectorAll('.copy,.visual,.wallet,.visual .card').forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:getComputedStyle(el).transform}],{duration:630,delay:100*i,fill:'backwards',easing:'cubic-bezier(.2,.7,.2,1)'}))

return ()=>{controller.abort();clearInterval(poll);reveal?.disconnect()}
}
