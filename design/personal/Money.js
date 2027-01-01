// Standalone guide examples only. No real account, quote or external payment API.
const moneyScenes={
 '/international':'I01','/international/price':'I02','/international/recipient':'I03',
 '/international/review':'I04','/reprice':'I05','/expired-quote':'I05','/international/track':'I06',
 '/convert':'X01','/convert/review':'X02','/convert/receipt':'X03',
 '/request-payment':'R01','/request-review':'R02','/request-created':'R03',
 '/request-incoming':'R04','/request-cancel':'R05','/request-closed':'R06'
}
function readMinor(s){
 if(!/^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{0,2})?$/.test(s))return 0
 const [major,cents='']=s.replaceAll(',','').split('.')
 return Number(major)*100+Number(cents.padEnd(2,'0'))
}
function MoneyFront({path,model,patch,balance,ui}){
 const {div,a,icon,btn,title,fact,note,amount,small}=ui
 const initial=moneyScenes[path],request=initial.startsWith('R'),exchange=initial.startsWith('X')
 const [step,move]=React.useState(initial),[error,say]=React.useState(''),[pin,type]=React.useState('')
 const submitted=React.useRef(false)
 const requested=React.useRef(false)
 const go=n=>{say('');type('');move(n);window.scrollTo(0,0)}
 const fmt=(minor,c='NGN')=>amount(minor,{NGN:'₦',GBP:'£',EUR:'€',USD:'$'}[c])
 const action=(text,run)=>btn('rf-main',run,text,icon('arrow-up-right',17))
 const link=(t,n)=>btn('rf-text',()=>go(n),t)
 const field=(label,value,onChange,extra={})=>h('label',{className:'mf-field'},label,h('input',{value,onChange:e=>{say('');onChange(e.target.value)},...extra}))
 const fixed=(label,v)=>div('mf-field',label,h('strong',null,v))
 const money=(label,v,code,edit)=>h('label',{className:'mf-field mf-money'},label,div('mf-value',edit?h('input',{inputMode:'decimal',value:v,maxLength:16,onFocus:e=>e.target.select(),onChange:e=>{say('');edit(e.target.value)}}):h('strong',null,v),h('b',null,code)))
 const box=(name,back,sub,cta,...parts)=>h('main',{className:'rf mf',key:step},
  div('rf-bar',h('button',{'aria-label':'Back',onClick:()=>back?go(back):rvNavigate(request?'/receive':'/home')},icon('arrow-left')),request?'Requests':exchange?'Conversion':'International transfers',h('a',{href:'/support','aria-label':'Support'},icon('headphones'))),
  title(name),sub&&h('p',null,sub),...parts,error&&h('p',{role:'alert'},error),div('mf-bottom',cta))
 const defaultFrom=session.walletCode||model.currency||(exchange?'USD':'GBP')
 const [source,setFrom]=React.useState(defaultFrom===session.fundTo?(defaultFrom==='NGN'?'USD':'NGN'):defaultFrom)
 const [dest,setTo]=React.useState(session.fundTo||(source==='NGN'?'USD':'NGN'))
 const [entered,enter]=React.useState(source==='NGN'?'10000.00':'100.00'),[target,fix]=React.useState(false)
 const [expires,until]=React.useState(()=>Date.now()+(exchange?220000:initial==='I04'?225000:260000))
 const [now,tick]=React.useState(Date.now)
 const [purpose,select]=React.useState('Family support'),[saved,choose]=React.useState(false)
 const [requestCode,setRequestCode]=React.useState(model.currency||'NGN')
 const [value,setValue]=React.useState(model.currency&&model.currency!=='NGN'?'15.00':'15,000.00'),[reason,describe]=React.useState('Shared travel costs'),[date,pick]=React.useState('2026-12-18')
 const [created,store]=React.useState(initial==='R01'||initial==='R02'?null:model.request)
 const [record,save]=React.useState(initial==='X03'?model.lastExchange:initial==='I06'?model.lastTransfer:null)
 const [nonce,next]=React.useState(0)
 const timed=['I02','I03','I04','X01','X02','PIN'].includes(step)
 React.useEffect(()=>{
  if(!timed)return
  const timer=setInterval(()=>tick(Date.now()),500)
  return ()=>clearInterval(timer)
 },[timed])
 const seconds=Math.max(0,Math.ceil((expires-now)/1000))
 const renew=()=>{const t=Date.now();tick(t);until(t+(exchange?220000:260000));next(n=>n+1)}
 const time=fact('Quote expires in',seconds?String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'):'Expired')
 const challenge=(total,back,confirm)=>box('Approve payment',back,'Use the offline test PIN 1234.',action('Approve '+total,()=>{
  if(pin!=='1234')return say('Check your test PIN.')
  if(submitted.current)return
  confirm()
 }),fact('Total debit',total),field('Payment PIN',pin,type,{type:'password',maxLength:4,inputMode:'numeric',autoComplete:'off'}),!request&&time)
 if(request){
  const req=created||{currency:requestCode,minor:readMinor(value),reason:reason.trim(),date,ref:'RV-DEMO-03'}
  const when=new Date(req.date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'})
  const cur=req.currency||'NGN',total=fmt(req.minor,cur)
  const closed=()=>box('This link is closed',null,'You can’t start a payment with this link.',a('/activity','rf-main','Check activity'),fixed('Request unavailable','Ask the sender for a new request.'),note('If you already paid, check the status of that payment before doing anything else.'),a('/support','rf-text','Get help'))
  if(step==='R06'||req.closed)return closed()
  if(step==='R01')return box('Request money',null,'Choose where to receive the payment.',action('Preview request',()=>{
   if(!req.minor)return say('Enter a valid amount.')
   if(!req.reason)return say('Enter a reason for the request.')
   if(!date||date<='2026-12-14'||date>'2026-12-31')return say('Choose a date from 15 to 31 December in this example.')
   go('R02')
  }),h('label',{className:'mf-field'},'Receive into',h('select',{value:cur,onChange:e=>{setRequestCode(e.target.value);setValue('');say('')}},...options())),money('Requested amount',value,cur,setValue),field('What’s it for?',reason,describe,{maxLength:60}),field('Expires',date,pick,{type:'date',min:'2026-12-15',max:'2026-12-31'}),note('Share the link only with the intended payer.'),model.request&&!model.request.closed&&btn('rf-text',()=>{store(model.request);go('R03')},'View existing request'))
  if(step==='R02')return box('Check your request','R01','Here’s what the payer will see.',action('Create request',()=>{
   if(requested.current)return
   if(model.request&&!model.request.closed)return say('You already have an open request. View it before creating another.')
   const item={...req,ref:model.request?'RV-TEST-'+Date.now():req.ref}
   requested.current=true;store(item);patch({request:item});go('R03')
  }),fixed('Paying','Ada O.'),fact('Amount',total),fact('For',req.reason),fact('Expires',when),note('The payer will see any applicable fees before paying.'),link('Change details','R01'))
  if(step==='R03')return box('Request created',null,'',a('/home','rf-main','Done'),div('rf-box',total,small('Waiting for payment')),fact('Reference',req.ref),fact('Valid until',when),link('Preview shared link','R04'),link('Cancel request','R05'),a('/activity','rf-text','See activity'))
  if(step==='R04')return box('You’ve received a request',initial==='R04'?null:'R03','Review the name and amount before you continue.',action('Continue securely',()=>go('payer')),fixed('Ada O.',req.reason),money('Requested',amount(req.minor,''),cur),fact('Expires',when),note('Sign in to choose a wallet and see the full cost.'),a('/support?payment='+req.ref,'rf-text','Report this request'))
  if(step==='payer')return box('Review request','R04','',action('Approve '+total,()=>req.minor>walletValue(model,balance,cur)?say('Insufficient available balance.'):go('requestPin')),fact('To','Ada O.'),fact('From',cur+' wallet'),fact('Fee',fmt(0,cur)),fact('Total debit',total),note('Offline payer preview. No payment is sent.'))
  if(step==='requestPin')return challenge(total,'payer',()=>go('payerPreview'))
  if(step==='payerPreview')return box('Payment reviewed','R04','No money moved. This request is still open.',a('/home','rf-main','Done'),fact('Reference',req.ref),fact('Amount',total))
  return box('Cancel this request?','R03','You’ll stop new payments through this link.',action('Cancel request',()=>{patch({request:{...req,closed:true}});go('R06')}),fact('Request',req.ref),fact('Amount',total),note('A payment already processing may still arrive.'),link('Keep request','R03'))
 }
 const rates={...modules['@/lib/money/estimate'].rates,NGN:1}
 const convert=(v,a,b,up=false)=>Number((BigInt(v)*BigInt(rates[a])+BigInt(up?rates[b]-1:0))/BigInt(rates[b]))
 const input=readMinor(entered),from=target?convert(input,dest,source,true):input
 const payout=convert(from,source,dest)
 const fee=convert(exchange?100:200,exchange?'USD':'GBP',source,true),total=from+fee
 const available=walletValue(model,balance,source)
 const changePair=(a,b)=>{
  if(a===b)return
  setFrom(a);setTo(b);choose(false);fix(false);enter(a==='NGN'?'10000.00':'100.00');say('');renew()
 }
 const selector=(label,c,fn)=>h('label',{className:'mf-field'},label,h('select',{value:c,'aria-label':label,onChange:e=>fn(e.target.value)},...codes.map(k=>h('option',{key:k,value:k},markets[k][3]+' '+markets[k][1]+' · '+k))))
 const pair=()=>div('rv-pair',selector('Sending from',source,c=>changePair(c,c===dest?source:dest)),selector('Destination',dest,c=>changePair(c===source?dest:source,c)))
 const bank=markets[dest][5]+' · '+markets[dest][6]
 const picker=()=>btn('rf-text',()=>{changePair(dest,source);if(payout)enter(amount(payout,''))},'Swap currencies')






 const price=fmt(total,source),recipient=fmt(payout,dest)
 const rateLabel='1 '+source+' = '+(rates[source]/rates[dest]).toLocaleString('en-US',{maximumSignificantDigits:7})+' '+dest
 const amountFields=[pair(),money(exchange?'From':'You send',target?amount(from,''):entered,source,v=>{fix(false);enter(v)}),
  fact('Available',fmt(available,source)),
  picker(),
  money(exchange?'To':'Recipient gets',target?entered:amount(payout,''),dest,v=>{fix(true);enter(v)}),
  target&&payout!==input&&note('Rounded up to '+recipient+' to cover the requested amount.'),fact('Rate',rateLabel),fact(exchange?'Conversion fee':'Fee added',fmt(fee,source)),fact('Total debit',price),time]
 const guard=fn=>{
  if(Date.now()>=expires){type('');return go(exchange?'stale':'I05')}
  if(!from||!payout)return say('Enter an amount that produces a payout.')
  if(!Number.isSafeInteger(total)||!Number.isSafeInteger(payout))return say('Check the amount.')
  if(total>available)return say('Your available balance must cover the amount and fee.')
  fn()
 }
 const fromAfter=total<=available?fmt(available-total,source):'—',toAfter=fmt(walletValue(model,balance,dest)+payout,dest)
 if(step==='I01')return box('Send abroad',null,'Where is the money going?',action('See price',()=>{renew();go('I02')}),div('rv-corridors',...codes.map(c=>h('button',{key:c,type:'button','aria-pressed':source===c,onClick:()=>{if(source!==c)changePair(c,c===dest?source:dest)}},markets[c][3]+' '+c))),pair(),picker(),fact('Delivery','Bank deposit'),btn('rf-row',()=>go('saved'),div('rf-symbol',icon('users-round')),div('rf-copy',saved?'Tomi Ade · '+dest:'Choose a saved recipient'),icon('chevron-right')),fact('Available',fmt(available,source)),link('Check available routes','routes'))
 if(step==='saved')return box('Saved recipients','I01','',link('Back','I01'),btn('rf-row',()=>{choose(true);go('I01')},div('rf-symbol',icon('user')),div('rf-copy','Tomi Ade',small(bank)),icon('chevron-right')))
 if(step==='routes')return box('Available routes','I01','Choose the sending wallet, then the receiving currency.',link('Back','I01'),...codes.map(c=>div('rv-routes',h('strong',null,markets[c][1]+' · '+c),div('rf-tabs',...codes.filter(d=>c!==d).map(d=>btn('',()=>{changePair(c,d);go('I01')},d))))))
 if(step==='I02'||step==='X01')return box(exchange?'Convert currency':'Your transfer price',exchange?null:'I01','',action(exchange?'Review conversion':'Add recipient',()=>guard(()=>go(exchange?'X02':'I03'))),...amountFields,!exchange&&note('We’ll show a delivery estimate when we can confirm one.'),!exchange&&link('Choose another route','I01'))
 if(step==='I03')return box('Recipient details','I02','Bank deposit · '+markets[dest][1],action('Review payment',()=>guard(()=>go('I04'))),fixed('Who are you sending to?','An individual'),fixed('Full name','Tomi Ade'),fixed('Receiving details',bank),h('label',{className:'mf-field'},'Purpose',h('select',{value:purpose,onChange:e=>select(e.target.value)},...['Family support','Personal expenses','Education'].map(v=>h('option',{key:v},v)))),note('Test recipient · No bank connection.'),time)
 if(step==='I04'||step==='X02')return box(exchange?'Review conversion':'Review international send',exchange?'X01':'I03','',action('Approve '+price.replace(/\.00$/,''),()=>guard(()=>go('PIN'))),money(exchange?'Your '+dest+' wallet gets':'Tomi receives',amount(payout,''),dest),!exchange&&fact('Bank',bank),!exchange&&fact('Purpose',purpose),fact(exchange?'From':'Source',source+' wallet'),fact(exchange?'Converted':'You send',fmt(from,source)),!exchange&&fact('Rate',rateLabel),fact('Fee',fmt(fee,source)),fact('Total debit',price),exchange&&fact(source+' balance after',fromAfter),exchange&&fact(dest+' balance after',toAfter),!exchange&&time,link(exchange?'Edit conversion':'Edit recipient',exchange?'X01':'I03'))
 if(step==='stale')return box('Quote expired','X01','No conversion was submitted.',action('Refresh quote',()=>{renew();go('X01')}),fact('From',fmt(from,source)),fact('To',recipient))
 if(step==='I05'){


  return box('Quote expired','I02','Check the new quote before continuing.',action('Refresh quote',()=>{renew();go('I02')}),fact('You send',fmt(from,source)),fact('Destination',dest))
 }
 if(step==='PIN')return challenge(price,exchange?'X02':'I04',()=>guard(()=>{
  submitted.current=true
  const count=(model.serial||0)+1
  const ref=count===1?(exchange?'RV-DEMO-33':'RV-DEMO-61'):'RV-TEST-'+count+'-'+nonce
  const item={ref,source,dest,price,recipient,rateLabel,fee:fmt(fee,source)}
  save(item)
  const foreign={...model.foreign}
  let credit=model.credit||0,debit=model.debit||0
  if(source==='NGN')debit+=total
  else foreign[source]=available-total
  const row={ref,amount:total,currency:source,fee,incoming:false,date:'Today · 09:41 WAT'}
  if(exchange){
   if(dest==='NGN')credit+=payout
   else foreign[dest]=walletValue(model,balance,dest)+payout
   patch({serial:count,foreign,credit,debit,lastExchange:item})
   send('paymentRow',{...row,ref:ref+'-IN',currency:dest,amount:payout,fee:0,incoming:true,name:'Currency conversion',product:'Conversion',description:'From '+source,status:'Completed'})
   send('paymentRow',{...row,name:'Currency conversion',product:'Conversion',description:'Received '+recipient,status:'Completed'})
   go('X03')
  }else{
   patch({serial:count,foreign,credit,debit,lastTransfer:item})
   send('paymentRow',{...row,name:'Tomi Ade',product:'Transfers',description:'On the way',status:'Processing'})
   go('I06')
  }
 }))
 if(step==='I06'){
  const ref=record?.ref||'RV-DEMO-61'
  return box('Track transfer',null,'Reference '+ref,a('/activity','rf-main','View activity'),div('rf-box','On the way',small('The receiving bank hasn’t confirmed credit.')),fact('Payment received','Done'),fact('Sent to receiving bank','Done'),fact('Recipient credited','Waiting'),fact('Expected payout',record?.recipient||recipient),a('/support?payment='+ref,'rf-text','Report a problem'))
 }
 const r=record||{price,recipient,source,dest,rateLabel,fee:fmt(fee,source),ref:'RV-DEMO-33'}
 return box(step==='receipt'?'Exchange receipt':'Conversion complete',step==='receipt'?'X03':null,'',a('/wallet','rf-main','View wallets'),div('rf-box','+'+r.recipient,small('Added to '+r.dest+' wallet')),fact('From '+r.source+' wallet','−'+r.price),fact('Rate',r.rateLabel),fact('Fee included',r.fee),fact('Reference',r.ref),step==='receipt'?btn('rf-text',()=>send('receiptPdf',['Exchange '+r.ref,'From '+r.source+' '+r.price,'Received '+r.recipient,r.rateLabel,'Fee '+r.fee]),'Download receipt'):link('View exchange receipt','receipt'))
}
