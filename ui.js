const paths={
install:"M12 3V15M7 10L12 15L17 10M4 15V20H20V15",
share:"M8 9H4V21H20V9H16M12 15V2M7 7L12 2L17 7",
addHome:"M7 3H17Q21 3 21 7V17Q21 21 17 21H7Q3 21 3 17V7Q3 3 7 3M7 12H17M12 7V17",
home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
work:'M4 6H20Q22 6 22 8V19Q22 21 20 21H4Q2 21 2 19V8Q2 6 4 6M8 6V3H16V6M2 11Q12 16 22 11M12 12V15',
calc:'M6 2H18Q20 2 20 4V20Q20 22 18 22H6Q4 22 4 20V4Q4 2 6 2M8 7H16M8 12H8.1M12 12H12.1M16 12H16.1M8 16H8.1M12 16H12.1M16 16V19M8 19H8.1M12 19H12.1',
chart:'M3 3V21H22M6 15L11 10 14 13 22 5M16 5H22V11',
more:'M4 12h.2M12 12h.2M20 12h.2',
clock:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2',
arrow:'M9 5l7 7-7 7',plus:'M12 4v16M4 12h16',
moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1V3M12 21V23M1 12H3M21 12H23M4 4L5 5M19 19L20 20M4 20L5 19M19 5L20 4',
cloud:'M7 18H6a5 5 0 0 1-1-10 7 7 0 0 1 14 1 4.5 4.5 0 0 1-1 9H17M12 21V11M8 15L12 11 16 15',
book:'M12 6Q6 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q18 3 12 6V21',
send:'M2 11 22 3 18 21 9 15 16 9 7 14Z',
cal:'M3 6H21V21H3ZM7 3V8M17 3V8M3 11H21M8 16H10M14 16H16',
person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11V17M12 7V7.2',
up:'M5 18L18 5M7 5H18V16',close:'M5 5L19 19M5 19L19 5'}
function icon(k,n=23){return '<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k=='more'?3.6:1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
const logo='<svg width="32" height="36" viewBox="0 0 32 36"><path fill="#2066df" d="M1 5L16 0 31 5V19Q31 28 16 36Q1 28 1 19Z"/><path fill="#fff" d="M16 4L18 10H24L19 14 21 20 16 16 11 20 13 14 8 10H14ZM4 18L16 24 28 18V22L16 28 4 22Z"/><path fill="#ff655e" d="M5 24L16 30 27 24Q24 30 16 34Q8 30 5 24"/></svg>'
const art='<svg class="scenery" viewBox="0 0 360 160" preserveAspectRatio="none"><circle cx="296" cy="68" r="31" fill="#ffdeb4"/><path fill="#9ccaff" d="M111 134L224 74 245 84 279 57 306 86 338 54 360 70V160H0Z"/><path fill="#e2eeff" d="M249 81L279 57 303 83 283 71 277 75 271 71ZM309 83L338 54 360 70 340 66 335 73 330 68Z"/><path fill="#528ddc" d="M0 148L170 118 245 82 288 108 360 74V160H0Z"/><path fill="#235ebe" d="M0 144L126 140 223 97 269 113 318 99 360 77V160H0Z"/><path fill="#123d92" d="M0 118Q85 154 183 122T302 128L360 97V160H0Z"/><path fill="#0c307c" d="M0 138Q90 165 195 140T293 142L360 119V160H0Z"/><path stroke="#fff" stroke-width="1.4" fill="none" d="M230 32q6 0 9 4 2-5 8-6M250 23q4 0 6 3 1-4 6-4"/></svg>'
const profileSlot=(()=>{try{return ['1','2'].includes(localStorage.vp_active)?localStorage.vp_active:'0'}catch{return '0'}})()
const slotKey=k=>profileSlot==='0'||k==='vp_theme'?k:'p'+profileSlot+'_'+k
const slotName=['Основной профиль','Профиль 2','Профиль 3'][profileSlot]
function changeProfile(id){
 if(id===profileSlot)return
 try{localStorage.setItem('vp_active',id);location.reload()}
 catch{alert('Переключение недоступно. Проверьте настройки хранения данных.')}
}
const tile=k=>'<span class="tile">'+icon(k,22)+'</span>'
const tabList=[['home','Главная','home'],['timeline','Служба','work'],['quick','Расчёт','calc'],['forecast','Прогноз','chart'],['settings','Ещё','more']]
function setGlass(value){
 const mode=value==='solid'?'solid':'auto'
 document.documentElement.dataset.glass=mode
 $('glassChoice').value=mode
 try{localStorage.setItem('vp_glass',mode)}catch{}
}
function bootUI(){
 setupInstall()
 let mode
 try{mode=localStorage.getItem('vp_glass')}catch{}
 setGlass(mode)
 document.querySelector('header').innerHTML=logo+'<b>Военная пенсия</b><button id="themeToggle" aria-label="Сменить тему" onclick="setTheme(document.documentElement.dataset.theme===\'dark\'?\'light\':\'dark\')">'+icon('moon')+icon('sun')+'</button>'
 document.querySelector('nav').innerHTML=tabList.map(([id,title,k])=>`<button data-page="${id}" onclick="go('${id}')">${icon(k)}${title}</button>`).join('')
 $('profileChoice').value=profileSlot
 $('intro').insertAdjacentHTML('afterbegin',art)
 $('home').insertAdjacentHTML('afterbegin',`<button class="profileLink" onclick="go('settings')">${icon('person',18)}${slotName}${icon('arrow',14)}</button>`)
 for(const [i,el] of [...document.querySelectorAll('#settings .card button')].entries()){
  el.insertAdjacentHTML('afterbegin',tile(['calc','work','book','clock'][i]))
  el.insertAdjacentHTML('beforeend',icon('arrow',16))
 }
}
function go(id){
 $('savedNotice').hidden=true
 const tab=({pension:'quick',service:'timeline',wizard:only?'timeline':'quick',laws:'settings',history:'settings'})[id]||id
 document.querySelectorAll('main section').forEach(s=>s.hidden=s.id!==id)
 document.querySelector('nav').style.setProperty('--tab',tabList.findIndex(([key])=>key===tab))
 document.querySelectorAll('nav button').forEach(b=>{
  b.classList.toggle('active',b.dataset.page===tab)
  if(b.dataset.page===tab)b.setAttribute('aria-current','page')
  else b.removeAttribute('aria-current')
 })
 if(id==='settings')$('settingsExtra').hidden=false
 if(id==='pension')updatePreview()
 if(id==='history')showHistory()
 if(id==='timeline')renderTimeline()
 if(id==='quick')renderQuick()
 if(id==='home'||id==='forecast')renderDashboard()
 window.scrollTo(0,0)
}
function shortcuts(){
 return '<div class="shortcuts">'+[...tabList.slice(1,4),['history','История','clock']].map(([id,t,k])=>`<button onclick="go('${id}')">${tile(k)}${t}</button>`).join('')+'</div>'
}
function nextEvents(plan,pay){
 const times=[...new Set([plan.next,pay?.auto&&plan.bonusDate,plan.maximum].filter(Boolean).map(Number))].sort((a,b)=>a-b)
 if(!times.length)return ''
 return '<div class="sectionTitle"><h2>Ближайшие события</h2><button onclick="openCalendar()">Все ›</button></div><div class="card rows">'+times.slice(0,2).map(t=>{
  const d=new Date(t),row=scenario(plan.at(d),pay),names=[]
  if(t===+plan.next||t===+plan.maximum)names.push(row.pct===85?'Максимум 85%':'Пенсия '+row.pct+'%')
  if(pay?.auto&&t===+plan.bonusDate)names.push('Надбавка '+row.bonus+'%')
  return `<button class="event" onclick="openCalendar()"><span class="stamp">${String(d.getUTCDate()).padStart(2,'0')}<small>${'ЯНВ ФЕВ МАР АПР МАЙ ИЮН ИЮЛ АВГ СЕН ОКТ НОЯ ДЕК'.split(' ')[d.getUTCMonth()]}</small></span><span>${names.join(' · ')}<small>${d.getUTCFullYear()} · Через ${countdown(plan.start.day,d)}</small></span>${icon('arrow',15)}</button>`
 }).join('')+'</div>'
}
function openCalendar(){
 go('forecast')
 if($('calendar')){$('calendar').open=true;$('calendar').scrollIntoView()}
}
function overview(plan,pay){
 const x=plan.start,row=scenario(x,pay)
 const future=plan.threshold&&pay?scenario(plan.at(plan.threshold),pay):null
 const value=row.amount??future?.amount
 const label=row.amount!=null?'Оценка пенсии в месяц':future?'Прогноз на '+profileDate(plan.threshold):'Пенсионная выслуга'
 const target=x.w<7200?7200:Math.min(11520,(Math.floor(x.w/360)+1)*360)
 const next=plan.next&&plan.at(plan.next)
 return `<div class="profile"><div class="summit">${art}${label}
 <div class="big ${row.amount!=null?'profile-value':''}">${value==null?displayDays(x.w):money(value)}</div>
 <button onclick="go('quick')">${pay?'Как рассчитано':'Указать оклады'} ${icon('arrow',14)}</button></div>
 <div class="card summaryCard"><div class="spread"><b>Пенсионная выслуга</b>${x.pct?'<span class="badge">Пенсия '+x.pct+'%</span>':''}</div>
 <div class="tenure ${row.amount==null?'profile-value':''}">${displayDays(x.w)}</div>
 <div class="track"><i style="width:${Math.min(100,x.w*100/target)}%"></i></div>
 <small>${next?'До '+next.pct+'% · '+countdown(x.day,plan.next):x.pct===85?'Достигнут максимум 85%':x.w<7200?'До 20 лет не хватает '+displayDays(7200-x.w):'По завершённым периодам'}</small>
 ${line('Календарная',displayDays(x.cal))}
 ${pay?.preview?'<small>Предварительная оценка. Проверьте право на пенсию.</small>':''}
 <details><summary>Подробнее о выслуге</summary>${line('Для надбавки',x.bonusDays===null?'Нужно уточнить':displayDays(x.bonusDays))}
 ${pay?line(pay.auto?'Надбавка по периодам':'Надбавка вручную',row.bonus+'%'):''}
 ${pay?.auto&&pay.savedBonus!==null&&pay.savedBonus!==row.bonus?'<p>Сохранено '+pay.savedBonus+'%. В прогнозе используется надбавка по периодам.</p>':''}
 <small>Пенсионная выслуга и выслуга для надбавки считаются отдельно. Сверьте льготы с кадровым расчётом.</small></details></div>
 </div>${shortcuts()}${nextEvents(plan,pay)}`
}
function renderTimeline(){
 const rows=periods().map((p,i)=>({...p,i})).filter(p=>p.start).sort((a,b)=>b.start.localeCompare(a.start))
 let summary=''
 try{
  const x=servicePlan(rows,date(today())).start
  summary=`<div class="card spread totals"><div><small>Для пенсии</small><b>${displayDays(x.w)}</b></div><div><small>По календарю</small><b>${displayDays(x.cal)}</b></div></div>`
 }catch(e){summary='<p class="notice">'+escW(e.message)+'</p>'}
 $('timeline').innerHTML='<h1>Моя служба</h1>'+summary+'<div class="timeline">'+rows.map((p,j)=>{
  let gap=''
  try{
   const end=p.ongoing?date(today()):date(p.end)
   if(j&&date(rows[j-1].start)-end>DAY)gap='<div class="gap">Перерыв · '+countdown(new Date(+end+DAY),date(rows[j-1].start))+'</div>'
  }catch{}
  return gap+`<button class="card periodLink" onclick="openPeriod(${p.i})"><span class="spread">${escW(p.kind)}${icon('arrow',16)}</span><small>${escW([p.agency,p.servicePlace].filter(Boolean).join(' · '))}</small><p>${escW(p.start.split('-').reverse().join('.'))} - ${p.ongoing?'сейчас':escW(p.end.split('-').reverse().join('.')||'уточнить')}</p><span class="badge blue">Выслуга ×${escW(p.factor.replace('.',','))}</span> ${p.ongoing?'<span class="badge">Служу сейчас</span>':''}${tripLines(p)}</button><button class="tripShortcut" onclick="timelineTrips(${p.i})">${p.trips?.length?'Изменить командировки':'＋ Добавить командировку'}</button>`
 }).join('')+'</div><button class="full" onclick="openPeriod(-1)">＋ Добавить период</button><button class="secondary full" onclick="go(\'service\')">Расширенный расчёт выслуги</button><button class="secondary full" onclick="startWizard(true)">Пошаговый расчёт</button>'
}
function openPeriod(i){
 go('service')
 const list=$('periods')
 if(i<0){
  i=periods().findIndex(p=>!p.start&&!p.end&&!p.ongoing)
  if(i<0){addPeriod();i=list.children.length-1}
 }
 list.children[i].scrollIntoView({block:'start'})
}
function quickRow(title,value,action){
 return `<button class="qrow" onclick="${action}"><span>${title}</span><b>${escW(value)}</b>${icon('arrow',15)}</button>`
}
function expanded(id){
 go('pension')
 const e=$(id)
 if(e.closest('details'))e.closest('details').open=true
 e.scrollIntoView({block:'center'})
}
function quickEdit(id){
 const source=$(id),dialog=$('editSheet'),control=source.cloneNode(true)
 control.id='quickInput'
 control.removeAttribute('onchange')
 control.value=source.value
 dialog.innerHTML='<div class="spread"><h2>Изменить значение</h2><button class="secondary" onclick="this.closest(\'dialog\').close()">Закрыть</button></div><label id="quickLabel"></label><p class="error" hidden></p><button class="full" id="quickApply">Применить</button>'
 $('quickLabel').textContent=source.labels[0]?.firstChild.textContent||'Значение'
 $('quickLabel').append(control)
 $('quickApply').onclick=()=>{
  if(control.tagName==='INPUT'){
   try{
    const v=num(control.value)
    if(id==='region'?(v<1||v>3):v>999999999)throw Error()
   }catch{const msg=dialog.querySelector('p');msg.hidden=false;msg.textContent=id==='region'?'Укажите коэффициент от 1 до 3.':'Проверьте сумму.';return}
  }
  if(id==='agency'&&source.value!==control.value&&!confirm('При смене ведомства нужно заново выбрать звание и оклады. Продолжить?'))return
  if(source.value!==control.value){
   source.value=control.value
   source.dispatchEvent(new Event('input',{bubbles:true}))
   source.dispatchEvent(new Event('change',{bubbles:true}))
  }
  dialog.close()
  renderQuick()
 }
 dialog.showModal()
}
function renderQuick(){
 const row=(t,id,v)=>quickRow(t,v||'Указать',"quickEdit('"+id+"')")
 const val=id=>$(id).value
 const opt=id=>$(id).selectedOptions[0]?.textContent
 const rub=id=>val(id)?money(num(val(id))):'Указать'
 let brief='',extra='Уточнить'
 try{
  const plan=servicePlan(periods(),date(today())),pay=profilePay(plan.start)
  if(pay){
   const x=plan.threshold?plan.at(plan.threshold):plan.start
   const r=scenario(x,pay)
   if(r.amount!=null)brief=`<div class="card"><small>${plan.threshold?'Прогноз на '+profileDate(plan.threshold):'Оценка по периодам в месяц'}</small><div class="exitTotal">${money(r.amount)}</div>
   <details><summary>Как рассчитано</summary>${line('Оклады',money(pay.p+pay.r))}${line('Надбавка к окладам',r.bonus+'%')}${line('Процент пенсии',r.pct+'%')}${line('Доля довольствия',pay.c+'%')}${line('Коэффициент',pay.k)}${additionalLines(pay.k)}<small>Справочная оценка. Подтвердите право на пенсию в пенсионном органе.</small></details></div>`
  }
 }catch{}
 try{extra=money(extraTotal(num(val('region'))))}catch{}
 const group=(t,h)=>'<h2>'+t+'</h2><div class="card rows">'+h+'</div>'
 const link=(t,id,v)=>quickRow(t,v,"expanded('"+id+"')")
 let rows=row('Ведомство','agency',opt('agency'))
 if(!$('payTypeRow').hidden)rows+=row('Вид службы','payType',opt('payType'))
 if(!$('rankselect').hidden)rows+=row('Звание','rankselect',opt('rankselect'))
 const amount=id=>{try{return rub(id)}catch{return 'Проверить'}}
 rows+=row('По званию','rank',amount('rank'))
 if(!$('tariff').hidden)rows+=row(hasGrades(val('agency'))?'Разряд':'Должность','tariff',opt('tariff'))
 rows+=row('По должности','post',amount('post'))+link('За выслугу','bonusyears',$('bonus').readOnly?'По периодам':val('bonus')+'%')
 $('quick').innerHTML='<h1>Расчёт пенсии</h1>'+(brief||'<p class="notice">Для оценки по периодам заполните данные в мастере. Для смешанного стажа откройте расширенный расчёт.</p>')+
 '<button class="full" onclick="startWizard(false)">Пошаговый расчёт</button>'+
 group('Денежное довольствие',rows)+group('Условия расчёта',row('Коэффициент','region',val('region'))+link('Доля довольствия','coefpreset',val('coef')+'%')+link('Доплаты','veteran',extra))+
 '<button class="secondary full" onclick="go(\'pension\')">Расширенный расчёт пенсии</button><small>Изменения сохраняются в профиле. Для сравнения без сохранения откройте «Прогноз».</small>'
}
function drawGraph(years=5){
 if(!$('trend'))return
 const plan=servicePlan(periods(),date(today())),pay=profilePay(plan.start)
 const rows=Array.from({length:years+1},(_,i)=>scenario(plan.at(addMonths(plan.start.day,12*i)),pay))
 const available=rows.filter(r=>r.amount!==null),last=rows.at(-1),first=rows[0]
 const delta=first.amount===null?null:Math.round((last.amount-first.amount)*100)/100
 const min=Math.min(...available.map(r=>r.amount)),max=Math.max(...available.map(r=>r.amount))
 const pts=rows.map((r,i)=>[14+i*282/years,max===min?72:130-(r.amount-min)/(max-min)*113,r]).filter(p=>p[2].amount!=null)
 const graph=pts.length<2?'':`<svg role="img" aria-label="Оценка пенсии по годам" viewBox="0 0 310 165" width="100%"><defs><linearGradient id="tintGraph" x2="0" y2="1"><stop stop-color="#418dff" stop-opacity=".35"/><stop offset="1" stop-color="#418dff" stop-opacity="0"/></linearGradient></defs><path d="M14 17H296M14 73H296M14 130H296" fill="none" stroke="var(--border)" stroke-dasharray="4 4"/><path d="M${pts.map(([x,y])=>x+','+y).join(' L')} V139 H${pts[0][0]}Z" fill="url(#tintGraph)"/><polyline points="${pts.map(([x,y])=>x+','+y).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="3"/>${pts.map(([x,y,r],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.5"/>${years<6||i===0||(pts.length-1-i)%2===0&&i>1||i===pts.length-1?`<text x="${x}" y="157" font-size="11" text-anchor="middle" fill="var(--muted)">${r.day.getUTCFullYear()}</text>`:''}`).join('')}</svg>`
 $('trend').innerHTML=`<small>На ${profileDate(last.day)}</small><div class="big">${last.amount===null?'До 20 лет выслуги':money(last.amount)}</div>
 ${delta===null?'':`<span class="badge">${delta>0?'+':''}${money(delta)} в месяц</span>`}
 <div class="segments">${[1,3,5,10].map(n=>`<button aria-pressed="${n===years}" onclick="drawGraph(${n})">${n} ${plural(n,'год','года','лет')}</button>`).join('')}</div>
 ${graph}${line('Выслуга для пенсии',displayDays(last.w))}${last.pct?line('Процент пенсии',last.pct+'%'):''}${line('Надбавка',last.bonus+'%')}
 <details><summary>По годам</summary>${rows.map(r=>line(profileDate(r.day),r.amount===null?'До 20 лет':money(r.amount))).join('')}</details>
 <small>При текущих условиях службы и окладах. Будущая индексация не включена.</small>`
}

// Один непрерывный период. Меняем вес только у дней командировки.
const tripRates=['1','4/3','1.5','2','3','6']
function pensionUnits(p,a,b,f){
 const total=serviceUnits(a,b)
 if(!p.trips?.length)return total*f
 let last=null,used=0,weighted=0
 const ranges=[]
 for(const t of [...p.trips].sort((x,y)=>x.start.localeCompare(y.start))){
  const from=date(t.start),to=date(t.end)
  if(from>to)throw Error('Окончание командировки раньше её начала.')
  if(from<a||to>b)throw Error('Командировка должна быть в пределах периода службы.')
  if(last&&from<=last.to)throw Error('Даты командировок пересекаются.')
  if(!tripRates.includes(t.factor))throw Error('Выберите коэффициент командировки.')
  if(last&&+from===+last.to+DAY&&last.rate===t.factor)last.to=to
  else {last={from,to,rate:t.factor};ranges.push(last)}
 }
 for(const r of ranges){
  const n=serviceUnits(r.from,r.to)
  used+=n
  weighted+=n*factorValue(r.rate)
 }
 // Полные месяцы считаются за 30 дней. Не начисляем сверх длительности периода.
 return used>total?weighted*total/used:weighted+(total-used)*f
}
function tripText(t){
 return [t.start,t.end].map(v=>v.split('-').reverse().join('.')).join(' - ')+' · ×'+t.factor.replace('.',',')
}
function tripLines(p){
 return (p.trips||[]).map(t=>'<small class="tripLine">Командировка · '+escW(tripText(t))+'</small>').join('')
}
function attachTrips(el,p){
 const box=document.createElement('div')
 el.append(box)
 el.trips=p.trips||[]
 function draw(){
  box.innerHTML=tripLines(el)+'<button type="button" class="secondary full tripEditor">'+(el.trips.length?'Изменить командировки':'＋ Добавить командировку')+'</button>'
  box.querySelector('button').onclick=()=>editTrips(periods()[[...$('periods').children].indexOf(el)],trips=>{
   el.trips=trips
   invalidateService()
   savePeriods()
   draw()
  })
 }
 draw()
}
function timelineTrips(i){
 const el=$('periods').children[i]
 el.querySelector('.tripEditor').click()
 $('editSheet').addEventListener('close',renderTimeline,{once:true})
}
function wizardTrips(i){
 editTrips(wp[i],trips=>{wp[i]={...wp[i],trips};wSave();drawW()})
}
function editTrips(period,save){
 const dialog=$('editSheet')
 dialog.innerHTML=`<h2>Командировки</h2><p>Укажите даты включительно и зачёт для пенсии по документам. В остальные дни действует основной коэффициент ×${escW(period.factor.replace('.',','))}. Для надбавки порядок остаётся прежним.</p><details><summary>Как считаются дни?</summary><small>Обе даты входят в командировку. Сроки считаем по правилу 30 дней в полном месяце. Из общей выслуги по календарю вычитаем срок командировок, затем применяем к каждой части свой коэффициент. Если из-за разной длины месяцев сумма командировок превышает общий срок, распределяем его пропорционально. Это оценка, сверьте её с кадровым расчётом.</small></details>
 <div id="trips"></div><button class="secondary full" id="tripAdd">＋ Ещё командировка</button>
 <p role="alert" hidden></p><button class="full" id="tripSave">Сохранить</button><button class="secondary full" id="tripCancel">Отмена</button>`
 const list=$('trips'),msg=dialog.querySelector('[role=alert]')
 function append(t={}){
  const row=document.createElement('div')
  row.className='tripRow'
  row.innerHTML=`<label>С<input type="date" class="tripStart"></label><label>По<input type="date" class="tripEnd"></label><label>Коэффициент для пенсии<select><option value="">Выберите</option>${tripRates.map(v=>'<option value="'+v+'">×'+v.replace('.',',')+'</option>').join('')}</select></label><button class="secondary full">Удалить командировку</button>`
  row.querySelector('.tripStart').value=t.start||''
  row.querySelector('.tripEnd').value=t.end||''
  row.querySelector('select').value=t.factor||''
  row.querySelector('button').onclick=()=>{row.remove();msg.hidden=true}
  list.append(row)
 }
 if(period.trips?.length)period.trips.forEach(append)
 else append()
 $('tripAdd').onclick=()=>{append();list.lastChild.scrollIntoView({block:'center'})}
 $('tripCancel').onclick=()=>dialog.close()
 $('tripSave').onclick=()=>{
  const trips=[...list.children].map(row=>({start:row.querySelector('.tripStart').value,end:row.querySelector('.tripEnd').value,factor:row.querySelector('select').value}))
  try{
   if(trips.length){
    if(!period.start||(!period.ongoing&&!period.end))throw Error('Сначала укажите даты службы или отметьте «Продолжаю служить».')
    pensionUnits({...period,trips},date(period.start),date(period.ongoing?today():period.end),1)
   }
  }catch(e){msg.textContent=e.message;msg.hidden=false;return}
  save(trips.sort((x,y)=>x.start.localeCompare(y.start)))
  dialog.close()
 }
 dialog.showModal()
 dialog.scrollTop=0
}

function setupInstall(){
 const standalone=matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')
 const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const android=/Android/i.test(navigator.userAgent)
 let pending=null,installed=false,dismissed=false,busy=false
 try{dismissed=localStorage.vp_install_hidden==='1'}catch{}
 const action='<button class="installAction">'+icon('install')+'Установить приложение</button>'
 $('intro').insertAdjacentHTML('afterend','<div id="installOffer" class="installBar" hidden>'+action+'<button id="hideOffer" aria-label="Скрыть предложение об установке">'+icon('close',18)+'</button></div>')
 $('settings').querySelector('h1').insertAdjacentHTML('afterend','<div id="installMore" class="installBar" hidden>'+action+'</div>')
 const guide=document.createElement('dialog')
 guide.id='installGuide'
 guide.setAttribute('aria-labelledby','installTitle')
 document.body.append(guide)
 function sync(){
  const hide=installed||standalone.matches||navigator.standalone===true
  $('installOffer').hidden=hide||dismissed
  $('installMore').hidden=hide
  if(hide&&guide.open)guide.close()
  document.querySelectorAll('.installAction').forEach(button=>button.disabled=busy)
 }
 function instructions(){
  const steps=ios?[
   ['share','Откройте страницу в Safari и нажмите «Поделиться». Если кнопки нет, откройте меню «…».'],
   ['addHome','Прокрутите список и выберите «На экран Домой». Если пункта нет, проверьте «Править действия».'],
   ['plus','Включите «Открывать как веб-приложение», если есть такой вариант. Нажмите «Добавить».']
  ]:android?[
   ['more','Откройте страницу в Chrome и нажмите ⋮ вверху справа.'],
   ['addHome','Выберите «Добавить на главный экран» или «Установить приложение».'],
   ['plus','Подтвердите установку или создание ярлыка.']
  ]:[
   ['install','В Chrome или Edge нажмите значок установки в адресной строке или найдите установку приложения в меню браузера.'],
   ['plus','Подтвердите установку. В Safari на Mac выберите «Файл» → «Добавить в Dock».']
  ]
  guide.innerHTML='<h2 id="installTitle">'+(ios?'На экран «Домой»':android?'На главный экран':'Установка приложения')+'</h2><ol>'+steps.map(([symbol,text])=>'<li>'+tile(symbol)+'<span>'+text+'</span></li>').join('')+'</ol><small>Данные хранятся в браузере. Перед переходом сохраните резервную копию в «Истории». Она пригодится, если профиль откроется пустым.</small><button class="full">Понятно</button>'
  guide.querySelector('button').onclick=()=>guide.close()
  guide.showModal()
  guide.scrollTop=0
 }
 async function install(){
  if(busy)return
  if(!pending)return instructions()
  const request=pending
  pending=null
  busy=true
  sync()
  try{
   await request.prompt()
   const choice=await request.userChoice
   if(choice?.outcome==='accepted')installed=true
  }catch{if(!installed)instructions()}
  finally{busy=false;sync()}
 }
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault()
  pending=event
  sync()
 })
 window.addEventListener('appinstalled',()=>{installed=true;pending=null;sync()})
 standalone.addEventListener?.('change',sync)
 window.addEventListener('pageshow',sync)
 $('hideOffer').onclick=()=>{
  dismissed=true
  try{localStorage.vp_install_hidden='1'}catch{}
  sync()
 }
 document.querySelectorAll('.installAction').forEach(button=>button.onclick=install)
 sync()
}
