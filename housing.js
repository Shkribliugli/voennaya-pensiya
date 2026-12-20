// Жилищные расчёты. Суммы в копейках, площади в сотых долях м², коэффициенты в тысячных.
const housing=(()=>{
 const schemes={
  subsidy:'Жилищная субсидия',
  nis:'Военная ипотека',
  police:'МВД и Росгвардия · ЕСВ',
  staff:'ФСИН, ФПС и ФССП · ЕСВ'
 }
 const links={
  rules:['Субсидия · постановление № 76, п. 1-9','https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-03022014-n-76/'],
  rights:['Право на жильё · ст. 15 закона № 76-ФЗ','https://www.consultant.ru/document/cons_doc_LAW_18853/7b4adf7cb7b5d1564482fa82c29070ce79bd3ad1/'],
  area:['Дополнительная площадь · ст. 15.1','https://www.consultant.ru/document/cons_doc_LAW_18853/d146085ad6d4b3adbfe31f8d3ca9e8a2c1f0b2d4/'],
  family:['Члены семьи · п. 3.1 ст. 24','https://www.consultant.ru/document/cons_doc_LAW_18853/a3759c5dc881ba96f66f162de15626b46837ef2a/'],
  national:['Норматив по России · приказ Минстроя № 388/пр','https://legalacts.ru/doc/prikaz-minstroja-rossii-ot-19062026-n-388pr-o-normative/'],
  police:['Выплата сотрудникам · ст. 4 и 7 закона № 247-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-19072011-n-247-fz-o/'],
  guard:['Росгвардия · ст. 44 закона № 227-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-03072016-n-227-fz-o/'],
  law1223:['Расчёт · постановление № 1223, п. 27-30','https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-30122011-n-1223/'],
  staff:['Выплата сотрудникам · ст. 4 и 7 закона № 283-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-30122012-n-283-fz-o/'],
  law369:['Расчёт · постановление № 369, п. 17-22 и приложение','https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-24042013-n-369/'],
  regional:['Регионы · приказ Минстроя № 602/пр','https://legalacts.ru/doc/prikaz-minstroja-rossii-ot-11092026-n-602pr-o-srednei/'],
  kp:['Коэффициент по месту службы · постановление № 63','https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-27012009-n-63/'],
  nis:['Накопления и жилищный заём · ст. 5, 10, 14 и 15 закона № 117-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-20082004-n-117-fz-o/'],
  loan:['Правила предоставления займа · постановление № 370','https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-15052008-n-370/'],
  payment:['Взнос на 2026 год · Росвоенипотека','https://rosvoenipoteka.ru/razdeli_podvala/press/news/razmer_nakopitelnogo_vznosa_na_odnogo_uchastnika_nakopitelno-ipotechnoy_sistemi_jilishnogo_obespecheniya_voennoslujashih_v_2026_godu']
 }
 const sources={
  subsidy:['rules','national','rights','area','family'],
  police:['police','law1223','guard','regional','kp'],
  staff:['staff','law369','regional','kp'],
  nis:['nis','loan','payment']
 }
 const el=k=>$('hs-'+k)
 const val=k=>el(k).value.trim()
 const checked=k=>el(k).checked
 const show=(k,yes)=>{el(k).hidden=!yes}
 const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3})
 const cost=n=>money(n/100)
 const sqm=n=>fmt(n/100)+' м²'
 const yearsText=n=>n+' '+plural(n,'год','года','лет')
 const unit=n=>fmt(n/1000)
 const familyArea=n=>(n===1?33:n===2?42:18*n)*100
 const areaTotal=(n,extra,minus)=>Math.max(0,familyArea(n)+(extra?1500:0)-minus)
 const regions=Object.keys(housingQ42026).sort((a,b)=>a.localeCompare(b,'ru'))
 function amount(field,label,max,precision=2,optional=false){
  const t=val(field).replace(/[ \u00a0\u202f]/g,'').replace(',','.')
  if(!t){
   if(optional)return 0
   throw Error('Заполните поле «'+label+'».')
  }
  const parts=t.split('.')
  if(!/^\d+(\.\d+)?$/.test(t)||(parts[1]||'').length>precision||Number(t)>max)
   throw Error('Проверьте поле «'+label+'». '+(precision?'Укажите число до '+fmt(max)+', знаков после запятой до '+precision+'.':'Укажите целое число от 0 до '+max+'.'))
  return Number(parts[0])*10**precision+Number((parts[1]||'').padEnd(precision,'0'))
 }
 function serviceFactor(mode,y,special=''){
  if(mode==='subsidy'&&special==='family')return 2750
  if(y<10)return null
  if(mode==='subsidy'){
   if(special==='retired'&&y<20)return 2375
   if(y<16)return 1850
   if(y<20)return 2250
   return Math.min(2750,2375+(y-20)*75)
  }
  // По № 369 первое увеличение после 1,25 приходится на 20 лет, по № 1223 на 21 год.
  const start=mode==='police'?21:20
  return Math.min(1500,1000+50*(Math.min(5,y-10)+Math.max(0,y-start+1)))
 }
 function grant(area,price,service,place=1000){
  // Один раз округляем итог, включая случаи с дробной площадью и двумя коэффициентами.
  const raw=BigInt(area)*BigInt(price)*BigInt(service)*BigInt(place)
  const result=Number((raw+50000000n)/100000000n)
  if(!Number.isSafeInteger(result))throw Error('Сумма слишком велика. Проверьте стоимость и коэффициенты.')
  return result
 }
 function monthly(principal,rate,years){
  const months=years*12,i=rate/120000
  return Math.round(i?principal*i/(-Math.expm1(-months*Math.log1p(i))):principal/months)
 }
 function scheme(agency,type){
  if(agency==='МВД'||agency==='Росгвардия'&&type==='police')return 'police'
  if(['ФССП','ФСИН'].includes(agency)||agency==='МЧС (ГПС)'&&type==='fire')return 'staff'
  if(supportsAllowance(agency)||['МЧС (ГПС)','Росгвардия'].includes(agency)&&type==='mil')return 'subsidy'
  return null
 }
 function kind(row){
  const agency=agencyName(row.agency)
  if(row.kind==='Срочная служба')return 'subsidy'
  if(row.kind==='Служба по контракту')return scheme(agency,'mil')==='subsidy'?'subsidy':null
  if(row.kind==='Служба в ведомстве'){
   const k=scheme(agency,agency==='Росгвардия'?'police':'fire')
   if(k==='staff'||k==='police')return k
  }
  return null
 }
 function profile(ps,now){
  const rows=ps.filter(p=>p.start||p.end||p.ongoing)
  const last=rows.find(p=>p.ongoing)||rows.slice().sort((a,b)=>a.end.localeCompare(b.end)).at(-1)
  const mode=last&&kind(last)||scheme($('agency').value,$('payType').value)||'subsidy'
  const result={mode}
  if(!last||kind(last)!==mode)return result
  const place=(last.servicePlace||'').split(' · ').at(-1).trim()
  const names=new Map([['Кемеровская область','Кемеровская область - Кузбасс'],
   ['Республика Северная Осетия','Республика Северная Осетия - Алания'],['Чувашская Республика','Чувашская Республика - Чувашия']])
  const region=names.get(place)||place
  if(mode!=='subsidy'&&Object.hasOwn(housingQ42026,region))result.region=region
  if(!rows.every(p=>kind(p)===mode&&(mode==='subsidy'||p.agency===last.agency)))return result
  const plain=rows.map(p=>({...p,trips:[],factor:'1'}))
  try{
   const current=dashboardStats(plain,now,0)
   result.days=current.cal
   if(last.ongoing)result.when=y=>dashboardStats(plain,now,y*360).target
  }catch{ /* Неполные и пересекающиеся периоды требуют ручной проверки. */ }
  return result
 }
 function rateFor(mode,day,region=''){
  if(!day.startsWith('2026-')||day>'2026-12-31')return null
  if(mode==='subsidy')return day>='2026-07-01'?123700:null
  if((mode==='police'||mode==='staff')&&day>='2026-10-01'&&Object.hasOwn(housingQ42026,region))return housingQ42026[region]
  return null
 }
 const number=(id,label,hint='0',type='decimal')=>`<label class="hsField">${label}<input autocomplete="off" id="hs-${id}" placeholder="${hint}" inputmode="${type}" maxlength="16"></label>`
 const toggle=(id,label)=>`<label class="checkrow">${label}<input id="hs-${id}" type="checkbox" role="switch"></label>`
 const options=rows=>rows.map(([value,name])=>`<option value="${value}">${name}</option>`).join('')
 const group=(id,title,content)=>`<details class="card incGroup" id="hs-${id}"><summary>${title}<small id="hs-${id}Note"></small></summary>${content}</details>`
 const view=`<svg class="hsCity" viewBox="0 0 220 140" aria-hidden="true">
  <circle cx="166" cy="33" r="22" fill="#ffdeb4"/>
  <path fill="#8de5fa" opacity=".4" d="M2 140V99h24V65h22v18h13V38h6V22h8V15h2v7h10v16h8v36h22V52h29v45h40V73h22v67Z"/>
  <path fill="#71c7ed" d="M18 140v-25l33-24 34 24v25m33 0V50h10v-9h27v9h9v90"/>
  <path fill="#1e609c" d="M45 140v-37l32-26 34 26v37m25 0V88l36-31 38 31v52"/>
  <path fill="none" stroke="#dcfaff" stroke-width="4" stroke-linejoin="round" d="M37 106 77 74l42 32m10-15 43-37 44 37"/>
  <path fill="#ffe1a3" d="M67 106h11v14H67zm96-15h8v13h-8zm12 0h8v13h-8zm-44-31h7v10h-7zm12 0h7v10h-7z"/>
  <path d="M4 140Q90 108 220 123V140Z" fill="#124b89"/>
 </svg>`
 function subsidyFields(mode,auto,region){
  const mil=mode==='subsidy',police=mode==='police'
  const manual=!auto
  return `<div class="card hsCard" id="hs-familyCard">
   <div class="hsStep"><label for="hs-family">Человек в семье</label>
   <div><button id="hs-less" class="secondary" aria-label="Уменьшить семью на одного человека">−</button>
    <input id="hs-family" value="1" autocomplete="off" inputmode="numeric" maxlength="2">
    <button id="hs-more" class="secondary" aria-label="Добавить члена семьи">+</button></div></div>
   <small id="hs-composition">Включая вас. Укажите состав семьи, который учитывает жилищная комиссия.</small>
   <div id="hs-service">
    <div id="hs-serviceLine"></div>
    ${manual?'':toggle('override','Указать стаж вручную')}
    <div id="hs-manual">${number('years','Полных календарных лет службы','По документам','numeric')}
     <small>${manual?'Проверьте стаж для этой выплаты по документам. Автоподстановка доступна для подходящих периодов службы.':'Ручное значение действует только для этой оценки.'}</small></div>
    <small>Льготные множители и командировки не увеличивают календарный стаж.</small>
   </div>
   ${mil?`<label class="hsField">Основание<select id="hs-special">
     <option value="">Общий порядок</option><option value="retired">После увольнения по п. 13 ст. 15</option>
     <option value="family">Семья по п. 3.1 ст. 24</option></select></label><small id="hs-case"></small>`:''}
  </div>
  ${group('area','Площадь жилья',`
   <p>Для одного человека норма составляет 33 м², для двоих 42 м² на семью. Если вас трое или больше, учитываются 18 м² на каждого.</p>
   ${toggle('extra','Подтверждено право на дополнительные 15 м²')}
   <small>Учитывается один раз. ${mil?'Сверьте основание с п. 2 ст. 15.1 закона № 76-ФЗ.':'Для выплаты действует ч. 4 ст. 7 закона № '+(police?'247':'283')+'-ФЗ.'}</small>
   ${number('own','В собственности семьи, м²')}
   <small>Включите доли в пересчёте на площадь. Указывайте только метры, которые комиссия вычитает из нормы.</small>
   ${number('rent','По соцнайму, м²')}
   ${mil?'<small>Исключите метры, по которым принято письменное обязательство расторгнуть договор, освободить и передать помещение.</small>':''}
   ${mil||police?number('sold','Отчуждено или утрачено, м²')+'<small>Только уменьшение площади из-за сделок или действий '+(mil?'за последние пять лет.':'после постановки на учёт.')+' Не вычитайте одну площадь дважды.</small>':''}
   ${mil?'':'<small>Проверьте исключения для вычета жилья по '+(police?'п. 29 Правил № 1223.':'п. 20 Правил № 369.')+'</small>'}
  `)}
  <div class="card hsCard" id="hs-rates">
   <h2>${mil?'Норматив по России':'Стоимость по месту службы'}</h2>
   ${mil?'':`<label class="hsField">Регион и территория<select id="hs-region">${options([['','Выберите регион'],...regions.map(r=>[r,r]),['other','Ввести по документам']])}</select></label>
    <small id="hs-regionHint">${region?'Регион из периода службы. ':''}${police?'Проверьте последнее место службы и исключения по п. 27 Правил № 1223.':'Укажите место расположения подразделения по п. 22 Правил № 369.'} Для части регионов уточните Арктическую зону.</small>`}
   <div id="hs-index"></div>
   <div id="hs-changePrice">${toggle('overridePrice','Указать стоимость метра вручную')}</div>
   <div id="hs-priceField">${number('price','Стоимость 1 м², ₽','По документам')}</div>
   ${mil?'<small>Для субсидии действует единый федеральный норматив независимо от региона покупки.</small>':
     number('kp','Коэффициент Минтруда по месту службы','По документам')+
     '<small>Уточните коэффициент стоимости жилья в жилищной комиссии. Районный коэффициент к пенсии сюда не подходит.</small>'}
  </div>`
 }
 function nisFields(){
  return `<div class="card hsCard">
   <h2>Накопительно-ипотечная система</h2>
   ${number('balance','Доступно по свидетельству, ₽','Введите сумму')}
   <small>Возьмите сумму для покупки из свидетельства или выписки Росвоенипотеки. Исключите уже потраченные деньги и кредит банка.</small>
   <label class="hsField" for="hs-start">Включение в реестр НИС, если известно</label>
   <div class="hsDate"><input type="date" id="hs-start" min="2005-01-01" max="${today()}"></div>
   <div id="hs-milestone"></div>
   <small>По общему правилу договор целевого жилищного займа можно заключить через три года участия. Есть исключения по ч. 1.2 ст. 14 закона № 117-ФЗ. Право на использование накоплений при увольнении проверяется отдельно по ст. 10.</small>
  </div>`
 }
 function render(){
  const stamp=today(),now=date(stamp),src=profile(periods(),now)
  const root=$('housing')
  root.innerHTML=income.tabs('housing')+`<h1>Жильё</h1>
   <select id="hs-mode" aria-label="Вид жилищного обеспечения">${options(Object.entries(schemes))}</select>
   <div id="hs-form"></div>`
  el('mode').value=src.mode
  // При переключении программы сохраняем введённые данные только в текущем разделе.
  const panels=new Map()
  function select(){
   const mode=val('mode'),nis=mode==='nis',mil=mode==='subsidy'
   const same=src.mode===mode,auto=same&&src.days!=null
   const region=same?src.region:''
   const title=nis?'На покупку без кредита':mil?'Оценка субсидии':'Единовременная выплата'
   const about=nis?'Взнос на 2026 год составляет 411 184,90 ₽. Фактический остаток зависит от срока участия, дохода от инвестирования и расходов. Годовой взнос не прибавляется к остатку.':
    mil?'Для военнослужащих и уволенных граждан, признанных нуждающимися в жилье. Для участников НИС выберите «Военная ипотека».':
     (mode==='police'?'Для сотрудников МВД и Росгвардии со званиями полиции. Военнослужащие Росгвардии выбирают субсидию или военную ипотеку.':'Для сотрудников ФСИН, федеральной противопожарной службы и ФССП со специальными званиями.')+' Проверьте право на единовременную социальную выплату и постановку на учёт.'
   const host=el('form')
   if(panels.has(mode)){
    host.replaceChildren(panels.get(mode))
    return
   }
   const form=document.createElement('div')
   panels.set(mode,form)
   host.replaceChildren(form)
   form.innerHTML=`
    <div class="hsHero">${view}<span>${icon('home',19)}${title}</span>
     <div id="hs-result" role="status"></div>
    </div>
    <small class="hsHelp">${about}</small>
    ${nis?nisFields():subsidyFields(mode,auto,region)}
    <div class="card hsCard" id="hs-breakdown" hidden></div>
    <div class="card hsCard" id="hs-growth" hidden></div>
    ${group('buy','Бюджет покупки',`
      ${number('target','Стоимость жилья, ₽','Цена квартиры или дома')}
      ${number('ownFunds','Свои средства, ₽')}
      <div id="hs-budget"></div>
      <div id="hs-loan" hidden>
       ${toggle('estimate','Рассчитать платёж по кредиту')}
       <div id="hs-payments" hidden>
        ${number('rate','Ставка банка, % годовых','Из предложения банка')}
        ${number('term','Срок в полных годах','От 1 до 50','numeric')}
        <div id="hs-monthly"></div>
        <small>Равные ежемесячные платежи при фиксированной ставке без страховок и комиссий. Банк отдельно определяет доступный кредит.${nis?' Это платёж по кредиту целиком. Сколько из него покроет НИС, уточните по графику.':''}</small>
       </div>
      </div>`)}
    <div id="hs-error" role="status"></div>
    <button id="hs-save" class="full" disabled>Сохранить в историю</button>
    <div id="hs-saved" role="status" hidden>Расчёт сохранён. <button id="hs-history" class="secondary">Открыть историю</button></div>
    <details class="card incGroup"><summary>Условия и источники</summary>
     <p>${nis?'Перед покупкой сверьте свидетельство, условия займа и расчёт банка. При увольнении без права на использование накоплений может потребоваться возврат средств.':'Уточните в жилищном органе состав семьи, стаж, вычеты и исключения, имеющие значение для решения. По умолчанию выбран один человек без дополнительных метров и вычетов. Срок получения выплаты не прогнозируется.'}</p>
     ${sources[mode].map(k=>`<a href="${links[k][1]}" target="_blank" rel="noopener noreferrer">${links[k][0]}</a>`).join('')}
    </details>
    <small class="hsHelp">Ориентировочная оценка. Право на обеспечение подтверждает ведомство. Расчёт не меняет профиль.</small>`
   if(nis)el('buy').open=true
   if(el('region')&&region)el('region').value=region
   let entry
   function configure(){
    const special=mil?val('special'):''
    const family=special==='family'
    el('composition').textContent=family?'Укажите состав семьи по решению жилищного органа.':'Включая вас. Укажите состав семьи, который учитывает жилищная комиссия.'
    const manual=!auto||checked('override')
    const areaName=mil?'':val('region')
    const price=rateFor(mode,stamp,areaName)
    const custom=!price||checked('overridePrice')
    show('service',!family)
    show('manual',manual)
    if(mil)el('case').textContent=family?
     'Только при подтверждённом праве семьи погибшего или умершего по п. 3.1 ст. 24 закона № 76-ФЗ. Коэффициент 2,75. Состав семьи уточните по п. 1.1 ст. 15.1.':
     special==='retired'?'При увольнении по предельному возрасту, состоянию здоровья или организационно-штатным мероприятиям и выполнении условий п. 13 ст. 15 при стаже от 10 до 20 лет применяется 2,375.':
     'Стаж влияет на сумму. Сам по себе он не даёт права на субсидию.'
    el('serviceLine').innerHTML=manual?'':line('Календарная служба',displayDays(src.days))
    el('index').innerHTML=price?line(mil?'II полугодие 2026':'IV квартал 2026',fmt(price)+' ₽/м²'):
     '<small>'+(!mil&&!areaName?'Выберите место службы для расчёта.':'На выбранные условия нет подтверждённого норматива. Укажите актуальную сумму по документам.')+'</small>'
    show('changePrice',!!price)
    show('priceField',custom&&(mil||!!areaName))
    const count=Number(val('family'))
    el('less').disabled=count<=1
    el('more').disabled=count>=99
    return {special,family,manual,areaName,price,custom}
   }
   function growth(y,special,total,area,price,place){
    if(special||!src.when)return
    const next=Array.from({length:16},(_,i)=>10+i).find(n=>n>y&&serviceFactor(mode,n)!==serviceFactor(mode,y))
    if(!next)return
    const day=src.when(next)
    if(!day)return
    const k=serviceFactor(mode,next)
    const then=grant(area,price,k,place)
    el('growth').innerHTML='<h2>Следующее повышение</h2>'+
     line(yearsText(next)+' службы',profileDate(day))+line('Коэффициент',unit(k))+
     line('При той же цене метра',cost(then))+line('Разница','+'+cost(then-total))+
     '<small>Если служба продолжится без перерыва, а состав семьи, вычеты и стоимость метра останутся прежними. Дата показывает рост стажа, а срок выплаты определяет ведомство.</small>'
    show('growth',true)
   }
   function calculate(details){
    const {special,family,manual,areaName,price,custom}=configure()
    const n=amount('family','Человек в семье',99,0)
    if(!n)throw Error('Включите в расчёт хотя бы одного человека.')
    const bonus=checked('extra')
    const own=amount('own','В собственности семьи',99999,2,true)
    const rent=amount('rent','По соцнайму',99999,2,true)
    const sold=el('sold')?amount('sold','Отчуждено или утрачено',99999,2,true):0
    const minus=own+rent+sold
    const area=areaTotal(n,bonus,minus)
    el('areaNote').textContent=sqm(area)+' в расчёте · '+(bonus?'+15 м²':'без доп. метров')+(minus?' · вычет '+sqm(minus):'')
    if(!area)throw Error('После вычетов осталось 0 м². Проверьте данные о жилье и право на выплату.')
    if(!family&&manual&&!val('years'))throw Error('Укажите полные календарные годы службы, чтобы увидеть сумму.')
    const y=family?null:manual?amount('years','Полных лет службы',99,0):Math.floor(src.days/360)
    const service=serviceFactor(mode,y,special)
    if(!service){
     const day=!manual&&src.when?.(10)
     throw Error('Для обычного расчёта нужно 10 календарных лет.'+(day?' При продолжении службы ожидаются '+profileDate(day)+'.':''))
    }
    if(!mil&&!areaName)throw Error('Выберите регион службы или ввод по документам.')
    if(custom&&!val('price'))throw Error('Укажите действующий норматив стоимости 1 м² по документам.')
    const priceCents=custom?amount('price','Стоимость 1 м²',10000000):price*100
    if(!priceCents)throw Error('Стоимость метра должна быть больше нуля.')
    if(!mil&&!val('kp'))throw Error('Введите коэффициент стоимости жилья по месту службы из расчёта комиссии.')
    const place=mil?1000:amount('kp','Коэффициент Минтруда',99,3)
    if(!place)throw Error('Коэффициент Минтруда должен быть больше нуля.')
    const total=grant(area,priceCents,service,place)
    const expression=[sqm(area),cost(priceCents),unit(service),...mil?[]:[unit(place)]].join(' × ')
    details['Человек в семье']=String(n)
    details['Норма']=sqm(familyArea(n))
    if(bonus)details['Дополнительная площадь']='15 м²'
    if(own)details['Собственность']=sqm(own)
    if(rent)details['Социальный наём']=sqm(rent)
    if(sold)details['Отчуждение и уменьшение']=sqm(sold)
    details['В расчёте']=sqm(area)
    if(mil)details['Основание']=el('special').selectedOptions[0].text
    if(!family)details['Календарный стаж']=manual?yearsText(y)+' вручную':displayDays(src.days)
    details['Коэффициент службы']=unit(service)
    if(!mil)details['Регион']=areaName==='other'?'По документам':areaName
    details['Стоимость 1 м²']=cost(priceCents)+(custom?' вручную':mil?' · II полугодие 2026':' · IV квартал 2026')
    if(!mil)details['Коэффициент Минтруда']=unit(place)
    details['Расчёт']=expression
    details['Оценка выплаты']=cost(total)
    el('breakdown').innerHTML='<h2>Из чего сложилась сумма</h2>'+line('Норма для семьи',sqm(familyArea(n)))+
     (bonus?line('Дополнительная площадь','+15 м²'):'')+(minus?line('Вычеты','−'+sqm(minus)):'')+
     line('Учтено',sqm(area))+line('Коэффициент службы',unit(service))+
     (!mil?line('Коэффициент Минтруда',unit(place)):'')+'<small>'+expression+'</small>'+line('Оценка выплаты',cost(total))
    show('breakdown',true)
    if(!manual)growth(y,special,total,area,priceCents,place)
    return {total,caption:sqm(area)+' · '+fmt(priceCents/100)+' ₽/м² · ×'+unit(service)+(mil?'':' · ×'+unit(place))}
   }
   function certificate(details){
    const start=val('start')
    el('milestone').replaceChildren()
    if(!el('start').validity.valid)throw Error('Проверьте дату включения в реестр.')
    if(start){
     const since=date(start)
     const third=addMonths(since,36)
     const label=third<=now?'Три года прошли':'Три года участия'
     el('milestone').innerHTML=line(label,profileDate(third))
     details['В реестре с']=profileDate(since)
     details['Три года участия']=profileDate(third)
    }
    if(!val('balance'))throw Error('Введите доступную сумму из свидетельства или выписки.')
    const balance=amount('balance','Доступно по свидетельству',1000000000)
    details['По свидетельству']=cost(balance)
    return balance
   }
   function update(){
    entry=null
    show('saved',false)
    el('save').disabled=true
    for(const k of ['breakdown','growth','loan','payments'])show(k,false)
    for(const k of ['error','budget','monthly','buyNote','areaNote'])if(el(k))el(k).textContent=''
    const out=el('result')
    out.replaceChildren()
    try{
     const details={'На дату':profileDate(now)}
     const calc=nis?{total:certificate(details)}:calculate(details)
     const funds=amount('ownFunds','Свои средства',1000000000,2,true)
     const available=calc.total+funds
     const value=nis?available:calc.total
     const caption=nis?'Накопления '+cost(calc.total)+(funds?' и свои средства':''):calc.caption
     out.innerHTML='<strong id="hs-total">'+cost(value)+'</strong><span>'+caption+'</span>'
     details['Свои средства']=cost(funds)
     details['Всего без кредита']=cost(available)
     const target=amount('target','Стоимость жилья',1000000000,2,true)
     if(!target&&(val('target')||nis&&!available))throw Error('Укажите стоимость жилья больше нуля для расчёта бюджета.')
     const gap=target-available
     const diff=gap>0?'Не хватает':gap<0?'Останется':'Покрыто полностью'
     el('buyNote').textContent=target?(gap?diff+' '+cost(Math.abs(gap)):diff):'Сравните с ценой квартиры'
     el('budget').innerHTML=line('Всего без кредита',cost(available))+(target?line(diff,cost(Math.abs(gap))):'')
     if(target){
      details['Стоимость жилья']=cost(target)
      details[diff]=cost(Math.abs(gap))
     }
     if(gap>0){
      show('loan',true)
      if(checked('estimate')){
       show('payments',true)
       const rate=amount('rate','Ставка банка',100,2)
       const term=amount('term','Срок кредита',50,0)
       if(!term)throw Error('Укажите срок кредита в полных годах от 1 до 50.')
       const payment=monthly(gap,rate,term)
       el('monthly').innerHTML=line('Платёж в месяц',cost(payment))
       details['Условия кредита']=fmt(rate/100)+'% · '+yearsText(term)
       details['Платёж в месяц']=cost(payment)
      }
     }
     entry={kind:'housing',agency:schemes[mode],mode:nis?'Бюджет без кредита':'Оценка выплаты',value:value/100,details}
     el('save').disabled=false
    }catch(error){
     const message=error.message
     if(!out.childElementCount)out.textContent=message
     el('error').textContent=message
    }
   }
   form.oninput=e=>{
    const f=e.target
    if(f.tagName==='INPUT'&&f.type!=='checkbox')update()
   }
   form.onchange=e=>{
    const input=e.target
    if(input.tagName!=='SELECT'&&input.type!=='checkbox')return
    if(input===el('region')){
     el('kp').value=''
     el('price').value=''
     el('overridePrice').checked=false
     el('regionHint').textContent='Для выбранной территории проверьте коэффициент Минтруда и стоимость метра заново.'
    }
    update()
   }
   if(!nis)for(const step of [-1,1])el(step===1?'more':'less').onclick=()=>{
    const n=Number(val('family'))
    el('family').value=Number.isInteger(n)?Math.min(99,Math.max(1,n+step)):1
    update()
   }
   el('history').onclick=()=>go('history')
   el('save').onclick=()=>{
    if(!entry)return
    if(today()!==stamp){render();return}
    const rows=load('vp_history',[])
    if(store('vp_history',[{...entry,date:new Date().toLocaleString('ru-RU')},...rows])){
     entry=null
     el('save').disabled=true
     show('saved',true)
    }
   }
   update()
  }
  el('mode').onchange=select
  select()
 }
 return {render,serviceFactor,grant,rateFor,profile,familyArea,areaTotal,monthly}
})()
