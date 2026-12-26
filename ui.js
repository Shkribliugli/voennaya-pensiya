const paths={
wallet:'M20 8V6a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h16v10H5a3 3 0 0 1-3-3V7 M21 13h-5a2 2 0 1 0 0 4h5 M16 15h.1',
bell:'M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20a2 2 0 0 0 4 0M12 2v1',
target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 12h.1',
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
const logo='<img src="icon-192.png?glass610" width="44" height="44" alt="" style="border-radius:11px">'
function calendarIcon(date){
 const md=(date.getMonth()+1)*100+date.getDate()
 if(md>=1215||md<=108)return 'icon-winter.webp'
 return ({223:'icon-february.webp',308:'icon-march.webp',509:'icon-may.webp'})[md]||'icon-192.png?glass610'
}
function watchCalendarIcon(){
 const img=document.querySelector('header img')
 const tab=document.querySelector('link[rel="icon"]')
 let timer
 function refresh(){
  clearTimeout(timer)
  const now=new Date(), src=calendarIcon(now)
  if(img.getAttribute('src')!==src)img.src=src
  if(tab&&tab.getAttribute('href')!==src)tab.href=src
  const tomorrow=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
  timer=setTimeout(refresh,Math.max(1000,tomorrow-now))
 }
 img.addEventListener('error',()=>{
  if(img.getAttribute('src')!=='icon-192.png?glass610')img.src='icon-192.png?glass610'
 })
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 window.addEventListener('pageshow',refresh)
 window.addEventListener('focus',refresh)
 refresh()
}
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
 document.querySelector('header').innerHTML=logo+'<b>Моя выслуга</b><button id="themeToggle" aria-label="Сменить тему" onclick="setTheme(document.documentElement.dataset.theme===\'dark\'?\'light\':\'dark\')">'+icon('moon')+icon('sun')+'</button>'
 watchCalendarIcon()
 document.querySelector('nav').innerHTML=tabList.map(([id,title,k])=>`<button data-page="${id}" onclick="go('${id}')">${icon(k)}${title}</button>`).join('')
 $('profileChoice').value=profileSlot
 $('intro').insertAdjacentHTML('afterbegin',art)
 $('home').insertAdjacentHTML('afterbegin',`<button class="profileLink" onclick="go('settings')">${icon('person',18)}${slotName}${icon('arrow',14)}</button>`)
 for(const [i,el] of [...document.querySelectorAll('#settings .card button')].entries()){
  el.insertAdjacentHTML('afterbegin',tile(['calc','work','book','clock'][i]))
  el.insertAdjacentHTML('beforeend',icon('arrow',16))
 }
}
function go(id,initial=false,context){
 clearTimeout(goalTimer)
 $('savedNotice').hidden=true
 if(id!=='payments')$('payments').replaceChildren()
 const tab=({payments:'home',housing:'quick',dismissal:'forecast',earnings:'quick',pension:'quick',service:'timeline',wizard:only?'timeline':'quick',laws:'settings',history:'settings'})[id]||id
 document.querySelectorAll('main section').forEach(s=>s.hidden=s.id!==id)
 document.querySelector('nav').style.setProperty('--tab',tabList.findIndex(([key])=>key===tab))
 document.querySelectorAll('nav button').forEach(b=>{
  b.classList.toggle('active',b.dataset.page===tab)
  if(b.dataset.page===tab)b.setAttribute('aria-current','page')
  else b.removeAttribute('aria-current')
 })
 if(id!=='wizard'&&id!=='payments')window.vpUsage?.hit(id==='history'?'history':tab,initial)
 if(id==='settings')$('settingsExtra').hidden=false
 if(id==='pension')updatePreview()
 if(id==='history')showHistory()
 if(id==='timeline')renderTimeline()
 if(id==='quick')renderQuick()
 if(id==='earnings')income.render(context)
 if(id==='payments')payouts.render(context)
 if(id==='housing')housing.render()
 if(id==='dismissal')dismissal.render(context)
 if(id==='home'||id==='forecast')renderDashboard()
 window.scrollTo(0,0)
}
function shortcuts(){
 return '<div class="shortcuts">'+[...tabList.slice(1,4),['history','История','clock']].map(([id,t,k])=>`<button onclick="go('${id}')">${tile(k)}${t}</button>`).join('')+'</div>'
}
function validGoal(years){
 return Number.isInteger(years)&&years>=1&&years<=50
}
function personalGoal(){
 const years=load('vp_goal',null)
 return validGoal(years)?years:null
}
function automaticGoal(start){
 return Math.max(20,Math.min(32,Math.floor(start.w/360)+1))
}
function yearText(years){
 return years+' '+plural(years,'год','года','лет')
}
function goalState(plan,pay,chosen){
 const years=chosen??automaticGoal(plan.start)
 const reached=plan.start.w>=years*360
 const day=!reached&&plan.active?plan.goalDate(years):null
 const row=day?scenario(plan.at(day),pay):null
 return {years,reached,day,row}
}
function editGoal(){
 const dialog=$('editSheet'),plan=servicePlan(periods(),date(today())),pay=profilePay(plan.start)
 const saved=personalGoal(),auto=automaticGoal(plan.start)
 dialog.innerHTML=`<form id="goalForm">
  <div class="spread"><h2 id="goalTitle">Цель по выслуге</h2><button type="button" class="secondary goalCancel" aria-label="Закрыть">${icon('close',18)}</button></div>
  <p>Учитываем пенсионную выслугу вместе с льготными периодами.</p>
  <div class="goalOptions">${[20,25,32].map(n=>`<button type="button" class="secondary" data-goal="${n}">${yearText(n)}</button>`).join('')}</div>
  <label for="goalYears">Своя цель в полных годах</label>
  <input id="goalYears" inputmode="numeric" placeholder="От 1 до 50" value="${saved??auto}" aria-describedby="goalPreview">
  <div id="goalPreview" role="status"></div>
  <button class="full" id="goalApply" type="submit">Сохранить цель</button>
  <button class="secondary full" type="button" id="goalAuto">Автоматически · ${yearText(auto)}</button>
  <small>В автоматическом режиме цель растёт с 20 до 32 лет по одному году.</small>
 </form>`
 dialog.setAttribute('aria-labelledby','goalTitle')
 dialog.onclose=()=>{dialog.onclose=null;dialog.removeAttribute('aria-labelledby');$('editGoal')?.focus({preventScroll:true})}
 const input=$('goalYears'),preview=$('goalPreview')
 const read=()=>/^\d{1,2}$/.test(input.value)?Number(input.value):null
 const update=()=>{
  const n=read(),ok=validGoal(n)
  input.setAttribute('aria-invalid',String(!ok))
  $('goalApply').disabled=!ok
  dialog.querySelectorAll('[data-goal]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.goal)===n)))
  if(!ok){preview.textContent='Укажите целое число от 1 до 50.';return}
  const goal=goalState(plan,pay,n)
  preview.textContent=goal.reached?'Цель уже достигнута.':goal.day?
   'Ориентировочно '+profileDate(goal.day)+(goal.row.amount!==null?' · '+money(goal.row.amount)+' в месяц':''):
   'До цели не хватает '+displayDays(n*360-plan.start.w)+' выслуги.'
 }
 const save=value=>{
  if(!store('vp_goal',value))return
  dialog.close()
  renderDashboard()
 }
 dialog.querySelector('.goalCancel').onclick=()=>dialog.close()
 for(const button of dialog.querySelectorAll('[data-goal]'))button.onclick=()=>{input.value=button.dataset.goal;update()}
 input.oninput=update
 $('goalAuto').onclick=()=>save(null)
 $('goalForm').onsubmit=e=>{e.preventDefault();if(validGoal(read()))save(read())}
 update()
 dialog.showModal()
}

// Расчёт ведётся в полных днях. Таймер показывает время до начала даты по местному времени.
function goalTime(day,now){
 const midnight=new Date(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate())
 const total=Math.max(0,Math.ceil((midnight-now)/1000))
 const days=Math.floor(total/86400)
 const clock=[Math.floor(total/3600)%24,Math.floor(total/60)%60,total%60].map(n=>String(n).padStart(2,'0')).join(':')
 return (days?days.toLocaleString('ru-RU')+' '+plural(days,'день','дня','дней')+' ':'')+clock
}
let goalTimer,homePending=false
function syncGoalClock(){
 clearTimeout(goalTimer)
 if(document.hidden||$('home').hidden)return
 if(today()!==lastDay){refreshDay();return}
 if(homePending){homePending=false;renderDashboard();return}
 const clock=$('goalClock')
 if(!clock)return
 const now=new Date()
 clock.textContent=goalTime(date(clock.dateTime),now)
 goalTimer=setTimeout(syncGoalClock,1020-now.getMilliseconds())
}
document.addEventListener('visibilitychange',syncGoalClock)
window.addEventListener('pageshow',syncGoalClock)
window.addEventListener('pagehide',()=>clearTimeout(goalTimer))

function goalPanel(plan,pay){
 const chosen=personalGoal(),x=plan.start
 if(!plan.active&&!chosen)return '<small>По завершённым периодам</small>'
 const {years,reached,day,row}=goalState(plan,pay,chosen)
 const progress=Math.min(x.w,years*360)
 const status=reached?'<b class="goalDone">Цель достигнута</b>':day?
  `<div class="goalTime"><span>До ${profileDate(day)}</span><time id="goalClock" role="timer" datetime="${day.toISOString().slice(0,10)}">${goalTime(day,new Date())}</time></div>`:
  '<small>Не хватает '+displayDays(years*360-x.w)+' выслуги. Нет открытого периода службы.</small>'
 return `<div class="goalPanel">
  <button id="editGoal" type="button" aria-haspopup="dialog" onclick="editGoal()">${icon('target',19)}<span>Моя цель</span><strong>${yearText(years)}</strong>${icon('arrow',15)}</button>
  <div class="track" role="progressbar" aria-label="Прогресс по выслуге" aria-valuenow="${progress}" aria-valuemax="${years*360}" aria-valuetext="${displayDays(x.w)}, цель ${yearText(years)}"><i style="width:${100*progress/(years*360)}%"></i></div>
  ${status}
  ${row?.amount!=null&&years>20?'<div class="goalPay"><span>Прогноз к цели</span><b>'+money(row.amount)+'/мес.</b></div>':''}
 </div>`
}

// Последний просмотр главной за день заменяет только сегодняшние значения.
// Прогноз на 20 лет до достижения порога не является текущей суммой.
function previousVisit(row){
 if($('home').hidden)return null
 homePending=document.hidden
 if(homePending)return null
 const current={day:row.day.toISOString().slice(0,10),w:row.w,amount:row.amount,pct:row.pct,bonus:row.bonus??null}
 const state=load('vp_visits',null)
 const valid=v=>{
  if(!v||!Number.isInteger(v.w)||v.w<0||![v.amount,v.pct,v.bonus].every(n=>n===null||Number.isFinite(n)))return false
  try{return typeof v.day==='string'&&!!date(v.day)}catch{return false}
 }
 const last=valid(state?.last)?state.last:null
 if(last&&last.day>current.day)return null
 const before=last?.day===current.day?state.previous:last
 const previous=valid(before)&&before.day<current.day?before:null
 const data=JSON.stringify({last:current,previous})
 try{
  if(data!==JSON.stringify(state))localStorage.setItem(slotKey('vp_visits'),data)
 }catch{return null}
 return previous
}
function visitSummary(row){
 const previous=previousVisit(row)
 if(!previous)return ''
 const diff=row.w-previous.w
 const deltas=[]
 if(diff)deltas.push((diff>0?'+':'-')+displayDays(Math.abs(diff))+' выслуги')
 if(row.amount!==null&&previous.amount!==null){
  const cents=Math.round(row.amount*100)-Math.round(previous.amount*100)
  if(cents)deltas.push((cents>0?'+':'')+money(cents/100)+'/мес.')
 }
 if(!previous.pct&&row.pct)deltas.push('Пройден порог в 20 лет')
 if(!deltas.length)return ''
 const change=(title,a,b,format)=>a!=null&&b!=null&&a!==b?line(title,format(a)+' → '+format(b)):''
 return `<details class="visitSummary" id="visitSummary">
  <summary><span>С прошлого визита · ${profileDate(date(previous.day))}</span><b>${deltas.join(' · ')}</b></summary>
  ${change('Выслуга',previous.w,row.w,displayDays)}
  ${change('Процент пенсии',previous.pct,row.pct,n=>n+'%')}
  ${change('Надбавка к окладам',previous.bonus,row.bonus,n=>n+'%')}
  ${change('Оценка в месяц',previous.amount,row.amount,money)}
  <small>Сравниваем с последней оценкой за тот день. Правки в профиле тоже влияют на результат.</small>
 </details>`
}

function nextEvents(plan,pay,events){
 const rows=events.slice(0,2)
 if(pay?.auto&&plan.threshold&&plan.bonusDate&&plan.bonusDate<plan.threshold){
  rows.unshift(scenario(plan.at(plan.bonusDate),pay))
 }
 if(!rows.length)return ''
 return '<div class="sectionTitle"><h2>Ближайшие события</h2><button onclick="go(\'forecast\');$(\'byRaise\').click()">Все даты ›</button></div><div class="card rows" id="nextEvents">'+rows.map(row=>{
  const d=row.day,names=[]
  if(row.pct&&row.pct!==row.previousPct)names.push(row.pct===85?'Максимум 85%':'Пенсия '+row.pct+'%')
  if(!row.pct||row.previousPct&&row.bonus!==row.previousBonus)names.push('Надбавка к окладам '+row.bonus+'%')
  const gain=row.delta>0?'<b class="eventGain">+'+money(row.delta)+'/мес.</b>':''
  return `<button class="event" data-date="${d.toISOString().slice(0,10)}" onclick="forecastOn(this.dataset.date)">
   <span class="stamp">${String(d.getUTCDate()).padStart(2,'0')}<small>${'ЯНВ ФЕВ МАР АПР МАЙ ИЮН ИЮЛ АВГ СЕН ОКТ НОЯ ДЕК'.split(' ')[d.getUTCMonth()]}</small></span>
   <span>${names.join(' · ')}${gain}<small>${d.getUTCFullYear()} · ${row.pct!==null&&row.previousPct===null?'20 лет выслуги':'Через '+countdown(plan.start.day,d)}</small></span>${icon('arrow',15)}</button>`
 }).join('')+'</div>'+(rows.some(r=>r.delta>0)?'<small>Прибавка к предыдущей сумме прогноза при тех же условиях службы, без индексации.</small>':'')
}
function forecastOn(day){
 go('forecast')
 $('exitDate').value=day
 showExit(false)
 $('exitDate').focus({preventScroll:true})
 $('exitDate').closest('.planner').scrollIntoView({block:'start'})
}
function overview(plan,pay,reminders){
 const x=plan.start,row=scenario(x,pay)
 const future=plan.threshold&&pay?scenario(plan.at(plan.threshold),pay):null
 const value=row.amount??future?.amount
 const events=raiseSchedule(plan,pay).filter(item=>item.delta===null||item.delta>0)
 const nextGain=row.amount!==null?events.find(item=>item.delta>0):null
 const label=row.amount!=null?'Оценка пенсии в месяц':future?'Прогноз на '+profileDate(plan.threshold):'Пенсионная выслуга'
 return `<div class="profile"><div class="summit">${art}${label}
 <div class="big ${row.amount!=null?'profile-value':''}">${value==null?displayDays(x.w):money(value)}</div>
 ${nextGain?`<button id="nextGain" onclick="forecastOn('${nextGain.day.toISOString().slice(0,10)}')">${icon('up',16)}+${money(nextGain.delta)} с ${profileDate(nextGain.day)}</button>`:''}
 <button onclick="go('quick')">${pay?'Как рассчитано':'Указать оклады'} ${icon('arrow',14)}</button></div>
 ${income.home()}
 <div class="card summaryCard"><div class="spread"><b>Пенсионная выслуга</b>${x.pct?'<span class="badge">Пенсия '+x.pct+'%</span>':''}</div>
 <div class="tenure ${row.amount==null?'profile-value':''}">${displayDays(x.w)}</div>
 ${visitSummary(row)}
 ${goalPanel(plan,pay)}
 ${reminderButton(reminders,'home')}
 ${indexationButton('home')}
 ${minimumNote((future||row).parts)}
 ${pay?.preview?'<small>Предварительная оценка. Проверьте право на пенсию.</small>':''}
 <details><summary>Подробнее о выслуге</summary>
 ${line('Календарная',displayDays(x.cal))}
 ${line('Для надбавки',x.bonusDays===null?'Нужно уточнить':displayDays(x.bonusDays))}
 ${pay?line(pay.auto?'Надбавка по периодам':'Надбавка вручную',row.bonus+'%'):''}
 ${pay?.auto&&pay.savedBonus!==null&&pay.savedBonus!==row.bonus?'<p>Сохранено '+pay.savedBonus+'%. В прогнозе используется надбавка по периодам.</p>':''}
 ${plan.active?'<small>Таймер идёт до начала расчётной даты. Выслуга обновляется по дням и включает последний день службы. Прогноз предполагает прежние условия службы без индексации.</small>':''}
 <small>Пенсионная выслуга и выслуга для надбавки считаются отдельно. Сверьте льготы с кадровым расчётом.</small></details></div>
 </div>${shortcuts()}${nextEvents(plan,pay,events)}`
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
   <details><summary>Как рассчитано</summary>${line('Оклады',money(pay.p+pay.r))}${line('Надбавка к окладам',r.bonus+'%')}${line('Процент пенсии',r.pct+'%')}${line('Доля довольствия',pay.c+'%')}${line('Коэффициент',pay.k)}${calculationLines(r.parts)}${additionalLines(pay.k)}<small>Справочная оценка. Подтвердите право на пенсию в пенсионном органе.</small></details></div>`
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
 $('quick').innerHTML=income.tabs('quick')+'<h1>Расчёт пенсии</h1>'+(brief||'<p class="notice">Для оценки по периодам заполните данные в мастере. Для смешанного стажа откройте расширенный расчёт.</p>')+
 '<button class="full" onclick="startWizard(false)">Пошаговый расчёт</button>'+
 payouts.shortcut()+group('Денежное довольствие',rows)+group('Условия расчёта',row('Коэффициент','region',val('region'))+link('Доля довольствия','coefpreset',val('coef')+'%')+link('Доплаты','veteran',extra))+
 '<button class="secondary full" onclick="go(\'pension\')">Расширенный расчёт пенсии</button><small>Изменения сохраняются в профиле. Для сравнения без сохранения откройте «Прогноз».</small>'
}
function drawGraph(years,rows){
 const available=rows.filter(r=>r.amount!==null),last=rows.at(-1),first=rows[0]
 const delta=first.amount===null?null:Math.round((last.amount-first.amount)*100)/100
 const min=Math.min(...available.map(r=>r.amount)),max=Math.max(...available.map(r=>r.amount))
 const pts=rows.map((r,i)=>[14+i*282/years,max===min?72:130-(r.amount-min)/(max-min)*113,r]).filter(p=>p[2].amount!=null)
 const graph=pts.length<2?'':`<svg role="img" aria-label="Оценка пенсии по годам" viewBox="0 0 310 165" width="100%"><defs><linearGradient id="tintGraph" x2="0" y2="1"><stop stop-color="#418dff" stop-opacity=".35"/><stop offset="1" stop-color="#418dff" stop-opacity="0"/></linearGradient></defs><path d="M14 17H296M14 73H296M14 130H296" fill="none" stroke="var(--border)" stroke-dasharray="4 4"/><path d="M${pts.map(([x,y])=>x+','+y).join(' L')} V139 H${pts[0][0]}Z" fill="url(#tintGraph)"/><polyline points="${pts.map(([x,y])=>x+','+y).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="3"/>${pts.map(([x,y,r],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.5"/>${years<6||i===0||(pts.length-1-i)%2===0&&i>1||i===pts.length-1?`<text x="${x}" y="157" font-size="11" text-anchor="middle" fill="var(--muted)">${r.day.getUTCFullYear()}</text>`:''}`).join('')}</svg>`
 $('trend').innerHTML=`<small>На ${profileDate(last.day)}</small><div class="big">${last.amount===null?'До 20 лет выслуги':money(last.amount)}</div>
 ${delta===null?'':`<span class="badge">${delta>0?'+':''}${money(delta)} в месяц</span>`}
 <div class="segments">${[1,3,5,10].map(n=>`<button aria-pressed="${n===years}" data-range="${n}">${n} ${plural(n,'год','года','лет')}</button>`).join('')}</div>
 ${graph}${line('Выслуга для пенсии',displayDays(last.w))}${last.pct?line('Процент пенсии',last.pct+'%'):''}${line('Надбавка',last.bonus+'%')}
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
