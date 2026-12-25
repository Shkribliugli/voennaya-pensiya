// Денежное довольствие за полный месяц. Внутренние суммы в копейках, ставки в сотых долях процента.
const income=(()=>{
 const key='vp_income'
 const fsbFields=['guard','complexity','additional']
 const maxPayments=20
 const grades=[['0','Нет'],['5','3-й класс'],['10','2-й класс'],['20','1-й класс'],['30','Мастер']]
 const payUnits={rub:'Сумма до НДФЛ, ₽',post:'% от должностного оклада',salary:'% от суммы окладов'}
 const validPayments=rows=>Array.isArray(rows)&&rows.length<=maxPayments&&rows.every(row=>
  row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).length===3&&
  typeof row.name==='string'&&row.name.length<=60&&typeof row.value==='string'&&row.value.length<=16&&
  typeof row.unit==='string'&&Object.hasOwn(payUnits,row.unit))
 const credits={
  post:'Оклад по должности',rank:'Оклад по званию',service:'За выслугу',
  grade:'Классность',secret:'За секретность',guard:'Охрана государственной границы',
  special:'Особые условия',district:'Районное повышение',north:'Северная надбавка',
  complexity:'Сложность и значимость службы',premium:'Премия',
  additional:'Дополнительная доплата',other:'Другие начисления'
 }
 const baseRates=[[2400000,13],[5000000,15],[20000000,18],[50000000,20],[Infinity,22]]
 const localRates=[[5000000,13],[Infinity,15]]
 const format=c=>money(c/100)
 const delta=c=>(c>0?'+':'')+format(c)
 const pct=n=>(n/100).toLocaleString('ru-RU')+'%'
 const asText=c=>String(c/100).replace('.',',')
 const round=(n,d)=>Math.floor((n+d/2)/d)
 const part=(c,percent)=>round(c*percent,10000)
 function readAmount(raw,label,max=999999999,required=false){
  const value=String(raw??'').trim().replace(/[\s\u202f]/g,'').replace(',','.')
  if(!value&&!required)return 0
  if(!/^\d{1,9}(\.\d{1,2})?$/.test(value)||Number(value)>max)
   throw Error(label+' - укажите число от 0 до '+max.toLocaleString('ru-RU')+', до двух знаков после запятой.')
  const [whole,tail='']=value.split('.')
  return Number(whole)*100+Number(tail.padEnd(2,'0'))
 }
 function taxYtd(cents,scale){
  let base=0,tax=0
  for(const [ceiling,rate] of scale){
   tax+=(Math.min(cents,ceiling*100)-base)*rate
   if(cents<=ceiling*100)break
   base=ceiling*100
  }
  return round(tax,10000)*100
 }
 const monthOK=m=>/^20\d\d-(0[1-9]|1[0-2])$/.test(m)
 function separatePayments(v,items,salary){
  if(v.agency!=='ФСБ')return []
  items.additional=readAmount(v.additional,credits.additional)
  const rows=v.payments??[]
  if(!validPayments(rows))throw Error('Проверьте отдельные выплаты.')
  const list=[]
  if(items.additional)list.push({name:credits.additional,gross:items.additional})
  rows.forEach(({name,unit,value},index)=>{
   const label='Выплата '+(index+1)
   const rub=unit==='rub',basis=unit==='post'?items.post:salary
   if(!value.trim())throw Error(label+' - укажите '+(rub?'сумму':'процент')+' или удалите строку.')
   const n=readAmount(value,label,rub?999999999:1000,true)
   const gross=rub?n:part(basis,n)
   if(!gross)throw Error(label+' - укажите сумму больше нуля или удалите строку.')
   list.push({name:name.trim()||label,gross,index,...(rub?{}:{basis,rate:n})})
  })
  return list
 }
 function regularPay(v){
  const post=readAmount(v.post,'Оклад по должности',10000000,true)
  const rank=readAmount(v.rank,'Оклад по званию',10000000,true)
  const salary=post+rank
  if(!salary)throw Error('Укажите оклады по должности и званию.')
  const rates={
   service:readAmount(v.service,'Надбавка за выслугу',100,true),
   grade:readAmount(v.grade,'Классность',30),
   secret:readAmount(v.secret,'Секретность',65),
   special:readAmount(v.special,'Особые условия',100),
   north:readAmount(v.north,'Северная надбавка',100),
   district:readAmount(v.district,'Районный коэффициент',3,true)-100
  }
  if(rates.district<0)throw Error('Районный коэффициент должен быть не меньше 1.')
  const items={post,rank,service:part(salary,rates.service)}
  for(const k of ['grade','secret','special'])items[k]=part(post,rates[k])
  if(v.agency==='ФСБ'){
   rates.guard=readAmount(v.guard,'Охрана государственной границы',100)
   rates.complexity=readAmount(v.complexity,'Сложность и значимость службы',100)
   if(rates.guard+rates.special>10000)throw Error('Охрана границы и остальные особые условия суммарно превышают 100%. Проверьте проценты.')
   items.guard=part(post,rates.guard)
   items.complexity=part(post,rates.complexity)
  }
  // Граница относится к особым условиям. Особые достижения и разовые выплаты идут сверх базы.
  const base=salary+items.service+items.grade+items.secret+items.special+(items.guard||0)
  items.district=round(base*rates.district,100)
  items.north=part(base,rates.north)
  if(v.unit==='rub')items.premium=readAmount(v.premium,'Премия')
  else{
   rates.premium=readAmount(v.premium,'Премия',300)
   items.premium=part(salary,rates.premium)
  }
  items.other=readAmount(v.other,'Другие начисления')
  return {items,rates,salary,base}
 }
 function calculate(v,prior=null){
  if(!monthOK(v.month))throw Error('Выберите месяц расчёта.')
  const {items,rates,salary,base}=regularPay(v)
  let payments
  try{payments=separatePayments(v,items,salary)}
  catch(error){error.field='payments';throw error}
  const once=payments.reduce((sum,p)=>sum+p.gross,0)
  const gross=base+items.district+items.north+items.premium+items.other+(items.complexity||0)+once
  const local=v.specialTax?gross:items.district+items.north
  const common=gross-local
  // Для сравнения сохраняем одну базу на начало месяца за обоими вариантами.
  const months=Number(v.month.slice(5))-1
  const deduction=v.taxMode==='manual'||v.specialTax?0:readAmount(v.deduction,'Налоговый вычет')
  if(deduction>common)throw Error('Вычет не может превышать основную базу за месяц.')
  const manual=v.taxMode==='manual'
  const previous=prior||(!months||manual?{common:0,local:0}:v.taxMode==='actual'?{
   common:readAmount(v.pastBase,'Основная база с января',999999999,true),
   local:readAmount(v.pastLocal,'Отдельная база с января',999999999,true)
  }:{common:Math.max(0,common-deduction-(v.specialTax?0:once))*months,local:(local-(v.specialTax?once:0))*months})
  const taxCommon=taxYtd(previous.common+common-deduction,baseRates)-taxYtd(previous.common,baseRates)
  const taxLocal=taxYtd(previous.local+local,localRates)-taxYtd(previous.local,localRates)
  const tax=manual?readAmount(v.tax,'НДФЛ из листка',999999999,true):taxCommon+taxLocal
  const withheld=readAmount(v.withheld,'Прочие удержания')
  if(tax+withheld>gross)throw Error('Налог и удержания превышают начисления. Проверьте суммы.')
  const net=gross-tax-withheld
  const paid=String(v.paid??'').trim()===''?null:readAmount(v.paid,'Полученная сумма')
  // После основной выплаты добавляем начисления в порядке ввода.
  // Разницы накопленного налога учитывают вычет, пороги и округление.
  let split=null
  if(once&&!manual){
   const before=v.specialTax?previous.local:previous.common
   const taxable=v.specialTax?local:common-deduction
   const scale=v.specialTax?localRates:baseRates
   let running=taxable-once
   let lastTax=taxYtd(before+Math.max(0,running),scale)
   const mainTax=lastTax
   for(const p of payments){
    running+=p.gross
    const nextTax=taxYtd(before+Math.max(0,running),scale)
    p.tax=nextTax-lastTax
    p.net=p.gross-p.tax
    lastTax=nextTax
   }
   const extraTax=lastTax-mainTax
   const extra=once-extraTax
   if(extra>0&&net>=extra&&payments.every(p=>p.net>=0))split={main:net-extra,extra,extraTax}
  }
  return {items,rates,salary,base,gross,common:common-deduction,local,deduction,previous,manual,taxCommon,taxLocal,tax,withheld,net,paid,split,payments}
 }
 const template={
  month:'',agency:'',type:'',post:'',rank:'',postChoice:'',rankChoice:'',linked:true,
  service:'0',autoService:true,years:'',grade:'0',secret:'',special:'',premium:'',unit:'percent',other:'',
  place:'',district:'1',autoPlace:true,north:'',taxMode:'estimate',specialTax:false,
  pastBase:'',pastLocal:'',deduction:'',tax:'',withheld:'',paid:''
 }
 function validInput(v){
  return !!v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.month==='string'&&monthOK(v.month)&&
   Object.keys(v).every(k=>Object.hasOwn(template,k)||
    v.agency==='ФСБ'&&(k==='payments'?validPayments(v[k]):fsbFields.includes(k)&&typeof v[k]==='string'&&v[k].length<=16))&&
   Object.keys(template).every(k=>
    Object.hasOwn(v,k)&&typeof v[k]===typeof template[k]&&(typeof v[k]!=='string'||v[k].length<=(k==='place'?270:90)))&&
   [...$('agency').options].some(opt=>opt.value===v.agency)&&(!v.type||payTypes[v.agency]?.some(([t])=>t===v.type))&&
   ['estimate','actual','manual'].includes(v.taxMode)&&['percent','rub'].includes(v.unit)&&grades.some(([rate])=>rate===v.grade)
 }
 function valid(data){
  return data&&typeof data==='object'&&!Array.isArray(data)&&
   (data.draft===null||validInput(data.draft))&&Array.isArray(data.records)&&data.records.length<=1200&&
   (data.selected==null||typeof data.selected.month==='string'&&monthOK(data.selected.month)&&
    typeof data.selected.asOf==='string'&&monthOK(data.selected.asOf))&&
   data.records.every(r=>r&&validInput(r.input)&&(r.useServicePlace==null||typeof r.useServicePlace==='boolean')&&
    Number.isSafeInteger(r.net)&&r.net>=0&&Number.isSafeInteger(r.gross)&&r.gross>=r.net&&
    Array.isArray(r.lines)&&r.lines.length<=40+2*(r.input.payments?.length||0)&&r.lines.every(line=>Array.isArray(line)&&line.length===2&&line.every(t=>typeof t==='string'&&t.length<=500)))&&
   new Set(data.records.map(r=>r.input.month)).size===data.records.length
 }
 const readData=()=>load(key,{draft:null,records:[]})
 const thisMonth=()=>today().slice(0,7)
 function monthName(month){
  const s=new Date(month+'-01T12:00Z').toLocaleDateString('ru-RU',{year:'numeric',month:'long',timeZone:'UTC'})
  return s.charAt(0).toUpperCase()+s.slice(1).replace(/\s*г\.$/,'')
 }
 function monthOptions(select,value,records=[]){
  const now=thisMonth()
  const months=new Set([value,...records.map(r=>r.input.month).filter(m=>m<=now)])
  for(let y=+now.slice(0,4);y>=2025;y--)for(let m=12;m>0;m--){
   const month=y+'-'+String(m).padStart(2,'0')
   if(month<=now)months.add(month)
  }
  select.replaceChildren(...[...months].sort().reverse().map(m=>new Option(monthName(m),m)))
  select.value=value
 }
 const recordAt=(data,month)=>data.records.find(r=>r.input.month===month)
 const selection=(month,archive=false)=>month===thisMonth()&&!archive?null:{month,asOf:thisMonth()}
 const frozen=v=>({...v,linked:false,autoService:false,autoPlace:false,years:''})
 const snapshot=(v,x)=>({input:frozen(v),useServicePlace:v.autoPlace,gross:x.gross,net:x.net,lines:breakdown(v,x)})
 function saveMonth(data,saved,oldMonth){
  const {input}=saved
  const records=[saved,...data.records.filter(r=>r.input.month!==input.month&&r.input.month!==oldMonth)]
  records.sort((a,b)=>b.input.month.localeCompare(a.input.month))
  return store(key,{...data,selected:selection(input.month),records})
 }
 function rateFor(place){
  if(!place)return ''
  const point=localPoint(place)
  return point==null?'':rateText(point)
 }
 function districtPercent(raw){
  try{
   const rate=readAmount(raw,'Районный коэффициент',3,true)-100
   return rate>=0?rate:null
  }catch{return null}
 }
 function profileSource(month){
  const ps=periods().filter(p=>p.start)
  const formAgency=$('agency').value
  const when=month===thisMonth()?today():new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10)
  const rows=ps.filter(p=>p.start<=when).map(p=>p.ongoing||p.end>when?{...p,ongoing:true,end:''}:p)
  const active=rows.find(p=>p.ongoing||p.end===when)
  const agency=(!$('post').value&&!$('rank').value&&active?.agency)||formAgency
  let service='',note=''
  const manual=$('manualbonus').checked&&agency===formAgency&&$('bonus').value.trim()
  if(active&&active.agency===agency&&active.kind==='Служба по контракту'&&supportsAllowance(agency)&&!(manual&&month===thisMonth())){
   try{
    const days=allowanceStats(rows,date(when))
    if(days!=null){
     service=String(bonusRate(Math.floor(days/360)))
     note=displayDays(days)+' для надбавки на '+profileDate(date(when))
    }
   }catch{}
  }
  if(!service&&month===thisMonth()&&agency===formAgency&&$('bonus').value.trim()&&(manual||!ps.length)){
   service=$('bonus').value
   note='Из расчёта пенсии. Сверьте с расчётным листком.'
  }
  return {agency,type:agency===formAgency?$('payType').value:'',post:$('post').value,rank:$('rank').value,service,note,place:active?.servicePlace||''}
 }
 function monthly(input,month){
  const next={...input,month,paid:'',pastBase:'',pastLocal:'',tax:''}
  delete next.additional
  delete next.payments
  return next
 }
 function inputFor(data,month,source){
  const now=thisMonth()
  const draft=month===now&&data.draft?.month===now?data.draft:null
  const saved=recordAt(data,month)?.input
  const seed=source||data.draft||data.records.find(r=>r.input.month<month)?.input
  const input=draft||saved?structuredClone(draft||saved):seed?monthly(seed,month):{...template,month}
  // У сохранённого листка ставка фиксирована. Для нового месяца снова ищем место по датам службы.
  if(!draft&&!saved&&seed&&!seed.autoPlace){
   const origin=recordAt(data,seed.month)
   if(origin?.useServicePlace&&origin.input.place===seed.place&&origin.input.district===seed.district)input.autoPlace=true
  }
  sync(input)
  if(!input.post||!input.rank||payTypes[input.agency]&&!input.type)input.linked=false
  return input
 }
 function current(data=readData()){
  const chosen=data.selected
  const saved=chosen?.asOf===thisMonth()&&recordAt(data,chosen.month)
  return saved?structuredClone(saved.input):inputFor(data,thisMonth())
 }
 function sync(v){
  const src=profileSource(v.month)
  if(v.linked)Object.assign(v,{agency:src.agency,type:src.type,post:src.post,rank:src.rank,postChoice:'',rankChoice:''})
  if(v.agency!=='ФСБ')for(const k of [...fsbFields,'payments'])delete v[k]
  if(v.autoService)v.service=v.agency===src.agency&&v.type===src.type?src.service||'0':'0'
  else if(v.years.trim())v.service=/^\d{1,2}$/.test(v.years.trim())?String(bonusRate(Number(v.years))):''
  if(v.autoPlace){
   v.place=src.place
   v.district=v.place?rateFor(v.place):'1'
  }
  return src
 }
 function agencyText(v){
  const type=payTypes[v.agency]?.find(([t])=>t===v.type)
  return [v.agency,type?.[1]].filter(Boolean).join(' · ')
 }
 function breakdown(v,x){
  const lines=[]
  for(const [k,label] of Object.entries(credits)){
   if(k==='additional')continue
   if(k==='district'&&v.agency==='ФСБ'&&(x.items.district||x.items.north))
    lines.push(['База для районного коэффициента и северной надбавки',format(x.base)])
   if(!x.items[k]&&!['post','rank','service'].includes(k))continue
   let formula=''
   if(k==='district')formula=format(x.base)+' × '+pct(x.rates.district*100)
   else if(k in x.rates)formula=format(k==='north'?x.base:['service','premium'].includes(k)?x.salary:x.items.post)+' × '+pct(x.rates[k])
   const name=k==='special'&&x.items.guard?'Другие особые условия (руководство и т. д.)':label
   lines.push([name+(formula?' · '+formula:''),format(x.items[k])])
  }
  for(const p of x.payments){
   const formula=p.rate?' · '+format(p.basis)+' × '+pct(p.rate):''
   lines.push([p.name+formula,format(p.gross)])
  }
  lines.push(['Начислено',format(x.gross)])
  if(!x.manual){
   if(!v.month.endsWith('-01')){
    lines.push([v.taxMode==='actual'?'До месяца по документам':'До месяца по оценке',format(x.previous.common+x.previous.local)])
    if(x.previous.local)lines.push(['Из них по отдельной шкале',format(x.previous.local)])
   }
   if(x.deduction)lines.push(['Налоговый вычет',format(x.deduction)])
   if(x.common)lines.push(['НДФЛ с основной базы '+format(x.common),format(x.taxCommon)])
   if(x.local)lines.push(['НДФЛ с отдельной базы '+format(x.local),format(x.taxLocal)])
  }
  lines.push([x.manual?'НДФЛ по листку':'НДФЛ всего',format(x.tax)])
  if(x.split)lines.push([x.payments.length>1?'В том числе НДФЛ с отдельных выплат':'В том числе НДФЛ с доплаты',format(x.split.extraTax)])
  lines.push(['Прочие удержания',format(x.withheld)])
  if(x.split){
   lines.push(['Основная выплата на руки',format(x.split.main)])
   for(const p of x.payments)lines.push([p.name+' на руки · НДФЛ '+format(p.tax),format(p.net)])
  }
  lines.push(['Всего на руки за месяц',format(x.net)])
  if(x.paid!=null){
   if(x.paid===x.split?.main)lines.push(['Получено по основной выплате',format(x.paid)])
   else lines.push(['Получено',format(x.paid)],['Получено минус итог за месяц',delta(x.paid-x.net)])
  }
  return lines
 }
 const renderLines=rows=>rows.map(([name,value])=>line(escW(name),escW(value))).join('')
 // Дополнительные типовые должности из отдельных приложений, без переноса разрядов между ведомствами.
 function directory(agency,type){
  const book=payBook(agency,type)
  const append=(names,bases)=>names.forEach((name,i)=>book.posts.push([name,indexed2025(bases[i])]))
  if(type==='mil'&&['Росгвардия','МЧС (ГПС)'].includes(agency)){
   const rescue=agency==='МЧС (ГПС)'
   append(['Командир отделения в '+(rescue?'спасательном':'стрелковом')+' взводе',
    'Командир '+(rescue?'спасательного':'стрелкового')+' взвода',
    'Командир '+(rescue?'спасательной':'стрелковой')+' роты',
    'Командир '+(rescue?'спасательного отряда':'стрелкового батальона')],[15000,20000,22000,24000])
  }
  if(agency==='ФСБ')append(['Начальник отделения в отделе территориального органа безопасности',
    'Начальник отдела территориального органа безопасности',
    'Начальник территориального органа безопасности 1-й тарифной группы'],[34800,35400,43200])
  if(agency==='МВД'||agency==='ФСИН'){
   const police=agency==='МВД'
   const where=police?'орган на районном уровне':'учреждение исполнения наказаний или СИЗО'
   append((police?['Следователь / эксперт / инспектор','Старший следователь / эксперт / инспектор','Начальник отделения']:
    ['Инспектор / инженер / психолог','Начальник караула / старший инспектор','Начальник отдела']).map(n=>n+' · '+where+'¹'),
    [15000,15500,police?16500:19000])
   book.note+=' ¹ В Москве, Санкт-Петербурге, Московской и Ленинградской областях для этих должностей действует повышение 10%. Введите итоговый оклад из листка.'
  }
  return book
 }
 function tabs(active){
  return '<div class="segments incomeTabs" role="group" aria-label="Вид расчёта">'+
   [['quick','Пенсия'],['earnings','Довольствие'],['housing','Жильё']].map(([id,title])=>
    `<button type="button" aria-pressed="${id===active}" onclick="go('${id}')">${title}</button>`).join('')+'</div>'
 }
 function home(){
  let v,x
  try{
   const data=readData()
   v=current(data)
   if(!data.draft&&!recordAt(data,v.month)&&!periods().some(p=>p.ongoing&&p.kind!=='Срочная служба'))v=null
   if(v?.post&&v.rank&&(!payTypes[v.agency]||v.type))x=calculate(v)
  }catch{}
  return `<button type="button" id="incomeHome" onclick="go('earnings')">
   <span class="incomeWallet">${icon('wallet',24)}</span>
   <span>Денежное довольствие${x?`<small>${monthName(v.month)} · на руки</small>`:''}
   <b>${x?format(x.net):'Рассчитать на руки'}</b>
   ${x?.split?`<small>Без разовых доплат <strong>${format(x.split.main)}</strong></small>`:''}</span>${icon('arrow',18)}</button>`
 }
 const choice=(k,text,items=[])=>`<label class="incField">${text}<select id="inc-${k}" data-inc="${k}">${items.map(([id,n])=>`<option value="${id}">${n}</option>`).join('')}</select></label>`
 const field=(k,text,hint='0')=>`<label class="incField">${text}<input id="inc-${k}" data-inc="${k}" autocomplete="off" inputmode="decimal" maxlength="16" placeholder="${hint}"></label>`
 function rateField(k){
  return `<label class="incField" for="inc-${k}">${credits[k]}</label>
   <div class="incRate">
    <input id="inc-${k}Range" data-inc="${k}" type="range" min="0" max="100" step="any" value="0" aria-label="${credits[k]}, %">
    <span><input id="inc-${k}" data-inc="${k}" aria-label="${credits[k]}, % вручную" autocomplete="off" inputmode="decimal" maxlength="16" placeholder="0"><b aria-hidden="true">%</b></span>
   </div>`
 }
 const toggle=(k,text)=>`<label class="checkrow">${text}<input type="checkbox" role="switch" id="inc-${k}" data-inc="${k}"></label>`
 const group=(id,title,body,open=false)=>`<details class="card incGroup" id="inc-${id}" ${open?'open':''}><summary>${title}<small id="inc-${id}Note"></small></summary>${body}</details>`
 const slipRows=[
  ['service','2.3','За выслугу лет','salary'],
  ['grade','2.4','Классная квалификация','post'],
  ['secret','2.5','За секретность','post'],
  ['guard','2.6 (24)','Охрана границы','post'],
  ['special','2.6','Другие особые условия (руководство и т. д.)','post'],
  ['district','2.7','Районный коэффициент','base'],
  ['north','2.8','Северная надбавка','base'],
  ['complexity','2.10 (01)','Сложность и значимость','post'],
  ['premium','2.11','Премия','salary']
 ]
 function slipForm(){
  const rates=slipRows.map(([k,code,title])=>{
   const control=k==='grade'?
    '<select id="inc-slip-grade" data-slip="grade" aria-describedby="inc-basis-grade inc-sum-grade">'+grades.map(([rate,title])=>`<option value="${rate}">${title}</option>`).join('')+'</select>':
    `<span class="slipInput"><input id="inc-slip-${k}" data-slip="${k}" aria-describedby="inc-basis-${k} inc-sum-${k}" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="${k==='district'?'1,3':'0'}"><b aria-hidden="true">${k==='district'?'×':'%'}</b></span>`
   return (k==='district'?'<div class="slipBase"><span>База для района и Севера</span><strong id="inc-slip-base"></strong></div><div id="inc-slip-place"></div>':'')+
    `<div class="slipRow slip-${k}"><label for="inc-slip-${k}"><span>${code}</span> ${title}</label>${control}
     <small id="inc-basis-${k}"></small><strong id="inc-sum-${k}"></strong></div>`
  }).join('')
  return `<div id="inc-layout" class="segments" role="group" aria-label="Ввод надбавок" hidden>
    <button type="button" id="inc-simple">По листку</button><button type="button" id="inc-full">Подробно</button></div>
   <div id="inc-slip" class="card" hidden>
    <h2>Начисления</h2>
    <small>Выберите классность и проверьте место службы. Под каждым полем указана сумма до НДФЛ.</small>
    <div id="inc-slip-salary"></div>
    ${rates}
    <div id="inc-slip-other"></div>
    <small id="inc-slip-error" role="status"></small>
    <small>Охрану границы указывайте один раз. Изменения не влияют на расчёт пенсии.</small>
   </div>`
 }
 function paymentForm(){
  return `<div id="inc-separate" class="card" hidden>
    <h2>Отдельные выплаты</h2>
    <small>Только за выбранный месяц. Указывайте облагаемые выплаты до НДФЛ без районной и северной надбавок. Премию из строки 2.11 повторять не нужно.</small>
    ${field('additional',credits.additional+', ₽')}
    <small id="inc-firstNet"></small>
    <div id="inc-payments"></div>
    <button type="button" class="secondary full" id="inc-addPayment">+ Добавить выплату</button>
    <small id="inc-payNote" role="status"></small>
   </div>`
 }
 function placeFields(prefix){
  const place=`<label class="incField">Место службы<input type="search" maxlength="150" id="inc-${prefix}place" placeholder="Город или посёлок" autocomplete="off"></label>
  <div class="incPlaces" id="inc-${prefix}results"></div>
  <small id="inc-${prefix}placeInfo"></small>`
  return `${prefix?place:`<div id="inc-full-place"><div id="inc-picker">${toggle('autoPlace','Место из истории службы')}${place}</div></div>`}
  ${field(prefix+'district','Районный коэффициент','Например, 1,3')}
  ${prefix?'':'<small id="inc-districtRate"></small>'}
  ${field(prefix+'north','Северная надбавка, %')}
  <small>Укажите подтверждённый процент по стажу в этой местности. Районный коэффициент и северная надбавка начисляются отдельно.</small>`
 }
 function payFields(prefix){
  const text=prefix?'Новый оклад':'Оклад'
  return choice(prefix+'postChoice','Разряд или должность')+field(prefix+'post',text+' по должности, ₽','Введите сумму')+
   choice(prefix+'rankChoice','Звание')+field(prefix+'rank',text+' по званию, ₽','Введите сумму')
 }
 const sources=`<details class="card incSources"><summary>Правила и источники</summary>
  <p>Оценка за полный месяц службы по контракту или со специальным званием. Для срочной службы действуют другие правила. За неполный месяц и при изменении условий в течение месяца сверьтесь с финансовой службой.</p>
  <p>Выслуга и процент премии считаются от суммы окладов. Классность, секретность и особые условия зависят от должностного оклада. Районное повышение и северная надбавка применяются к окладам и этим четырём надбавкам, без премии.</p>
  <p id="inc-fsbRules" hidden>Для ФСБ охрана границы входит в особые условия. Сложность и значимость службы относится к особым достижениям. Эту надбавку и отдельные выплаты учитываем при расчёте НДФЛ. В базу районной и северной надбавок их не включаем. Сверьте проценты и суммы с расчётным листком.</p>
  <p>Для налогового резидента РФ общая шкала составляет 13%, 15%, 18%, 20% и 22% с порогами 2,4 млн, 5 млн, 20 млн и 50 млн ₽. Отдельная шкала для районных и северных выплат составляет 13% до 5 млн ₽ и 15% с превышения. Повышенная ставка применяется только к превышению. Учтены доходы одного налогового агента.</p>
  <a href="https://legalacts.ru/doc/federalnyi-zakon-ot-07112011-n-306-fz-s/">Военнослужащие · ст. 2 закона № 306-ФЗ</a>
  <a href="https://legalacts.ru/doc/federalnyi-zakon-ot-19072011-n-247-fz-o/">Органы внутренних дел · ст. 2 закона № 247-ФЗ</a>
  <a href="https://legalacts.ru/doc/federalnyi-zakon-ot-30122012-n-283-fz-o/">Другие службы · ст. 2 закона № 283-ФЗ</a>
  <a href="https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-05122011-n-992/">Воинские должности · постановление № 992</a>
  <a href="https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-03112011-n-878/">Оклады МВД · постановление № 878</a>
  <a href="https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-16022013-n-128/">Оклады ФПС · постановление № 128</a>
  <a href="https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-08122011-n-1022/">Оклады ФСИН · постановление № 1022</a>
  <a href="https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-30122011-n-1237/">Коэффициенты · постановление № 1237</a>
  <a href="https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-05122011-n-993/">Премия военнослужащих · постановление № 993</a>
  <a href="https://www.consultant.ru/document/cons_doc_LAW_28165/9b06776ae7a39546ad4e3ba04bebef14baabf8d2/">Налоговые базы · ст. 210 НК РФ</a>
  <a href="https://www.consultant.ru/document/cons_doc_LAW_28165/3e4bbd6dd9fb5dd4e9394f447653506e1d6fa3a9/">Ставки · ст. 224 НК РФ</a>
  <a href="https://www.consultant.ru/document/cons_doc_LAW_28165/ecfd690acbabfd266e9d5c4ac0275726d4d0a7c1/">Удержание · ст. 226 НК РФ</a>
  </details>`
 const el=k=>$('inc-'+k)
 const show=(k,yes)=>{el(k).hidden=!yes}
 function render(historyMonth){
  const data=readData()
  const drafts=new Map()
  const now=thisMonth()
  const record=historyMonth&&recordAt(data,historyMonth)
  if(historyMonth){
   data.selected=record?selection(historyMonth,true):null
   store(key,data)
  }
  const v=historyMonth&&!record?inputFor(data,historyMonth):current(data)
  // В истории может быть другой листок за тот же месяц. Держим его отдельно от черновика.
  let archivedNow=v.month===now&&data.selected?.asOf===now&&data.selected.month===now&&!!recordAt(data,now)
  const hasDraft=data.draft?.month===now
  const root=$('earnings')
  root.innerHTML=tabs('earnings')+`<h1>Денежное довольствие</h1>
   <div class="incMonth">
    <button id="inc-prevMonth" class="secondary" aria-label="Предыдущий месяц">${icon('arrow',18)}</button>
    <select id="inc-month" data-inc="month" aria-label="Расчётный месяц"></select>
    <button id="inc-nextMonth" class="secondary" aria-label="Следующий месяц">${icon('arrow',18)}</button>
   </div>
   <div id="inc-hero" class="incHero" aria-live="polite"></div>
   <small class="incHelp" id="inc-monthHelp"></small>
   <button type="button" class="secondary full" id="inc-resumeDraft" hidden>Вернуться к черновику</button>
   ${group('base','Ведомство и оклады',
    toggle('linked','Брать оклады из профиля')+
    '<div id="inc-book">'+choice('agency','Ведомство')+choice('type','Вид службы')+payFields('')+'</div><small id="inc-bookNote"></small>'+
    toggle('autoService','Определить выслугу автоматически')+field('years','Подтверждённая выслуга для надбавки, лет','Или укажите процент ниже')+field('service','Надбавка за выслугу, %')+'<small id="inc-serviceInfo"></small>',!v.post||!v.rank)}
   ${slipForm()}
   ${group('extra','Надбавки и премия',
    choice('grade','Классная квалификация',grades.map(([rate,name])=>[rate,rate==='0'?name:name+' · '+rate+'%']))+
    field('secret','За секретность, %')+
    '<div id="inc-fsb" hidden><h3>Надбавки ФСБ</h3><small>Укажите только назначенные выплаты. Процент можно ввести вручную.</small>'+
    rateField('guard')+
    '<small>От оклада по должности. Входит в базу районной и северной надбавок.</small>'+
    rateField('complexity')+
    '<small>От оклада по должности, без районной и северной надбавок.</small></div>'+
    field('special','Особые условия службы, %')+
    '<small id="inc-specialHelp">Укажите только назначенные надбавки. Расчёт от оклада по должности.</small>'+
    choice('unit','Как указать премию',[['percent','Процент от суммы окладов'],['rub','Сумма в рублях']])+
    field('premium','Премия за месяц, %')+field('other','Другие начисления, ₽')+
    '<small>Облагаемые выплаты без районного повышения. Если порядок другой, укажите итоговые суммы и НДФЛ по листку.</small>')}
   ${group('region','Место службы и Север',placeFields(''),!v.district)}
   ${paymentForm()}
   ${group('taxes','НДФЛ и удержания',
    choice('taxMode','Как посчитать НДФЛ',[['estimate','Автоматически'],['actual','По базе с начала года'],['manual','Сумма из листка']])+
    '<small id="inc-taxHelp"></small><div id="inc-prev">'+field('pastBase','Основная налоговая база с января, ₽','Введите сумму')+field('pastLocal','База по отдельной шкале с января, ₽','Введите сумму')+'<small>До выбранного месяца, после вычетов. Если доходов не было, укажите 0.</small></div>'+
    '<div id="inc-autoTax">'+toggle('specialTax','Всё довольствие по отдельной шкале')+
    '<small>Только если вся сумма подпадает под п. 6.1 ст. 210 НК РФ. Для районных и северных выплат отдельная шкала применяется автоматически.</small>'+
    field('deduction','Вычет из основной базы за месяц, ₽')+'</div>'+
    field('tax','НДФЛ по листку, ₽','Введите сумму')+field('withheld','Другие удержания, ₽')+'<small>Например, алименты. Не включайте сюда НДФЛ.</small>')}
   <div id="inc-summary" class="card">
    <div id="inc-total" role="status"></div>
    <details id="inc-details"><summary>Расчётный листок</summary><div id="inc-lines"></div></details>
    ${field('paid','Получено за месяц, ₽','Для сверки, включая аванс')}
    <div id="inc-diff" role="status"></div>
    <button class="full" id="inc-save"></button>
    <div id="inc-saved" role="status" hidden></div>
    <button class="secondary full" id="inc-archive" onclick="go('history')" hidden>История и сравнение месяцев</button>
   </div>
   ${group('compare','Сравнить условия службы','<p>Измените одно или несколько условий. Пустое поле оставляет текущее значение. Сравнение не сохраняется.</p>'+
    payFields('alt')+placeFields('alt')+field('altPension','Коэффициент для пенсии после переезда','Как в профиле')+
    '<small>Пенсия зависит от места проживания. Перевод по службе сам по себе этот коэффициент не меняет.</small><div id="inc-vs" role="status"></div><button id="inc-reset" class="secondary full">Сбросить сравнение</button>')}
   ${sources.replaceAll('<a ','<a target="_blank" rel="noopener noreferrer" ')}
   <button id="inc-clear" class="secondary full">Сбросить черновик</button>`
  for(const opt of $('agency').options)el('agency').add(new Option(opt.textContent,opt.value))
  monthOptions(el('month'),v.month,data.records)
  el('resumeDraft').onclick=()=>{
   if(store(key,{...readData(),selected:null}))go('earnings')
  }
  el('prevMonth').onclick=()=>openMonth(el('month').options[el('month').selectedIndex+1]?.value)
  el('nextMonth').onclick=()=>openMonth(el('month').options[el('month').selectedIndex-1]?.value)
  function monthStatus(saved){
   const month=el('month')
   el('prevMonth').disabled=month.selectedIndex===month.options.length-1
   el('nextMonth').disabled=month.selectedIndex===0
   el('save').textContent='Сохранить за '+monthName(v.month).toLowerCase()
   el('monthHelp').textContent=(saved?'В истории есть расчёт за этот месяц. ':'')+
    (v.month===now?'Черновик текущего месяца сохраняется на устройстве.':'Сохраните изменения за этот месяц в историю.')+
    (v.month<'2025-10'?' Проверьте оклады по листку за выбранный месяц.':'')
   if(archivedNow&&v.month===now)el('monthHelp').textContent='Открыт сохранённый расчёт. Чтобы заменить его, нажмите «Сохранить».'
   show('resumeDraft',archivedNow&&v.month===now&&hasDraft)
   show('clear',v.month===now&&!archivedNow)
   show('archive',saved||readData().records.length>0)
  }
  function openMonth(month){
   if(!month||month===v.month)return
   drafts.set(v.month,structuredClone(v))
   const data=readData()
   const saved=recordAt(data,month)
   const next=drafts.get(month)||inputFor(data,month,v)
   for(const k of [...fsbFields,'payments'])delete v[k]
   Object.assign(v,next)
   if(month===now||saved){
    data.selected=selection(month,archivedNow)
    store(key,data)
   }
   sync(v)
   resetCompare()
   applyFields()
   monthStatus(saved)
   show('saved',false)
   if(!v.post||!v.rank)el('base').open=true
   update()
  }
  const alt={}
  let simple=true
  function layout(){
   const fsb=v.agency==='ФСБ'
   show('layout',fsb)
   show('slip',fsb&&simple)
   show('extra',!fsb||!simple)
   show('region',!fsb||!simple)
   const host=el(fsb&&simple?'slip-place':'full-place')
   if(el('picker').parentNode!==host)host.append(el('picker'))
   show('separate',fsb)
   el('simple').setAttribute('aria-pressed',String(simple))
   el('full').setAttribute('aria-pressed',String(!simple))
  }
  el('simple').onclick=()=>{simple=true;layout()}
  el('full').onclick=()=>{simple=false;layout()}
  function updateSlip(x,noBonus){
   // При заполнении разовой выплаты оклады и регулярные начисления остаются видны.
   let problem=''
   if(!x){
    try{x=regularPay(v)}catch(error){problem=error.message}
   }
   const salary=k=>{
    try{return format(x?.items[k]??readAmount(v[k],credits[k],10000000,true))}catch{return 'Укажите оклад'}
   }
   const val=c=>c==null?'':format(c)
   el('slip-salary').innerHTML=renderLines([
    ['2.1.1 · По должности',salary('post')],
    ['2.2 · По званию',salary('rank')],
    ['Сумма окладов',val(x?.salary)]
   ])
   el('slip-base').textContent=val(x?.base)
   el('slip-error').textContent=problem
   el('slip-other').innerHTML=x?.items.other?renderLines([['Другие начисления · из подробного расчёта',format(x.items.other)]]):''
   for(const [k,,,source] of slipRows){
    const input=el('slip-'+k)
    const fixed=k==='premium'&&v.unit==='rub'
    if(k==='premium')input.nextElementSibling.textContent=fixed?'₽':'%'
    if(input!==document.activeElement)input.value=v[k]??''
    const basis=source==='post'?x?.items.post:x?.[source]
    let note=fixed?'Сумма из режима «Подробно»':basis==null?'':'от '+format(basis)
    if(k==='grade')note=v.grade+'% '+note
    if(k==='district'){
     const rate=districtPercent(v.district)
     input.setAttribute('aria-invalid',String(rate==null))
     note=rate==null?'Введите коэффициент от 1 до 3, например 1,3.':rate+'% '+note
    }
    if(k==='service'&&noBonus)note='Уточните процент по листку'
    el('basis-'+k).textContent=note
    el('sum-'+k).textContent=val(x?.items[k])
   }
  }
  function changeSlip(field){
   const k=field.dataset.slip
   let value=field.value
   if(k==='district'){
    v.autoPlace=el('autoPlace').checked=false
    el('results').replaceChildren()
   }
   if(k==='service'){
    v.autoService=el('autoService').checked=false
    v.years=el('years').value=''
    if(!value.trim())value='0'
   }
   v[k]=el(k).value=value
   update(true)
  }
  function paymentRows(){
   const rows=v.payments||[]
   el('payments').replaceChildren()
   rows.forEach((p,i)=>{
    const row=document.createElement('div')
    row.className='incPayment'
    row.innerHTML=`<div><strong>Выплата ${i+1}</strong>
     <button type="button" class="secondary" aria-label="Удалить выплату ${i+1}">Удалить</button></div>
     <label class="incField">Название<input data-payment="name" maxlength="60" placeholder="Как в расчётном листке" autocomplete="off"></label>
     <label class="incField">Как указать выплату<select data-payment="unit">${Object.entries(payUnits).map(([k,label])=>`<option value="${k}">${label}</option>`).join('')}</select></label>
     <label class="incField"><span></span><input inputmode="decimal" data-payment="value" autocomplete="off" maxlength="16" placeholder="0"></label>
     <small></small>`
    const caption=row.querySelector('label span')
    caption.textContent=p.unit==='rub'?'Сумма, ₽':'Процент, %'
    for(const input of row.querySelectorAll('[data-payment]')){
     const key=input.dataset.payment
     input.value=p[key]
     input.addEventListener(key==='unit'?'change':'input',()=>{
      if(key==='unit'){
       if((input.value==='rub')!==(p.unit==='rub'))p.value=row.querySelector('[data-payment=value]').value=''
       caption.textContent=input.value==='rub'?'Сумма, ₽':'Процент, %'
      }
      p[key]=input.value
      update(true)
     })
    }
    row.querySelector('button').onclick=()=>{
     rows.splice(i,1)
     if(!rows.length)delete v.payments
     paymentRows()
     update(true)
     el('addPayment').focus()
    }
    el('payments').append(row)
   })
   el('addPayment').disabled=rows.length>=maxPayments
  }
  el('addPayment').onclick=()=>{
   if(v.agency!=='ФСБ'||v.payments?.length>=maxPayments)return
   v.payments??=[]
   v.payments.push({name:'',value:'',unit:'rub'})
   paymentRows()
   update(true)
   el('payments').lastElementChild.querySelector('input').focus()
  }
  function paymentTotals(x,error){
   const text=p=>!p?'':format(p.gross)+' до налога'+(x.split?' · НДФЛ '+format(p.tax)+' · на руки '+format(p.net):'')
   el('firstNet').textContent=text(x?.payments.find(p=>p.index==null))
   for(const [i,row] of [...el('payments').children].entries()){
    row.querySelector('small').textContent=text(x?.payments.find(p=>p.index===i))
   }
   el('payNote').textContent=error||(x?.split?'НДФЛ рассчитан в порядке добавления выплат. Прочие удержания вычтены из основной выплаты.':
    x?.payments.length?'При общей сумме налога или больших удержаниях показываем только итог за месяц.':'')
  }
  function options(){
   const types=payTypes[v.agency]||[]
   el('type').replaceChildren(new Option('Выберите вид службы',''),...types.map(([k,t])=>new Option(t,k)))
   el('type').closest('label').hidden=!types.length
   const book=directory(v.agency,v.type)
   el('bookNote').textContent=book.note
   for(const prefix of ['','alt']){
    for(const [k,rows] of [['rank',book.titles],['post',book.posts]]){
     const select=el(prefix+k+'Choice')
     // В старых копиях ФСБ индекс 0 означал 6-й разряд, а 1 - радиотехника (теперь 7-й).
     // Новые разряды не должны сдвинуть эти индексы и остальные должности.
     let legacy=0
     select.replaceChildren(new Option(prefix?'Без изменения':'Ручной ввод',''),...rows.map(([t,n])=>{
      const added=v.agency==='ФСБ'&&k==='post'&&['5 разряд','8 разряд'].includes(t)
      const label=t+(/^[0-9]+ разряд$/.test(t)?' - '+n.toLocaleString('ru-RU')+' ₽':typeof n==='number'?' - '+money(n):' · вручную')
      const option=new Option(label,added?String(n):String(legacy++))
      if(typeof n==='number')option.dataset.amount=String(n)
      return option
     }))
     select.closest('label').hidden=!rows.length
    }
   }
  }
  function applyFields(){
   options()
   paymentRows()
   for(const k of fsbFields)el(k).value=''
   for(const field of root.querySelectorAll('[data-inc]')){
    const k=field.dataset.inc
    if(!Object.hasOwn(v,k))continue
    if(field.type==='checkbox')field.checked=v[k]
    else field.value=v[k]
   }
   el('place').value=v.place
   el('results').replaceChildren()
  }
  function placeNote(prefix,label){
   if(!prefix&&label&&rateFor(label)&&districtPercent(v.district)!=null&&districtPercent(v.district)!==districtPercent(rateFor(label))){
    el('placeInfo').textContent='По месту службы '+rateFor(label)+'. В расчёте используем введённый коэффициент '+v.district+'.'
    return
   }
   if(label&&label.endsWith(' · Приморский край')&&!rateFor(label)){
    el(prefix+'placeInfo').textContent='Уточните, входит ли территория в приграничную зону. Для указанных в п. 7 постановления № 1237 территорий применяется 1,3. В остальных случаях проверьте коэффициент по документам.'
    return
   }
   el(prefix+'placeInfo').textContent=label?(rateFor(label)?'По месту службы '+rateFor(label)+'. Если в листке другое значение, введите его ниже.':
    'Для этого места уточните коэффициент по листку.'):(prefix?'Без переезда оставьте поле пустым.':'Выберите населённый пункт или введите коэффициент ниже. Без повышения укажите 1.')
  }
  function search(prefix){
   const input=el(prefix+'place'),results=el(prefix+'results')
   const term=input.value
   territorySearch(input,results,(label,button)=>{
    const value=rateFor(label)
    button.append(label)
    const note=document.createElement('small')
    note.textContent=value?'Коэффициент '+value:'Коэффициент по документам'
    button.append(note)
    button.onclick=()=>{
     if(input.value!==term)return
     if(prefix){alt.place=label;alt.district=value}
     else{v.place=label;v.district=value;v.autoPlace=false;el('autoPlace').checked=false}
     input.value=label
     el(prefix+'district').value=value
     results.replaceChildren()
     placeNote(prefix,label)
     update(!prefix)
    }
   })
  }
  function placeInput(prefix){
   const target=prefix?alt:v
   const input=el(prefix+'place')
   input.oninput=()=>{
    if(!prefix){v.autoPlace=false;el('autoPlace').checked=false}
    target.place=input.value
    target.district=''
    el(prefix+'district').value=''
    placeNote(prefix,target.place)
    update(!prefix)
    search(prefix)
   }
  }
  function resetCompare(){
   for(const k of Object.keys(alt))delete alt[k]
   for(const f of root.querySelectorAll('#inc-compare select,#inc-compare input'))f.value=''
   el('altresults').replaceChildren()
   placeNote('alt','')
  }
  function comparison(x){
   const target=el('vs')
   if(!x){target.textContent='Сначала заполните основной расчёт.';return}
   if(!Object.values(alt).some(val=>val.trim())){target.textContent='';return}
   try{
    if(alt.place&&!alt.district)throw Error('Для нового места службы укажите районный коэффициент.')
    const other={...v,paid:''}
    for(const k of ['rank','post','north','district'])if(alt[k]?.trim())other[k]=alt[k]
    const after=calculate(other,x.previous)
    const change=(title,a,b)=>`<div class="incShift"><b>${title}</b><strong>${delta(b-a)}</strong>
     <small>${format(a)} → ${format(b)}</small></div>`
    let html=change('На руки за месяц',x.net,after.net)
    html+=`<small>${x.manual?'НДФЛ из листка фиксирован. Для пересчёта выберите автоматический режим.':'База за предыдущие месяцы одинакова.'} Остальные ставки и удержания сохранены.</small>`
    const k=alt.Pension?.trim()?readAmount(alt.Pension,'Пенсионный коэффициент',3)/100:null
    if(k!==null&&k<1)throw Error('Укажите коэффициент для пенсии от 1 до 3.')
    if((alt.place||alt.district)&&!alt.north&&x.items.north)html+='<p>Северная надбавка сохранена. Если на новом месте её не будет, укажите 0%.</p>'
    let person
    try{if(v.agency===$('agency').value&&v.type===$('payType').value)person=indexProfile(false)}catch{}
    if(person&&$('socialBase').value.trim()){
     const pension=(row,region)=>indexCents(pensionParts(row.items.post/100,row.items.rank/100,person.b,person.pct,person.c,region).total)
     html+=change('Пенсия в месяц',pension(x,person.k),pension(after,k??person.k))
     html+=`<small>${escW(person.label)} · пенсия ${person.pct}% · за выслугу ${person.b}%. По параметрам пенсионного профиля на сегодня. Учтены только изменения окладов и коэффициента по месту проживания.</small>`
    }else html+='<p>Для сравнения пенсии заполните в профиле периоды службы и данные пенсионного расчёта для этого ведомства и вида службы.</p>'
    target.innerHTML=html
   }catch(error){target.textContent=error.message}
  }
  let result=null
  function update(persist=false){
   const src=sync(v)
   if(persist){
    show('saved',false)
    if(v.month===thisMonth()&&!archivedNow)store(key,{...readData(),draft:v})
   }
   show('book',!v.linked)
   const fsb=v.agency==='ФСБ'
   layout()
   show('fsb',fsb)
   show('fsbRules',fsb)
   for(const slider of el('fsb').querySelectorAll('input[type=range]')){
    const raw=v[slider.dataset.inc]||''
    const rate=Number(raw.replace(/\s/g,'').replace(',','.'))||0
    slider.value=String(Math.min(100,Math.max(0,rate)))
    slider.style.setProperty('--rate',slider.value+'%')
    slider.setAttribute('aria-valuetext',slider.value.replace('.',',')+'%')
   }
   el('special').previousSibling.textContent=fsb?'Другие особые условия (руководство и т. д.), %':'Особые условия службы, %'
   el('specialHelp').textContent=fsb?'От оклада по должности. Если охрану границы указали выше, вычтите её из общего процента.':'Укажите только назначенные надбавки. Расчёт от оклада по должности.'
   if(v.linked)el('bookNote').textContent='Из профиля. По должности '+(v.post?v.post+' ₽':'нет суммы')+', по званию '+(v.rank?v.rank+' ₽':'нет суммы')+'. Справочник на 01.10.2025. Для ввода сумм из листка отключите переключатель.'
   if(el('service').value!==v.service)el('service').value=v.service
   el('years').closest('label').hidden=v.autoService
   el('service').closest('label').hidden=v.autoService
   el('service').readOnly=!!v.years.trim()
   const fromProfile=src.agency===v.agency&&src.type===v.type
   const noBonus=v.autoService&&(!fromProfile||!src.service)
   el('serviceInfo').textContent=v.autoService?(noBonus?'Нет подтверждённой выслуги. Пока учтено 0%. Отключите автоматический расчёт, чтобы ввести процент.':src.note):v.years.trim()?'Ставка по числу полных лет. Очистите поле лет, чтобы указать свой процент.':'Введите установленную надбавку из расчётного листка.'
   el('premium').previousSibling.textContent='Премия за месяц, '+(v.unit==='rub'?'₽':'%')
   el('baseNote').textContent=agencyText(v)+(v.service?' · за выслугу '+v.service+'%':'')
   const percent=districtPercent(v.district)
   el('districtRate').textContent=percent==null?'Введите коэффициент от 1 до 3.':'Районное повышение '+percent+'%'
   el('autoPlace').closest('label').hidden=!src.place
   el('regionNote').textContent=(v.place?v.place.split(' · ')[0]+' · ':'')+(percent!=null?'×'+v.district+' (+'+percent+'%)':'Уточните коэффициент')+(v.north?' · '+v.north+'%':'')
   placeNote('',v.place)
   const manual=v.taxMode==='manual'
   show('prev',v.taxMode==='actual'&&!v.month.endsWith('-01'))
   show('autoTax',!manual)
   el('tax').closest('label').hidden=!manual
   el('deduction').closest('label').hidden=v.specialTax
   el('taxHelp').textContent=manual?'Укажите удержанный НДФЛ за месяц.':
    v.taxMode==='estimate'?'Для резидента РФ. Считаем, что ежемесячные доходы и вычеты с января не менялись. Для точности укажите фактическую базу.':
    'НДФЛ за месяц равен разнице налога с начала года до и после выплаты.'
   el('extraNote').textContent=fsb?'Классность, охрана границы и другие выплаты':'Классность, условия службы и другие выплаты'
   el('taxesNote').textContent=manual?'По расчётному листку':v.taxMode==='actual'?'По базе с января':'По оценке с января'
   for(const k of ['post','rank','district','north'])el('alt'+k).placeholder='Сейчас '+(v[k]||'0')
   result=null
   let paymentError=''
   try{
    if(!v.autoService&&v.years.trim()&&!v.service)throw Error('Укажите число полных лет для надбавки от 0 до 99.')
    if(payTypes[v.agency]&&!v.type)throw Error('Выберите вид службы в разделе «Ведомство и оклады».')
    if(!v.post||!v.rank)throw Error('Укажите оба оклада. Если оклада по званию нет, введите 0.')
    if(percent==null)throw Error('Укажите районный коэффициент от 1 до 3. Без повышения введите 1.')
    const x=calculate(v)
    const main=x.split?'Основная выплата на руки':'На руки за месяц'
    const amount=format(x.split?.main??x.net)
    el('hero').innerHTML=`<span>${icon('wallet',20)} ${main}</span><strong id="${x.split?'inc-mainNet':'inc-net'}">${amount}</strong>
     ${x.split?`<div><span>${x.payments.length>1?'Отдельные выплаты':'Доплата на руки'}<b>${format(x.split.extra)}</b></span><span>Всего за месяц<b id="inc-net">${format(x.net)}</b></span></div>`:''}
     <div><span>Начислено<b id="inc-gross">${format(x.gross)}</b></span><span>НДФЛ<b id="inc-taxValue">${format(x.tax)}</b></span></div>`
    el('baseNote').textContent=agencyText(v)+' · '+format(x.salary)+' · за выслугу '+pct(x.rates.service)
    const extra=x.gross-x.salary-x.items.service-x.items.north-x.items.district
    if(extra)el('extraNote').textContent=format(extra)
    el('taxesNote').textContent+=' · '+format(x.tax+x.withheld)
    el('total').innerHTML='<small>'+main+'</small><strong>'+amount+'</strong>'+
     (x.split?renderLines([...x.payments.map(p=>[p.index==null?'Доплата на руки':p.name+' на руки',format(p.net)]),['Всего за месяц',format(x.net)]]):'')+
     (x.payments.length&&!x.split?'<small>Выплаты включены в итог. По общей сумме налога и удержаний нельзя точно разделить выплаты.</small>':'')+
     (noBonus?'<small>Выслуга не подтверждена. Расчёт с надбавкой 0%.</small>':'')+
     (v.taxMode==='estimate'?'<small>НДФЛ оценён по ежемесячным начислениям с января.'+(x.payments.length?' Отдельные выплаты учтены только в выбранном месяце.':'')+'</small>':'')
    el('lines').innerHTML=renderLines(breakdown(v,x))
    el('paid').previousSibling.textContent=x.split?'Получено на карту, ₽':'Получено за месяц, ₽'
    el('paid').placeholder=x.split?'Основная выплата или итог':'Для сверки, включая аванс'
    el('diff').textContent=x.paid==null?'':x.paid===x.net?'Выплата за месяц совпадает с расчётом.':
     x.paid===x.split?.main?'Основная выплата совпадает. Отдельно к выплате '+format(x.split.extra)+'.':
     (x.paid<x.net?'Получено меньше на ':'Получено больше на ')+format(Math.abs(x.net-x.paid))+'. Сверьте аванс, выплаты и удержания с листком.'
    result=x
   }catch(error){
    if(error.field==='payments')paymentError=error.message
    el('hero').innerHTML='<span>'+icon('wallet',20)+' На руки за месяц</span><p>'+escW(error.message)+'</p>'
    el('total').textContent=error.message
    el('lines').textContent=el('diff').textContent=''
   }
   if(fsb){updateSlip(result,noBonus);paymentTotals(result,paymentError)}
   show('details',!!result)
   el('save').disabled=!result
   comparison(result)
  }
  function change(event){
   const field=event.target,id=field.dataset.inc
   if(field.dataset.slip)return changeSlip(field)
   if(!id)return
   const prefix=id.startsWith('alt')?'alt':''
   const k=id.slice(prefix.length),target=prefix?alt:v
   // Шаг ползунка 1%, при ручном вводе сохраняем сотые доли процента.
   let value=field.type==='checkbox'?field.checked:field.value
   if(field.type==='range')value=el(k).value=String(Math.round(field.valueAsNumber))
   if(k==='month')return openMonth(value)
   if(k==='agency'||k==='type'){
    Object.assign(v,{[k]:value,post:'',rank:'',postChoice:'',rankChoice:'',service:'0',autoService:true,years:''})
    if(k==='agency')v.type=''
    if(v.agency!=='ФСБ')for(const key of [...fsbFields,'payments'])delete v[key]
    resetCompare()
    applyFields()
   }else if(k==='postChoice'||k==='rankChoice'){
    const key=k.replace('Choice','')
    target[k]=value
    target[key]=el(prefix+key).value=field.selectedOptions[0]?.dataset.amount||''
   }else if(k==='linked'){
    v.linked=value
    sync(v)
    resetCompare()
    applyFields()
   }else if(k==='autoPlace'){
    v.autoPlace=value
    sync(v)
    el('place').value=v.place
    el('district').value=v.district
    el('results').replaceChildren()
   }else{
    target[k]=value
    if(k==='autoService')v.years=el('years').value=''
    if(k==='unit')v.premium=el('premium').value=''
    if(k==='specialTax'&&value)v.deduction=el('deduction').value=''
    if(k==='post'||k==='rank')target[k+'Choice']=el(prefix+k+'Choice').value=''
    if(k==='district'&&!prefix)v.autoPlace=el('autoPlace').checked=false
   }
   if(prefix)comparison(result)
   else update(true)
  }
  root.onchange=e=>{if(e.target.tagName==='SELECT'||e.target.type==='checkbox')change(e)}
  root.oninput=e=>{if(e.target.tagName==='INPUT'&&e.target.type!=='checkbox')change(e)}
  el('reset').onclick=()=>{resetCompare();comparison(result)}
  el('save').onclick=()=>{
   if(!result)return
   const data=readData()
   const warning=archivedNow&&v.month===now&&hasDraft?' Текущий черновик тоже будет заменён.':''
   if(recordAt(data,v.month)&&!confirm('Заменить расчёт довольствия за '+monthName(v.month).toLowerCase()+'?'+warning))return
   if(v.month===thisMonth())data.draft=v
   if(saveMonth(data,snapshot(v,result))){
    if(v.month===now)archivedNow=false
    el('saved').textContent=monthName(v.month)+' · расчёт сохранён в истории.'
    monthStatus(true)
    show('saved',true)
   }
  }
  el('clear').onclick=()=>{
   if(confirm('Сбросить черновик довольствия? Сохранённые месяцы останутся в истории.')&&store(key,{...readData(),draft:null}))go('earnings')
  }
  applyFields()
  monthStatus(recordAt(data,v.month))
  placeInput('')
  placeInput('alt')
  resetCompare()
  update()
 }
 function monthComparison(records,container){
  if(records.length<2){
   container.innerHTML='<small>Сохраните ещё один месяц для сравнения.</small>'
   return
  }
  container.innerHTML=`<button type="button" class="full secondary" aria-expanded="false" aria-controls="inc-monthCompare">Сравнить месяцы</button>
   <div id="inc-monthCompare" hidden>
    <div class="incPair">
     <label>Было<select id="inc-from"></select></label>
     <label>Стало<select id="inc-to"></select></label>
    </div>
    <div id="inc-monthDelta" role="status"></div>
   </div>`
  const toggle=container.querySelector('button')
  const from=el('from'),to=el('to')
  for(const entry of records){
   const month=entry.input.month
   for(const select of [from,to])select.add(new Option(monthName(month),month))
  }
  from.selectedIndex=1
  let lastFrom=from.value,lastTo=to.value
  // Сохранённые итоги имеют приоритет, в том числе в старых резервных копиях.
  function parts(entry){
   try{
    const x=calculate(entry.input)
    if(x.net!==entry.net||x.gross!==entry.gross)return null
    return {tax:x.tax,withheld:x.withheld,main:x.split?.main??(x.payments.length?null:x.net),
     extra:x.split?.extra??(x.payments.length?null:0)}
   }catch{return null}
  }
  function compare(event){
   if(from.value===to.value){
    if(event.target===from)to.value=lastFrom
    else from.value=lastTo
   }
   lastFrom=from.value
   lastTo=to.value
   const first=records[from.selectedIndex],second=records[to.selectedIndex]
   const a=parts(first),b=parts(second)
   const item=(title,left,right)=>`<div class="incChange"><span>${title}</span>
    <strong>${delta(right-left)}</strong><small>${format(left)} → ${format(right)}</small></div>`
   let html=item('На руки',first.net,second.net)
   if(a&&b&&a.main!=null&&b.main!=null&&(a.extra||b.extra)){
    html+=item('Без разовых доплат',a.main,b.main)+item('Разовые доплаты на руки',a.extra,b.extra)
   }
   html+=item('Начислено',first.gross,second.gross)
   if(a&&b){
    html+=item('НДФЛ',a.tax,b.tax)
    if(a.withheld||b.withheld)html+=item('Другие удержания',a.withheld,b.withheld)
    if(a.main==null||b.main==null)html+='<small>В одном из месяцев известна только общая сумма на руки.</small>'
   }else html+=item('Все удержания',first.gross-first.net,second.gross-second.net)
   el('monthDelta').innerHTML=html
  }
  from.onchange=to.onchange=compare
  toggle.onclick=()=>{
   const panel=el('monthCompare')
   panel.hidden=!panel.hidden
   toggle.setAttribute('aria-expanded',String(!panel.hidden))
   if(!panel.hidden)compare()
  }
 }
 function changeRecordMonth(entry,box){
  const source=entry.input.month
  box.innerHTML=`<label class="incField">Правильный месяц<select aria-label="Правильный месяц"></select></label>
   <div hidden>
    <label class="incField">Основная база до выбранного месяца, ₽<input inputmode="decimal" maxlength="16"></label>
    <label class="incField">База по отдельной шкале, ₽<input inputmode="decimal" maxlength="16"></label>
   </div>
   <small role="status"></small><button type="button" class="full">Перенести расчёт</button>`
  const select=box.querySelector('select'),note=box.querySelector('small'),move=box.querySelector('button')
  const bases=box.querySelector('div')
  const [pastBase,pastLocal]=bases.querySelectorAll('input')
  monthOptions(select,source)
  function preview(){
   move.disabled=true
   bases.hidden=entry.input.taxMode!=='actual'||select.value===source||select.value.endsWith('-01')
   if(select.value===source){
    note.textContent='Выберите месяц, к которому относится этот листок.'
    return
   }
   const input={...entry.input,month:select.value}
   if(input.taxMode==='actual'){
    input.pastBase=bases.hidden?'':pastBase.value
    input.pastLocal=bases.hidden?'':pastLocal.value
   }
   try{
    const x=calculate(input)
    note.textContent='На руки '+format(x.net)+'. Все выплаты будут перенесены.'+
     (input.taxMode==='actual'?' Сверьте налоговую базу с начала года.':'')
    move.disabled=false
    return {...snapshot(input,x),useServicePlace:entry.useServicePlace}
   }catch(error){note.textContent=error.message}
  }
  select.onchange=()=>{
   pastBase.value=pastLocal.value=''
   preview()
  }
  bases.oninput=preview
  preview()
  move.onclick=()=>{
   const saved=preview()
   if(!saved)return
   const month=saved.input.month,data=readData()
   const original=recordAt(data,source)
   if(JSON.stringify(original)!==JSON.stringify(entry)){
    history('Запись изменилась. Выберите месяц ещё раз.')
    return
   }
   const replace=!!recordAt(data,month)
   const changeDraft=month===thisMonth()&&data.draft?.month===month
   const warning=(replace?' Уже сохранённый расчёт за этот месяц будет заменён.':'')+
    (changeDraft?' Черновик текущего месяца тоже будет заменён.':'')
   if(!confirm('Перенести расчёт за '+monthName(source).toLowerCase()+' на '+monthName(month).toLowerCase()+'?'+warning))return
   if(month===thisMonth())data.draft=saved.input
   else if(data.draft?.month===source&&JSON.stringify(frozen(data.draft))===JSON.stringify(entry.input)){
    data.draft=monthly(data.draft,source)
   }
   if(saveMonth(data,saved,source))history('Расчёт перенесён на '+monthName(month).toLowerCase()+'.')
  }
 }
 function history(message=''){
  const target=$('incomeHistory')
  const data=readData()
  const records=data.records.sort((a,b)=>b.input.month.localeCompare(a.input.month))
  target.hidden=!records.length
  $('clearPensions').textContent=records.length?'Очистить расчёты кроме довольствия':'Очистить историю'
  target.innerHTML=records.length?'<h2>Денежное довольствие</h2>':''
  if(!records.length)return
  target.insertAdjacentHTML('beforeend',`<div class="card incArchive">
   <div class="incOpen"><select id="inc-historyMonth" aria-label="Месяц довольствия"></select>
    <button class="secondary" type="button" id="inc-openMonth">Открыть</button></div>
   <small id="inc-historyStatus" role="status"></small><div id="inc-comparison"></div>
  </div>`)
  el('historyStatus').textContent=message
  monthOptions(el('historyMonth'),current(data).month,records)
  el('openMonth').onclick=()=>go('earnings',false,el('historyMonth').value)
  monthComparison(records,el('comparison'))
  for(const entry of records){
   const {input,lines,net}=entry
   const row=document.createElement('details')
   row.className='card incGroup'
   row.innerHTML=`<summary>${monthName(input.month)}<small>${escW(agencyText(input))} · ${format(net)} на руки за месяц</small></summary>
   <button type="button" class="full secondary">Открыть расчёт</button>
   <button type="button" class="full secondary" aria-expanded="false">Изменить месяц</button>
   <div class="incMove" hidden></div>
   ${renderLines(lines)}
   <button type="button" class="full secondary">Удалить месяц</button>`
   const [open,move,remove]=row.querySelectorAll('button')
   open.onclick=()=>go('earnings',false,input.month)
   move.onclick=()=>{
    const box=row.querySelector('.incMove')
    box.hidden=!box.hidden
    move.setAttribute('aria-expanded',String(!box.hidden))
    if(!box.hidden)changeRecordMonth(entry,box)
   }
   remove.onclick=()=>{
    if(!confirm('Удалить расчёт за '+monthName(input.month).toLowerCase()+'?'))return
    const data=readData()
    if(data.selected?.month===input.month)delete data.selected
    if(store(key,{...data,records:data.records.filter(r=>r.input.month!==input.month)}))history()
   }
   target.append(row)
  }
  if(records.length)target.insertAdjacentHTML('beforeend','<h2>Пенсии, выслуга и увольнения</h2>')
 }
 return {calculate,valid,render,home,tabs,history,directory}
})()
