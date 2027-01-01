const labSession={prefs:{},payment:"",alerts:{read:['Your token is ready','Your plan is ready','Support has replied'],prefs:['Payment updates','Verification updates','Card activity','Education and travel','Support replies']},entries:[],ref:''}
function receiptPdf(lines,statement=false){
 const clean=s=>s.replaceAll('₦','NGN ').replaceAll('$','USD ').replaceAll('£','GBP ').replaceAll('€','EUR ').replace(/[^ -~]/g,' ').replace(/[()\\]/g,'')
 const body=[statement?'Raviion    /    Offline statement':'Raviion     /     Offline payment receipt','TEST ONLY     No funds moved','',...lines].map((s,i)=>'BT /F1 '+(i?13:21)+' Tf 50 '+(750-34*i)+' Td ('+clean(s)+') Tj ET').join('\n')
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>','<< /Length '+body.length+' >>\nstream\n'+body+'\nendstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
 let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n'
 objects.forEach((v,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+v+'\nendobj\n'})
 pdf+=xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF'
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));link.download=statement?'Raviion-statement.pdf':'Raviion-offline-receipt.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
const toolbar=document.querySelector('#bar'),preview=document.getElementById('review'),portal=document.getElementById('area'),screenList=document.getElementById('screens'),forward=document.getElementById('forward'),hint=document.getElementById('hint'),device=document.getElementById('device')
let reviewCurrency='NGN',active='',scope='',mobile=false,frame,feedback
const auth={'/login':'/home','/signup':'/home','/business-login':'/business','/business-signup':'/business/setup','/admin/login':'/admin/dashboard'}
const access={'Personal':'/login','Business':'/business-login',Admin:'/admin/login',Website:'/'}
const escapeOption=(select,text,value)=>select.add(new Option(text,value))
for(const name in groups)escapeOption(portal,name,name)
const jump=path=>{if(location.hash==='#'+path)route();else location.hash='#'+path}
portal.onchange=()=>jump(access[portal.value])
screenList.onchange=()=>jump(screenList.value)
device.onclick=()=>{mobile=!mobile;resize()}
function resize(){
 device.textContent=mobile?'Full width':'Phone'
 if(frame)frame.style.maxWidth=mobile?'390px':'100%'
 document.documentElement.style.setProperty('--toolbar',toolbar.offsetHeight+'px')
}
new ResizeObserver(resize).observe(toolbar)
function route(){
 const requested=location.hash.slice(1).split('#')[0]||'/home'
 active=Object.hasOwn(entries,requested)||Object.hasOwn(pages,requested)?requested:'/home'
 scope=Object.keys(groups).find(g=>Object.hasOwn(groups[g],active))||'Website'
 portal.value=scope
 screenList.replaceChildren()
 const items=Object.entries(groups[scope])
 for(const [path,title] of items)escapeOption(screenList,title,path)
 screenList.value=active
 document.title='Raviion · '+scope+' · '+groups[scope][active]+' | Offline review'
 const next=scope==='Website'?(active.startsWith('/business-solutions')?'/business-signup':'/signup'):auth[active]||items[(items.findIndex(([k])=>k===active)+1)%items.length][0]
 forward.textContent=scope==='Website'?'Sign up':auth[active]?'Enter tour':'Next'
 forward.onclick=()=>jump(next)
 const site=scope==='Website'
 view.hidden=!site;preview.hidden=site
 preview.replaceChildren();frame=null;feedback=null;pop.close()
 hint.textContent=''
 device.hidden=site
 if(site){render();resize();return}
 cleanup?.();view.replaceChildren();scrollTo(0,0)
 const [which,code,tip]=entries[active]
 hint.textContent=tip||(auth[active]?'Use “Enter tour” to bypass sign-in locally. Never enter real credentials.':'')
 if(which==='image'){
  hint.textContent='Saved screen · Use the menu or Next to continue.'
  device.hidden=true;scrollTo(0,0);const img=new Image();img.src=code;img.alt=screenList.selectedOptions[0].text;preview.append(img);resize();return
 }
 const [css,classes,js,start]=packs[which]
 const run='const session='+JSON.stringify(scope==='Personal'?labSession:{}).replaceAll('<',String.fromCharCode(92)+'u003c')+';const reviewCurrency='+JSON.stringify(reviewCurrency)+';const scene='+JSON.stringify(active)+';\n'+bridge+'\n'+start+'\n'+code
 frame=document.createElement('iframe')
 frame.title=screenList.selectedOptions[0].text
 frame.setAttribute('sandbox','allow-scripts')
 frame.srcdoc='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; font-src data:; form-action \'none\'; connect-src \'none\'"><style>'+css+extra+'</style><body class="'+classes+' font-body antialiased"><div id="app"></div><script>'+js+'<\/script><script>'+run+'<\/script></body></html>'
 labSession.ref="";labSession.payment="";preview.append(frame);resize()
}
function follow(href){
 if(typeof href!=='string'||!href.startsWith('/')||href.startsWith('//'))return
 const url=new URL(href,'https://preview.invalid')
 let key=url.pathname
 const q=url.searchParams
 labSession.walletCode=['NGN','USD','GBP','EUR'].includes(q.get('currency'))?q.get('currency'):undefined
 labSession.fundTo=key==='/convert'&&['NGN','USD','GBP','EUR'].includes(q.get('to'))?q.get('to'):undefined
 labSession.travelPlan=key==='/guide/t06'&&/^[012]$/.test(q.get('plan')||'')?Number(q.get('plan')):undefined
 if(key==='/support')labSession.payment=q.get('payment')||''
 if(key==='/transactions')labSession.ref=q.get('ref')||''
 if(key==='/wallet/fund'&&q.has('trace'))key='/deposit-trace'
 if(key==='/wallet/receipt/OFFLINE-DEP-01')key='/deposit-receipt'
 reviewCurrency=q.get('currency')||({'/wallet/dollar-account':'USD','/wallet/global-account/GBP':'GBP','/wallet/global-account/EUR':'EUR'}[key])||'NGN'
 if(key==='/business/books'){
  const name=q.get('view')?.toLowerCase()
  const tab={contacts:q.get('kind')==='supplier'?'vendors':'customers',notifications:'messages',reconciliation:'reconcile','bulk payments':'bulk',sales:q.has('new')?'newinvoice':q.has('layouts')?'gallery':({quote:'quotes',order:'orders'}[q.get('kind')]||'invoices'),preferences:'settings',purchases:'purchase'}[name]||name||'summary'
  key='/business/'+tab
 }
 if(key==='/business'&&url.hash&&frame&&active===key){
  frame.contentWindow.postMessage({anchor:url.hash.slice(1)},'*')
  return
 }
 if(key==='/api/wallet/statement')key='/wallet/history'
 if(key==='/kyc/bvn'&&q.get('method')==='nin')key='/kyc/nin'
 if(key==='/kyc/government-upload')key='/kyc/upload-'+q.get('type')
 if(key==='/wallet/activity')key='/activity'
 if(key==='/wallet/money'&&q.get('tab')==='International')key='/international'
 if(key==='/wallet/money'&&q.get('tab')==='Exchange')key='/convert'
 if(key==='/wallet/money'&&q.get('tab')==='Request')key='/request-payment'
 if(key==='/wallet/money'&&q.get('tab')==='Receive')key=q.get('view')==='add'?'/receive/add':q.get('view')==='methods'?'/receive':({USD:'/receive/usd',GBP:'/receive/gbp',EUR:'/receive/eur',NGN:'/wallet/naira-account'}[q.get('currency')]||'/receive')
 key=aliases[key]||key
 if(Object.hasOwn(entries,key)||Object.hasOwn(pages,key))jump(key)
 else {hint.style.display='block';hint.textContent='Open the connected app for this action.';setTimeout(()=>hint.style.display='',3000)}
}
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||e.data?.channel!=='rv')return
 const {kind,value}=e.data
 if(scope==='Personal'){
  if(kind==='statement'&&Array.isArray(value?.lines)&&value.lines.length<=18&&value.lines.every(i=>typeof i==='string'&&i.length<=140)){
   if(value.format==='PDF')receiptPdf(value.lines,true)
   else if(value.format==='CSV'){
    const csv=value.lines.slice(1).map(line=>line.split(' | ').map(cell=>'"'+cell.replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='Raviion-statement.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000)
   }
  }
  if(kind==='personalUI'&&value&&typeof value==='object')labSession.ui=value
  if(kind==='savePrefs'&&value&&typeof value==='object')labSession.prefs=value
  if(kind==='paymentRow'&&value&&typeof value.ref==='string')labSession.entries=[value,...labSession.entries.filter(r=>r.ref!==value.ref)].slice(0,50)
  if(kind==='readAlerts'&&Array.isArray(value?.read)&&Array.isArray(value?.prefs))labSession.alerts=value
  if(kind==='receiptPdf'&&Array.isArray(value)&&value.length<12&&value.every(v=>typeof v==='string'&&v.length<150))receiptPdf(value)
  if(kind==='copyText'&&typeof value==='string')navigator.clipboard?.writeText('Raviion offline test • No funds moved\n'+value).then(()=>hint.textContent='Masked copy ready to share.',()=>hint.textContent='Copy unavailable in this browser.')
 }
 if(kind==='navigate')follow(value)
 if(kind==='enter'&&auth[active])jump(auth[active])
 if(kind==='escape')screenList.focus()
 if(kind==='problem'||(kind==='loaded'&&feedback?.kind!=='problem'))feedback={kind,value}
 if(kind==='problem')hint.textContent='This action needs the connected app. Choose another screen from the menu.'
})
window.onhashchange=route;route()
