// Offline React front end. State is scoped to the preview tab, with no provider access.
const markets={
 GBP:['British pound','United Kingdom','£','🇬🇧',46000,'Sort code · •• •• 10','Account · •• 1280'],
 USD:['US dollar','United States','$','🇺🇸',32000,'ACH routing · •• 21','Checking · •• 6280'],
 EUR:['Euro','Euro area','€','🇪🇺',38000,'SEPA · Ireland','IBAN · IE•• 7091'],
 NGN:['Nigerian naira','Nigeria','₦','🇳🇬',0,'Sample bank','Account · •• 4082']
}
const codes=Object.keys(markets)
const walletValue=(m,n,c)=>c==='NGN'?n:m.foreign?.[c]??(c==='USD'?m.dollars:undefined)??markets[c][4]
const options=()=>codes.map(c=>h('option',{key:c,value:c},c+' · '+markets[c][0]))

function PersonalFront({path,startEditing=false}){
 const ui=session.ui||{},[model,set]=React.useState(ui)
 const patch=values=>{const next={...model,...values};set(next);send('personalUI',next)}
 const hidden=model.private, current=codes.includes(model.currency)?model.currency:'NGN', funds=c=>mask(amount(walletValue(model,balance,c),markets[c][2]))
 const icon=(name,size=20)=>h(component('V7Icon'),{name,size})
 const a=(href,style,...kids)=>h('a',{href,className:style},...kids)
 const div=(style,...kids)=>h('div',{className:style},...kids)
 const btn=(style,onClick,...kids)=>h('button',{type:'button',className:style,onClick},...kids)
 const small=t=>h('small',null,t)
 const row=(symbol,label,sub,to,last)=>a(to,'rf-row',div('rf-symbol',icon(symbol)),div('rf-copy',h('strong',null,label),small(sub)),last||icon('chevron-right',17))
 const head=(text,to)=>div('rf-head',h('h2',null,text),to&&a(to,'','View all'))
 const amount=(val,unit='₦')=>unit+Math.floor(val/100).toLocaleString('en-US')+'.'+String(val%100).padStart(2,'0')
 const mask=v=>hidden?'••••••':v
 const balance=8425000+(model.credit||0)-(model.debit||0)
 const [term,search]=React.useState(''),[editing,edit]=React.useState(startEditing),[tab,select]=React.useState(0)
 const services=[
 ['phone-call','Airtime','/buy/airtime'],['wifi','Data','/buy/data'],['zap','Electricity','/buy/electricity'],['tv','TV','/buy/cable'],['graduation-cap','Education','/education'],['plane','Travel eSIM','/marketplace'],['globe','Send abroad','/international'],['receipt','Bills','/buy'],['credit-card','Cards','/cards'],['router','Internet','/buy/router-mifi'],['repeat','Convert','/convert'],['arrow-down-left','Request','/request-payment'],['book-open','Exam PIN','/buy/exam-pin'],['shield','Medical','/buy/medical'],['smartphone','Abroad','/buy/intl-topup']]
 const fav=model.fav||[0,1,2,3,4,5,6]

 const grid=ids=>div('rf-grid',...ids.map(i=>{
  const [sym,name,href]=services[i]||['layout-grid','More','/connect/all']
  return a(href,'rf-tile',div('rf-symbol',icon(sym,22)),name)
 }))
 const actions=(c=current)=>div('rf-actions',...[['plus','Add money','/wallet/fund?currency='+c],['arrow-up-right','Send',c==='NGN'?'/wallet/money':'/international?currency='+c],['arrow-down-left','Receive','/receive/'+c.toLowerCase()],['repeat','Convert','/convert?currency='+c]].map(([sym,name,to])=>a(to,'',div('',icon(sym)),name)))
 const balanceToggle=()=>h('button',{type:'button','aria-label':hidden?'Show balances':'Hide balances',onClick:()=>patch({private:!hidden})},h('svg',{width:21,height:21,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8},h('path',{d:'M2 12Q12 -3 22 12Q12 27 2 12Z'}),h('circle',{cx:12,cy:12,r:3}),hidden&&h('path',{d:'M3 3L21 21'})))
 const currency=()=>h('select',{'aria-label':'Currency',value:current,onChange:e=>patch({currency:e.target.value})},...codes.map(c=>h('option',{key:c,value:c},markets[c][3]+' '+c)))
 const title=t=>h('h1',null,t)
 const nav=(name,to='/home')=>div('rf-bar',h('a',{href:to,'aria-label':'Back'},icon('arrow-left')),name,h('a',{href:'/support','aria-label':'Support'},icon('headphones')))
 const note=t=>div('rf-note',icon('info',18),t)
 const fact=(k,v)=>div('rf-fact',k,h('strong',null,v))
 const body=(...children)=>h('main',{className:'rf'},...children)
  const [agree,consent]=React.useState(false)
 const walletPage=(heading,intro,...content)=>body(nav('Wallets','/wallet'),title(heading),intro&&h('p',null,intro),...content)
 if(Object.hasOwn(localScenes,path))return h(LocalFront,{path,model,patch,balance,ui:{div,a,icon,btn,title,fact,note,amount,small}})
 if(Object.hasOwn(moneyScenes,path))return h(MoneyFront,{path,model,patch,balance,ui:{div,a,icon,btn,title,fact,note,amount,small}})
 if(path==='/wallet/naira-account')return walletPage('Naira wallet','',div('rf-hero',div('rf-line',h('strong',null,'NGN'),'Available balance',balanceToggle()),h('strong',null,mask(amount(balance))),actions('NGN')),fact('Pending incoming',mask('₦5,000.00')),fact('Reserved',mask('₦2,000.00')),note('Only your available balance can be spent.'),row('landmark','Receiving details','Local bank transfers','/receive/ngn'),row('history','Wallet activity','','/activity'),row('receipt','Download statement','','/wallet/history'),row('arrow-up-right','Withdraw to my bank','','/wallet/withdraw'))
 if(path==='/receive/add')return walletPage('Receiving accounts','Check availability before requesting bank details.',row('globe','Euro · EUR',model.applied?'Application in review':'Check eligibility','/receive/eur'),row('clock','Pound · GBP','Application in review','/receive/gbp'),row('wallet','Dollar · USD','Already active','/receive/usd'),note('Receiving details may need an extra check. You’ll see the terms before you agree.'),a('/support','rf-text','Why is a currency missing?'),a('/receive/eur','rf-main',model.applied?'Track request':'Check euro eligibility'))
 if(path==='/receive/eur'&&!model.applied)return walletPage('Request receiving details','Review the terms for your chosen currency.',fact('Selected currency','EUR · Euro'),fact('Purpose','Eligible transfers'),fact('Identity check','Complete'),fact('Example opening fee','€0.00'),row('info','Receiving rules','Sender types, limits and charges','/receive/rules-eur'),h('label',null,h('input',{type:'checkbox',checked:agree,onChange:e=>consent(e.target.checked)}),' I agree to the account terms.'),h('button',{type:'button',className:'rf-main',disabled:!agree,onClick:()=>{if(agree)patch({applied:true})}},'Request details'))
 if(['/receive/gbp','/receive/pending','/receive/eur'].includes(path))return walletPage('Request received','We’ll let you know when your details are ready.',note('Waiting for approval. You can keep using your other wallets.'),fact('Currency',path.endsWith('eur')?'EUR':'GBP'),fact('Request','RV-DEMO-04'),fact('Next update','In Notifications'),a('/notifications','rf-text','Track request'),a('/wallet','rf-main','Back to Wallets'))
 if(path==='/receive')return walletPage('Receive money','How would you like to get paid?',row('landmark','Share naira details','For an eligible bank transfer','/receive/ngn'),row('globe','Share dollar details','Check payment methods first','/receive/usd'),row('clock','Pound details','Check receiving status','/receive/gbp'),row('globe','Euro details','Check receiving eligibility','/receive/eur'),row('arrow-down-left','Request a payment','Set an amount and share a link','/request-payment'),row('repeat','Convert between wallets','','/convert'),row('plus','Add a currency','','/receive/add'),row('info','Receiving rules','','/receive/rules'))
 if(path==='/receive/usd'||path==='/receive/ngn'||path.startsWith('/receive/share-')){
  const dollar=path.endsWith('usd'),preview=path.includes('share-'),rules=dollar?'/receive/rules':'/receive/rules-ngn'
  const details=[fact('Name','Ada Okafor'),fact('Bank','Sample bank'),fact('Account',dollar?'Demo •••• 6280':'Demo •••• 1492'),dollar?fact('Routing','Demo •••• 0101'):fact('Reference','RV-DEMO-07')]
  if(preview)return walletPage('Share receiving details','Only the details shown here will be included.',fact('Method',dollar?'USD · Local transfer':'NGN · Virtual collection'),...details,note('Copy and share are disabled in this demo.'),a(rules,'rf-text','Review sender rules'),a('/receive','rf-main','Done'))
  return walletPage(dollar?'Receive USD':'Receive NGN',dollar?'Choose the method your sender will use.':'Transfers need the correct payment reference.',dollar?div('rf-tabs',btn('selected',()=>select(0),'Local transfer'),btn('',()=>rvNavigate('/receive/restricted'),'Wire')):note('Virtual collection account. Transfers credit your naira wallet.'),...details,row('info',dollar?'Who can pay me?':'Sender rules and fees','View sender rules and charges',rules),dollar&&a('/wallet/documents','rf-text','Proof of account'),note('Demo only. These details cannot receive money.'),a('/receive/share-'+(dollar?'usd':'ngn'),'rf-main',dollar?'Preview what to share':'Preview details'))
 }
 if(path.startsWith('/receive/rules')){
  const ngn=path.endsWith('ngn'),eur=path.endsWith('eur')
  return walletPage('Receiving rules','Check these details before you send instructions.',fact('Method',eur?'EUR · Eligible transfers':ngn?'NGN · Virtual collection':'USD · Local transfer'),!eur&&!ngn&&fact('Sender','Approved clients'),fact('Currency',eur?'EUR':ngn?'NGN':'USD'),fact(eur?'Example opening fee':'Example fee',eur?'€0.00':ngn?'₦0.00':'$0.00'),!eur&&fact('Reference',ngn?'RV-DEMO-07':'If requested'),note(eur?'Sender rules and limits are pending approval.':'Other transfer types may be returned. Confirm the method with the sender.'),a('/deposit-trace','rf-text','I’m missing a payment'),a(eur?'/receive/eur':'/receive','rf-main',eur?'Return to request':'Choose a method'))
 }
 if(path==='/wallet/documents')return walletPage('Your documents','Choose the document you need.',row('receipt','Statement','December · '+current+' · Ready','/wallet/history'),row('landmark','Proof of account','USD · Available on request','/support'),a('/wallet/history','rf-text','Change statement period'),note('Your statement includes private information. Save it somewhere only you can access.'))
 if(path==='/receive/restricted')return walletPage('Details unavailable','This receiving method is temporarily unavailable.',note('Wait before sharing. Old instructions may no longer work.'),row('clock','What if money is on the way?','','/deposit-trace'),a('/support','rf-text','Get help'),a('/receive','rf-main','Choose another method'))
 if(path==='/home'&&editing)return h(component('ShortcutEditor'),{selected:fav.map(String),choices:[0,1,2,3,4,5,6,9,7,8,10,11,12,13,14].map(i=>({name:({3:'Television',4:'Education payments',6:'International transfers'})[i]||services[i][1],id:String(i)})),onSave:ids=>{patch({fav:ids.map(Number)});edit(false)},onCancel:()=>edit(false)})
 if(path==='/home')return body(
  div('rf-profile',a('/profile','rf-avatar','AO'),div('rf-copy',small('Good morning,'),h('strong',null,'Ada')),h('a',{href:'/support',className:'rf-icon','aria-label':'Support'},icon('headphones')),h('a',{href:'/notifications',className:'rf-icon','aria-label':'Notifications, '+Math.max(0,5-session.alerts.read.length)+' unread'},icon('bell'),session.alerts.read.length<5?h('b',null,5-session.alerts.read.length):null)),
  div('rf-hero',div('rf-line',currency(),'Available balance',balanceToggle()),h('strong',null,funds(current)),actions()),
  head('My wallets','/wallet'),div('rf-strip',...codes.filter(c=>c!==current).map(c=>btn('',()=>patch({currency:c}),h('i',null,markets[c][2]),div('',small(c),h('strong',null,funds(c)))))),
  div('rf-head',h('h2',null,'Quick services'),btn('',()=>edit(!editing),editing?'Close':'Edit')),
  grid([...fav,-1]),
  a('/travel-ready','rf-prompt',icon('smartphone',17),'Your travel eSIM is ready to install',icon('chevron-right',16)),
  head('Recent activity','/activity'),...session.entries.slice(0,2).map(r=>row('receipt',r.name,r.status,'/transactions?ref='+encodeURIComponent(r.ref),mask(amount(r.amount,({EUR:'€',USD:'$',GBP:'£',NGN:'₦'})[r.currency])))),
  row('arrow-up-right','Tomi Ade','Sent · Today, 09:41','/transactions?ref=RV-DEMO-12',mask('−₦12,025')),row('zap','Home meter','Token ready · Yesterday','/transactions?ref=RV-DEMO-18',mask('−₦10,100')))
 if(path==='/service-search'||path==='/connect'||path==='/connect/all'){
  const all=path.endsWith('/all')||path==='/service-search'
  const explore=[['globe','International transfers','Send money abroad','/international'],['graduation-cap','Education payments','Fees, students and payment tracking','/education'],['plane','Travel eSIM','Find a plan or install one','/marketplace'],['repeat','Currency conversion','Exchange between wallets','/convert'],['layout-grid','All services','Browse by category','/connect/all']]
  const list=[...explore.slice(0,-1),...services.map(([s,n,u])=>[s,n,'',u]),['wallet','Wallets','Manage your accounts','/wallet'],['receipt','Statements','Select a date range','/wallet/history'],['headphones','Support','Get help','/support']]
  const found=list.filter(([,n,d],i)=>[n,d].join(' ').toLowerCase().includes(term.trim().toLowerCase())).filter((x,i,arr)=>arr.findIndex(y=>y[3]===x[3])===i)
  return body(all?nav('Services','/connect'):div('rf-services-head',title('Services'),h('a',{href:'/support','aria-label':'Support'},icon('headphones')),h('a',{href:'/notifications','aria-label':'Notifications'},icon('bell'))),all&&title('All services'),!all&&h('p',null,'What do you need today?'),h('label',{className:'rf-search'},icon('search',18),h('input',{type:'search',autoFocus:path==='/service-search',placeholder:'Find a service','aria-label':'Find a service',value:term,onChange:e=>search(e.target.value)})),
   term||all?div('',...found.map(args=>row(...args)),!found.length&&note('No results. Try a different service.')):div('',div('rf-tabs',...['Recent','Favourites'].map((name,i)=>h('button',{type:'button',key:name,className:tab===i?'selected':'','aria-pressed':tab===i,onClick:()=>select(i)},name))),grid(tab?fav:[0,1,2,3]),head('Explore'),...explore.map(args=>row(...args))))
 }
 if(path==='/wallet')return body(title('Wallets'),h('p',null,'Choose a currency to see your balance, receiving details and transactions.'),currency(),actions(),
 ...codes.map(c=>btn('rf-row',()=>patch({currency:c}),div('rf-symbol',markets[c][2]),div('rf-copy',h('strong',null,markets[c][0]),small(c+' · '+(c===current?'Selected':'Select wallet'))),h('strong',null,funds(c)))),
 head('Tools'),row('receipt','Statements','Select a wallet and date range','/wallet/history'),row('plus','Receiving accounts','','/receive/add'),row('layers','Your documents','','/wallet/documents'),row('history','All activity','','/activity'),row('landmark','Withdraw to my bank','NGN wallet','/wallet/withdraw'),row('wallet','Account details',markets[current][0],current==='NGN'?'/wallet/naira-account':'/receive/'+current.toLowerCase()))
 if(path==='/wallet/history')return h(StatementFront,{body,title,nav,a,btn,div,note,amount})
 if(path==='/bill-review'){
  const bill=path==='/bill-review',to=bill?'/buy/airtime':'/wallet/money'
  return body(nav(bill?'Bills and top-ups':'Send money',to),title(bill?'Review airtime':'Review transfer'),div('rf-box',small(bill?'Airtime':'Tomi receives'),bill?'₦1,000.00':'₦12,000.00'),fact('Recipient',bill?'Mum · •• 6612':'Tomi Ade'),fact(bill?'Network':'Bank',bill?'Sample mobile':'Sample bank •• 4082'),fact('From','NGN wallet'),!bill&&fact('Note','December groceries'),fact('Fee',bill?'₦0.00':'₦25.00'),fact('Total debit',bill?'₦1,000.00':'₦12,025.00'),a(to,'rf-text',bill?'Edit number':'Edit details'),a(to,'rf-main','Confirm details in '+(bill?'Airtime':'Send money')))
 }
 return h(FundFront,{path,model,patch,balance,ui:{body,a,btn,div,row,nav,title,note,fact,amount,small}})
}

function FundFront({path,model,patch,balance,ui}){
 const {body,a,btn,div,row,nav,title,note,fact,amount,small}=ui
 const withdraw=path==='/wallet/withdraw'
 const [step,go]=React.useState(({'/deposit-pending':3,'/deposit-confirmed':4,'/deposit-trace':5,'/wallet/withdraw':7,'/fund/bank':2,'/fund/card':6,'/fund/review':9,'/withdraw/review':8})[path]||1)
 const [raw,enter]=React.useState(withdraw||step===8?'20,000.00':'5,000.00'),[dest,pick]=React.useState(session.walletCode||model.currency||'NGN'),[reason,choose]=React.useState('Delayed'),[pin,type]=React.useState(''),[error,say]=React.useState('')
 const value=/^(?:\d{1,8}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,2})?$/.test(raw)?Number(raw.replaceAll(',','').split('.')[0])*100+Number((raw.split('.')[1]||'').padEnd(2,'0')):0
 const input=h('label',null,'Amount',h('input',{inputMode:'decimal',value:raw,onChange:e=>{enter(e.target.value);say('')},onFocus:e=>e.target.select()}))
 const forward=n=>{say('');type('');go(n);window.scrollTo(0,0)}
 const submit=(text,n)=>btn('rf-main',()=>forward(n),text)
 const ref='RV-DEMO-07'
 const page=(label,desc,...children)=>body(nav('Funding',withdraw?'/wallet':'/wallet/fund'),title(label),desc&&h('p',null,desc),...children,error&&h('p',{role:'alert'},error))
 if(step===1)return body(nav('Funding','/wallet'),title('Add money'),model.draft&&a('/send/resume','rf-text','Return to transfer'),h('p',null,'Where should the money go?'),h('label',null,'Destination',h('select',{value:dest,onChange:e=>pick(e.target.value)},...options())),
 dest==='NGN'?div('',row('landmark','Bank transfer','View the correct deposit details','/fund/bank'),row('credit-card','Debit card','Check fees before paying','/fund/card')):row('repeat','Convert currency','Add '+dest+' from another wallet','/convert?to='+dest),
 note('Only methods available for your wallet appear here.'),a('/deposit-trace','rf-text','Looking for a previous deposit?'))
 if(step===2)return page('Bank transfer','Use these example details to understand the steps.',fact('Destination','NGN wallet'),fact('Bank','Sample bank'),fact('Account','Demo •••• 1492'),fact('Reference',ref),fact('Example fee','₦0.00'),note('Demo only. Do not send money to these details.'),a('/support','rf-text','Check deposit limits'),a(model.credit?'/deposit-confirmed':'/deposit-pending','rf-main','Check for my transfer'))
 if(step===3)return page('Looking for your transfer','We haven’t confirmed your deposit yet.',note('Waiting for confirmation. Do not send the money again.'),fact('Destination','NGN wallet'),fact('Reference',ref),a('/deposit-trace','rf-text','I used another reference'),a('/activity','rf-main','View activity'))
 if(step===4)return page('Money added','Your available balance now includes this deposit.',div('rf-box','+₦5,000.00',small('Added to NGN wallet')),fact('Deposit','₦5,000.00'),fact('Fee','₦0.00'),fact('Reference',ref),fact('Status','Completed'),a('/support?payment='+ref,'rf-text','Report an issue'),a('/wallet','rf-main','View wallet'))
 if(step===5)return page('Find a deposit','Tell us what happened so we can trace it.',div('rf-tabs',...['Delayed','Wrong reference','Duplicate'].map(n=>btn(reason===n?'selected':'',()=>choose(n),n))),fact('Wallet','NGN · Naira'),h('label',null,'Date sent',h('input',{type:'date',defaultValue:'2026-12-14'})),input,h('label',null,'Bank reference',h('input',{placeholder:'Enter if available',maxLength:36})),note('Do not include a PIN, card number or password.'),btn('rf-main',()=>value?rvNavigate('/support?payment='+ref):say('Check the amount.'),'Continue to support'))
 const card=step===6||step===9,fee=card?5000:2500
 if(step===6||step===7)return page(card?'Add by debit card':'Withdraw to my bank',card?'Your payment provider will collect card details securely.':'Choose an approved account in your name.',!card&&div('',fact('From','NGN wallet · '+amount(balance)),row('landmark','Ada Okafor','Sample bank •• 4921','/profile/p12','Selected')),input,
 card?div('',fact('Example fee',amount(fee)),fact('Card charge',amount(value+fee)),fact('Wallet receives',amount(value)),fact('Payment method','Provider checkout'),note('Closing checkout may leave a payment pending.')):a('/profile/p12','rf-text','Manage linked accounts'),
 btn('rf-main',()=>!value?say('Enter an amount in naira.'):!card&&value+fee>balance?say('The amount and fee exceed your available balance.'):forward(card?9:8),card?'Review card funding':'Review withdrawal'))
 if(step===8||step===9)return page(card?'Review card funding':'Review withdrawal','',div('rf-box',small(card?'To your wallet':'To your bank'),amount(value)),card?div('',fact('Payment method','Debit card'),fact('Destination','NGN wallet')):div('',fact('Recipient','Ada Okafor'),fact('Bank','Sample bank •• 4921'),fact('From','NGN wallet')),fact('Fee',amount(fee)),fact(card?'Total card charge':'Total debit',amount(value+fee)),card&&note('Complete any verification requested by your card issuer.'),btn('rf-text',()=>forward(card?6:7),card?'Edit amount':'Edit withdrawal'),submit(card?'Continue to checkout':'Approve '+amount(value+fee),card?10:11))
 if(step===12)return page('Processing','Check Activity for updates. Do not pay again.',fact('Reference',model.pending),model.draft&&a('/send/resume','rf-text','Return to transfer'),a('/activity','rf-main','View activity'))
 return page(step===10?'Card checkout':'Confirm withdrawal','Offline payment · Use test PIN 1234.',fact('Total',amount(value+fee)),h('label',null,'Test PIN',h('input',{type:'password',inputMode:'numeric',autoComplete:'off',maxLength:4,value:pin,onChange:e=>type(e.target.value)})),btn('rf-main',()=>{
  if(pin!=='1234')return say('Check your test PIN.')
  const id='RV-TEST-'+(step===10?'CARD':'BANK')+'-'+value
  if(!session.entries.some(e=>e.ref===id))send('paymentRow',{product:'Wallet',name:step===10?'Card funding':'Withdrawal',amount:step===10?value:value+fee,currency:'NGN',ref:id,status:'Processing',description:'Waiting for confirmation',incoming:step===10,date:'Today',fee})
  patch({pending:id});forward(12)
 },'Confirm'),btn('rf-text',()=>forward(step===10?9:8),'Back to review'))
}

function StatementFront({body,title,nav,a,btn,div,note}){
 const [wallet,choose]=React.useState(session.walletCode||session.ui?.currency||'NGN')
 const [from,start]=React.useState('2026-12-01'),[to,end]=React.useState('2026-12-31')
 const [format,select]=React.useState('PDF'),[msg,say]=React.useState('')
 const dates=(label,value,set)=>h('label',null,label,h('input',{type:'date',value,onChange:e=>{set(e.target.value);say('')}}))
 function prepare(){
  if(!from||!to||from>to)return say('Choose a valid start and end date.')
  const rows=[['Travel','EUR',-900],['Travel eSIM','GBP',-1500],['Tomi Ade','NGN',-1202500],['Home meter','NGN',-1010000],['Bank transfer','NGN',500000],['Studio Tools','USD',-1200],['TV renewal','NGN',600000],...session.entries.filter(r=>r.status==='Completed').map(r=>[r.name,r.currency,r.incoming?r.amount:-r.amount])]
  const date='2026-12-14'
  const entries=rows.filter(([,c])=>c===wallet&&from<=date&&date<=to)
  if(!entries.length)return say('No completed entries for these dates.')
  if(entries.length>16)return say('Too many entries for the offline statement.')
  send('statement',{format,lines:[wallet+'   '+from+' to '+to,'Date | Description | Currency | Amount',...entries.map(([name,c,n])=>[date,name,c,(n/100).toFixed(2)].join(' | '))]})
  say(entries.length+' entries prepared · '+format)
 }
 return body(nav('Wallets','/wallet'),title('Account statement'),h('p',null,'Choose the wallet and period to include.'),h('label',null,'Wallet',h('select',{value:wallet,onChange:e=>{choose(e.target.value);say('')}},...options())),dates('From',from,start),dates('To',to,end),div('rf-tabs',...['PDF','CSV'].map(f=>btn(f===format?'selected':'',()=>{select(f);say('')},f))),note('The file includes entries for the selected wallet only.'),a('/activity','rf-text','See individual transactions'),btn('rf-main',prepare,'Prepare statement'),h('p',{role:'status'},msg))
}
