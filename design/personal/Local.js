// Standalone walkthrough. Accept only the masked guide account and demo alias.
const localScenes={
 '/review/d05':'L05','/send/resume':'L01',
 '/wallet/money':'L01','/send/bank':'L02','/send/name':'L03','/send/amount':'L04',
 '/transfer-review':'L05','/send/approve':'L06','/send/raviion':'L07','/send/internal-review':'L08',
 '/send/shortfall':'L09','/profile/recipients':'L10','/recipient-search':'L10',
 '/send/recipient':'L11','/send/remove':'L12','/send/banks':'L13','/send/unavailable':'L14','/recipient-change':'L15'
}
function LocalFront({path,model,patch,balance,ui}){
 const {div,a,icon,btn,title,fact,note,amount,small}=ui
 const draft=path==='/send/resume'?model.draft:null
 const start=draft?(draft.via?'L07':'L04'):localScenes[path],use=React.useState
 const [page,move]=use(start),[error,say]=use(''),[pin,type]=use('')
 const [bank,pick]=use('Sample bank'),[number,enter]=use('••••••4082')
 const [alias,identify]=use('demo-ada'),[via,onApp]=use(['L07','L08'].includes(start))
 const [verified,confirmName]=use(['L03','L04','L05','L06','L09'].includes(start))
 const [query,search]=use(''),[filter,choose]=use('All'),[bankQuery,find]=use('')
 const [save,remember]=use(false),[nickname,rename]=use(model.nickname??'Groceries')
 const [sum,change]=use(draft?.sum??(via?'3,000.00':start==='L09'?amount(balance,''):'12,000.00'))
 const [memo,write]=use(draft?.memo??(via?'Lunch':'December groceries')),[ref,record]=use('')
 const lock=React.useRef(false),focus=React.useRef(null)
 const go=next=>{move(next);say('');type('');window.scrollTo(0,0)}
 const edit=()=>via?'L07':'L04',review=()=>via?'L08':'L05'
 const payer=via?'Ada O.':'Tomi Ade',bankText=bank+' •• 4082'
 const money=n=>amount(n),short=n=>money(n).replace(/\.00$/,'')
 const principal=sum.endsWith('.')?0:readMinor(sum),fee=via?0:2500,total=principal+fee
 const known=via?alias.trim()==='demo-ada':verified&&number==='••••••4082'&&bank==='Sample bank'
 const action=(label,fn)=>btn('rf-main',fn,label,icon('arrow-up-right',17))
 const text=(label,fn)=>btn('rf-text',fn,label)
 const field=(label,value,fn,attr={})=>h('label',{className:'mf-field'},label,h('input',{value,autoComplete:'off',onChange:e=>{say('');fn(e.target.value)},...attr}))
 const amountField=()=>h('label',{className:'mf-field mf-money'},'Amount',div('mf-value',h('input',{value:sum,inputMode:'decimal',maxLength:16,onFocus:e=>e.target.select(),onChange:e=>{say('');change(e.target.value)}}),h('b',null,'NGN')))
 const noteField=()=>field('Note (optional)',memo,write,{maxLength:80})
 const row=(glyph,name,detail,fn)=>btn('rf-row',fn,div('rf-symbol',icon(glyph)),div('rf-copy',h('strong',null,name),detail&&small(detail)),icon('chevron-right',16))
 const lookup=(label,v,fn)=>h('label',{className:'lf-search'},icon('search',18),h('input',{type:'search',placeholder:label,'aria-label':label,value:v,onChange:e=>fn(e.target.value)}))
 const screen=(name,back,description,primary,...children)=>h('main',{key:page,className:'rf mf lf'},
  div('rf-bar',h('button',{'aria-label':'Back',onClick:()=>back?go(back):rvNavigate('/home')},icon('arrow-left')),['L13','L14','L15'].includes(page)?'Payment exceptions':'Send money',h('a',{href:'/support','aria-label':'Support'},icon('headphones'))),
  title(name),description&&h('p',null,description),...children,error&&h('p',{role:'alert'},error),primary&&div('mf-bottom',primary))
 function begin(internal){
  onApp(internal);confirmName(false);remember(false);pick('Sample bank');enter('••••••4082')
  change(internal?'3,000.00':'12,000.00');write(internal?'Lunch':'December groceries');identify('demo-ada')
  go(internal?'L07':'L02')
 }
 function check(){
  confirmName(false)
  if(number!=='••••••4082'||bank!=='Sample bank')return go('L14')
  confirmName(true);go('L03')
 }
 function validate(next){
  if(!known)return say('Check the recipient before continuing.')
  if(!principal)return say('Enter a positive amount with up to two decimal places.')
  if(total>balance)return go('L09')
  next()
 }
 function approve(){
  if(lock.current)return
  if(pin!=='1234'){type('');return say('Check your offline PIN.')}
  validate(()=>{
   lock.current=true
   const id='RV-LOCAL-'+String((model.localCount||0)+1).padStart(3,'0')
   patch({draft:null,localCount:(model.localCount||0)+1,debit:(model.debit||0)+total})
   send('paymentRow',{name:payer,ref:id,amount:total,fee,currency:'NGN',incoming:false,date:'Today · 09:41 WAT',status:'Completed',product:via?'Raviion':'Transfers',description:memo.trim()||'Transfer'})
   record(id);go('done')
  })
 }
 if(page==='L01')return screen('Send money',null,'Choose how the recipient will get paid.',null,
  row('landmark','To a bank','Send to a Nigerian account',()=>begin(false)),
  row('users-round','To someone on Raviion','Use an approved identifier',()=>begin(true)),
  row('globe','Send abroad','Check a rate and delivery method',()=>rvNavigate('/international')),
  row('contact','Saved recipients','Find or manage a recipient',()=>go('L10')),
  path!=='/send/resume'&&model.draft&&row('receipt','Resume transfer','Review the amount and fee',()=>rvNavigate('/send/resume')),h('h2',null,'Recent'),row('user','Tomi A.','Sample bank •• 4082',()=>begin(false)))
 if(page==='L02')return screen('Who are you paying?','L01','',action('Check recipient',check),
  div('mf-field','From',h('strong',null,'NGN · '+money(balance))),
  btn('lf-search',()=>go('L13'),icon('search',18),'Search banks'),
  btn('mf-field lf-bank',()=>go('L13'),'Bank',h('strong',null,bank)),
  field('Account number',number,v=>{enter(v);confirmName(false)},{ref:focus,maxLength:10,onFocus:e=>e.target.select(),placeholder:'Use the masked example'}),
  number!=='••••••4082'&&text('Use example account',()=>{enter('••••••4082');pick('Sample bank');confirmName(false)}),
  row('contact','Select a saved recipient','',()=>go('L10')),note('We’ll check the account name before you continue.'))
 if(page==='L03')return screen('Check the name','L02','Does this match the person you want to pay?',action('Yes, continue',()=>{if(!known)return check();if(save)patch({removed:false,nickname});go('L04')}),
  div('rf-box','Tomi Ade',small(bank+' · •• 4082')),h('label',{className:'lf-save'},h('input',{type:'checkbox',checked:save,onChange:e=>remember(e.target.checked)}),'Save this recipient'),
  note('If the name is unfamiliar, go back and check the account number.'),text('Change details',()=>go('L02')))
 if(page==='L04')return screen('How much?','L03','You’re sending to Tomi Ade.',action('Review transfer',()=>validate(()=>go('L05'))),amountField(),fact('Available',money(balance)),noteField(),fact('Fee',money(fee)),fact('Total debit',money(total)),total>balance?fact('Shortfall',money(total-balance)):fact('Balance after',money(balance-total)),text('Change recipient',()=>go('L02')))
 if(page==='L07')return screen('Send on Raviion','L01','Use the recipient’s approved Raviion identifier.',action('Review transfer',()=>validate(()=>go('L08'))),
  field('Recipient',alias,identify,{maxLength:32}),text('Find a saved recipient',()=>go('L10')),
  known?note('Recipient confirmed as Ada O.'):note('Use demo-ada to review this offline payment.'),amountField(),noteField())
 if(path==='/review/d05'&&page==='L05'&&!via){
  const ready=known&&principal>0&&total<=balance
  return h('main',{className:'rf mf lf lf-wide'},
   div('rf-bar',a('/wallet/money','rf-text','Back'),title('Send money'),a('/support','rf-text','Help')),
   div('lf-columns',
    h('section',null,h('h2',null,'Recipient and amount'),
     div('mf-field','From',h('strong',null,'NGN wallet · '+money(balance))),
     row('users-round',payer,bankText,()=>go('L01')),amountField(),noteField(),
     fact('Balance after',ready?money(balance-total):'—'),text('Change recipient',()=>go('L01'))),
    h('section',null,h('h2',null,'Review transfer'),
     fact('Recipient',payer),fact('Bank',bankText),fact('Source','NGN wallet'),
     fact('They receive',principal?money(principal):'—'),fact('Fee',money(fee)),
     fact('Total debit',principal?money(total):'—'),
     note('Confirm the name and amount. You’ll enter your PIN next.'),
     error&&h('p',{role:'alert'},error),
     div('mf-bottom',action(ready?'Approve '+short(total):'Check amount',()=>validate(()=>go('L06')))))))
 }
 if(page==='L05'||page==='L08')return screen('Review transfer',edit(),'',action('Approve '+short(total),()=>validate(()=>go('L06'))),
  div('mf-field mf-money',via?'Ada receives':'Tomi receives',div('mf-value',h('strong',null,amount(principal,'')),h('b',null,'NGN'))),
  fact('Recipient',payer),via?fact('Via','Raviion'):fact('Bank',bankText),fact('From','NGN wallet'),memo&&fact('Note',memo),fact(via?'Fee':'Transfer fee',money(fee)),fact('Total debit',money(total)),text('Edit details',()=>go(edit())))
 if(page==='L06')return screen('Approve payment',review(),'Pay '+short(total)+' from your NGN wallet to send '+short(principal)+' to '+payer+'.',action('Confirm payment',approve),
  h('label',{className:'lf-pin'},h('input',{type:'password',autoComplete:'off',inputMode:'numeric',maxLength:4,'aria-label':'Offline PIN',value:pin,onChange:e=>{say('');type(e.target.value.replace(/[^0-9]/g,''))},onKeyDown:e=>{if(e.key==='Enter')approve()}}),...Array.from({length:4},(_,i)=>h('span',{key:i,'aria-hidden':true},pin.length>i?'●':''))),
  note('Keep your PIN private. Raviion will never ask you to read it aloud.'),a('/profile/p06','rf-text','Forgot my PIN'),text('Back to review',()=>go(review())))
 if(page==='done')return screen('Transfer complete',null,'Offline payment',a('/transactions?ref='+ref,'rf-main','View receipt'),div('rf-box',money(principal),small('Sent to '+payer)),fact('Fee',money(fee)),fact('Total debit',money(total)),fact('Reference',ref),a('/wallet','rf-text','View wallets'))
 if(page==='L09')return screen('Check the amount',edit(),'You don’t have enough for the transfer and fee.',action('Change amount',()=>go(edit())),div('mf-field','Amount',h('strong',null,money(principal))),fact('Available',money(balance)),fact('Fee',money(fee)),fact('Shortfall',money(Math.max(0,total-balance))),note('You haven’t been charged.'),text('Add money',()=>{patch({draft:{via,sum,memo}});rvNavigate('/wallet/fund')}))
 if(page==='L10'){
  const entries=[
   !model.removed&&['People','user','Tomi Ade','Sample bank •• 4082',()=>go('L11'),nickname],
   ['Bills','phone-call','Mum','Mobile •• 6612',()=>rvNavigate('/buy/airtime')],
   ['Bills','zap','Home meter','Prepaid •• 8840',()=>rvNavigate('/buy/electricity')],
   ['Schools','graduation-cap','Ife’s tuition','Sample College',()=>rvNavigate('/education')]
  ].filter(r=>r&&(filter==='All'||filter===r[0])&&[r[2],r[3],r[5]].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return screen('Saved recipients','L01','',action('Start a transfer',()=>go('L01')),
   lookup('Find a name or nickname',query,search),
   div('lf-tabs',...['All','People','Bills','Schools'].map(t=>h('button',{key:t,'aria-pressed':filter===t,onClick:()=>choose(t)},t))),
   ...entries.map(([group,glyph,name,desc,fn])=>row(group==='People'&&model.favourite?'badge-check':glyph,name,desc,fn)),
   !entries.length&&note('No matching recipients.'),text('Add a recipient',()=>{begin(false);remember(true)}))
 }
 if(['L11','L12'].includes(page)&&model.removed)return screen('Saved recipients','L10','This recipient was removed.',action('View saved recipients',()=>go('L10')),a('/activity','rf-text','Past payments'))
 if(page==='L11')return screen('Tomi Ade','L10','',action('Send again',()=>begin(false)),
  div('rf-box','Tomi Ade',small('Sample bank · •• 4082')),field('Nickname',nickname,rename,{maxLength:40,onBlur:()=>patch({nickname:nickname.trim()})}),
  h('label',{className:'lf-save'},h('input',{type:'checkbox',checked:!!model.favourite,onChange:e=>patch({nickname,favourite:e.target.checked})}),'Mark as favourite'),
  row('landmark','Change bank details','',()=>{begin(false);enter('');remember(true)}),
  row('history','Past payments','',()=>rvNavigate('/activity')),text('Remove recipient',()=>go('L12')))
 if(page==='L12')return screen('Remove this recipient?','L11','Tomi will disappear from your saved recipients.',action('Remove recipient',()=>{patch({removed:true,nickname:'',favourite:false});rename('');search('');choose('All');go('L10')}),
  fact('Bank','Sample bank'),fact('Account','•••• 4082'),note('Your past transactions and receipts will stay in Activity.'),text('Keep recipient',()=>go('L11')))
 if(page==='L13'){
  const found=['Sample bank','Example bank','Demo bank'].filter(b=>b.toLowerCase().includes(bankQuery.toLowerCase().trim()))
  const bankRow=b=>h('button',{key:b,className:'rf-row',disabled:b==='Demo bank',onClick:()=>{confirmName(false);pick(b);find('');go('L02');requestAnimationFrame(()=>focus.current?.focus())}},div('rf-symbol',icon('landmark')),div('rf-copy',b,small(b==='Demo bank'?'Transfers paused':'Available')))
  return screen('Select a bank','L02','',null,lookup('Search by bank name',bankQuery,find),found.includes('Sample bank')&&div('',h('h2',null,'Recently used'),bankRow('Sample bank')),found.some(b=>b!=='Sample bank')&&div('',h('h2',null,'Other banks'),...found.filter(b=>b!=='Sample bank').map(bankRow)),!found.length&&note('No matching banks.'),a('/support','rf-text','Bank not listed?'))
 }
 if(page==='L14')return screen('We couldn’t check the name','L02','The bank hasn’t confirmed this account yet.',action('Check name again',()=>{if(bank!=='Sample bank'||number!=='••••••4082')return say('No match. Change the bank or number to use the example account.');check()}),fact('Bank',bank),fact('Account','•••• '+number.slice(-4)),note('No transfer has been submitted.'),text('Change bank or number',()=>go('L02')))
 return screen('Review the new details','L10','The name is different from your saved recipient.',action('Recheck details',()=>{confirmName(false);enter('');go('L02')}),fact('Saved name','Tomi Ade'),fact('Returned name','Tomi B.'),fact('Bank','Sample bank'),note('Check directly with the person you intend to pay.'),text('Choose another recipient',()=>go('L10')))
}
