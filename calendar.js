// В браузере сохраняются только выбранные рубежи, даты и сроки напоминаний.
const reminderLeads=[0,1,7,30]
const isoDay=day=>day.toISOString().slice(0,10)
function validReminders(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false
 return Object.entries(value).every(([key,rule])=>{
  const [kind,years]=key.split('-')
  const n=Number(years)
  if(key!==kind+'-'+n||!(kind==='service'?validGoal(n):kind==='bonus'&&allowanceThresholds.includes(n)))return false
  if(!rule||typeof rule.day!=='string'||!reminderLeads.includes(rule.lead)||Object.keys(rule).length!==2)return false
  try{return !!date(rule.day)}catch{return false}
 })
}
function readReminders(){
 const rules=load('vp_reminders',{})
 return validReminders(rules)?rules:{}
}
function reminderSchedule(plan){
 const rules=readReminders(),start=plan.start,now=isoDay(start.day)
 const auto=supportsAllowance($('agency').value)&&!$('manualbonus').checked&&start.bonusDays!==null
 const pending=plan.thresholds(auto),goal=personalGoal()??automaticGoal(start)
 const byDate=new Map()
 const add=({day,kind,year})=>{
  const key=kind+'-'+year,iso=isoDay(day)
  if(!byDate.has(iso))byDate.set(iso,{day,iso,keys:[],lead:null})
  const event=byDate.get(iso)
  if(event.keys.includes(key))return
  event.keys.push(key)
  if(kind==='service'){
   event.service=year
   event.goal=year===goal
  }else event.bonus=bonusRate(year)
  if(rules[key])event.lead=Math.max(event.lead??0,rules[key].lead)
 }
 if(plan.active){
  pending.forEach(add)
  // Своя цель может быть вне шкалы от 20 до 32 лет.
  if(goal*360>start.w&&(goal<20||goal>32))add({day:plan.goalDate(goal),kind:'service',year:goal})
 }
 let changed=false
 for(const [key,rule] of Object.entries(rules)){
  const [kind,n]=key.split('-'),year=Number(n)
  const days=kind==='service'?start.w:start.bonusDays
  if((kind==='bonus'&&!auto)||!plan.active){
   if(rule.day<now){delete rules[key];changed=true}
   continue
  }
  if(days>=year*360){
   if(rule.day===now)add({day:start.day,kind,year})
   else{delete rules[key];changed=true}
   continue
  }
  const item=pending.find(item=>kind===item.kind&&year===item.year)
  const day=item?.day??plan.goalDate(year)
  if(!item)add({day,kind,year})
  if(rule.day!==isoDay(day)){rule.day=isoDay(day);changed=true}
 }
 if(changed)store('vp_reminders',rules)
 const events=[...byDate.values()].sort((a,b)=>a.day-b.day)
 for(const event of events){
  const years=event.service,bonus=event.bonus
  event.title=years?yearText(years)+' выслуги':'Надбавка '+bonus+'%'
  event.details=[
   years>=20&&years<=32?'Процент пенсии '+pctService(years)+'%':'',
   bonus?'Надбавка к окладам '+bonus+'%':''
  ].filter(Boolean).join(' · ')
  event.days=Math.round((event.day-start.day)/DAY)
  event.due=event.lead!==null&&event.days<=event.lead
 }
 window.vpAndroid?.reminders(events)
 return events
}

function reminderButton(events,place){
 if(!events.length)return ''
 const count=events.filter(e=>e.lead!==null).length,active=events.find(e=>e.due)
 const label=active&&place==='home'?
  `<span><b>${active.days?profileDate(active.day):'Сегодня'} · ${active.title}</b><small>Напоминания${count>1?' · '+count:''}</small></span>`:
  '<span>Напоминания'+(count?' · '+count:'')+'</span>'
 return `<button id="${place}Reminders" class="reminderLink${active?' due':''}" aria-haspopup="dialog" onclick="openReminders()">${icon('bell',19)}${label}${icon('arrow',15)}</button>`
}

// Время без TZID соответствует 09:00 по местному времени календаря (RFC 5545).
function alarmTime(event,lead){
 const day=new Date(+event.day-lead*DAY)
 return new Date(day.getUTCFullYear(),day.getUTCMonth(),day.getUTCDate(),9)
}
function calendarText(value){
 return value.replace(/\\/g,'\\\\').replace(/\r\n|\n|\r/g,'\\n').replace(/[,;]/g,'\\$&')
}
function foldCalendarLine(line){
 // Ограничение относится к байтам UTF-8. Не разрываем кириллицу между строками.
 const encoder=new TextEncoder()
 let out='',length=0
 for(const char of line){
  const size=encoder.encode(char).length
  if(length+size>75){out+='\r\n ';length=1}
  out+=char
  length+=size
 }
 return out
}
function calendarFile(event,lead,now=new Date()){
 const day=event.iso.replace(/-/g,'')
 const title='Военная пенсия · '+event.title
 const body=[event.details,'Ориентировочная дата при продолжении службы в тех же условиях. Сверьте расчёт в приложении.'].filter(Boolean).join('\n')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Voennaya Pensiya//Calendar//RU','CALSCALE:GREGORIAN',
  'BEGIN:VEVENT','UID:vp-'+profileSlot+'-'+day+'@shkribliugli.github.io',
  'DTSTAMP:'+now.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
  'DTSTART:'+day+'T090000','DTEND:'+day+'T091500','TRANSP:TRANSPARENT','CLASS:PRIVATE',
  'SUMMARY:'+calendarText(title),'DESCRIPTION:'+calendarText(body),
  'URL:https://shkribliugli.github.io/voennaya-pensiya/',
  'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:'+(lead?'-P'+lead+'D':'PT0S'),
  'DESCRIPTION:'+calendarText(title),'END:VALARM','END:VEVENT','END:VCALENDAR']
 return new File([lines.map(foldCalendarLine).join('\r\n')+'\r\n'],'pension-'+event.iso+'.ics',{type:'text/calendar'})
}
function downloadCalendar(file){
 const url=URL.createObjectURL(file)
 const link=document.createElement('a')
 link.href=url
 link.download=file.name
 document.body.append(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}

function openReminders(){
 const source=$('home').hidden?'forecastReminders':'homeReminders'
 const plan=servicePlan(periods(),date(today())),events=reminderSchedule(plan)
 if(!events.length){renderDashboard();return}
 const first=events.find(e=>e.due)||events.find(e=>e.lead!==null)||events.find(e=>e.goal)||events[0]
 $('reminderDialog')?.remove()
 const dialog=document.createElement('dialog')
 dialog.id='reminderDialog'
 dialog.setAttribute('aria-labelledby','reminderHeading')
 dialog.innerHTML=`
 <div class="spread"><h2 id="reminderHeading">Напоминания</h2><button class="secondary" id="closeReminders" aria-label="Закрыть">${icon('close',18)}</button></div>
 <label for="reminderEvent">Событие</label>
 <select id="reminderEvent"></select>
 <div id="reminderPreview" aria-live="polite"></div>
 <label for="reminderLead">Когда напомнить</label>
 <select id="reminderLead"></select>
 <label class="checkrow"><input id="reminderEnabled" type="checkbox" role="switch">Показать на главной</label>
 <small id="reminderHint" role="status"></small>
 <button class="full" id="exportCalendar">${icon('cal',20)}Добавить в календарь</button>
 <small id="calendarHint"></small>
 <div id="calendarStatus" role="status"></div>
 <button class="secondary full" id="downloadCalendar" hidden>Скачать файл .ics</button>
 <details><summary>Как сохранить событие?</summary>
 <p>Откройте файл .ics в приложении календаря. На iPhone нажмите «Добавить». На Android выберите календарь и сохраните событие. Если телефон не открывает файл, импортируйте его в календарь на компьютере.</p>
 <p>Проверьте уведомление после импорта. Некоторые календари используют собственные настройки. При изменении прогноза обновите запись в календаре вручную.</p>
 <p>Даты ориентировочные. В файл не входят оклады, сумма пенсии, ведомство и место службы.</p></details>`
 document.body.append(dialog)
 const select=$('reminderEvent'),timing=$('reminderLead'),enabled=$('reminderEnabled')
 const status=$('calendarStatus'),primary=$('exportCalendar'),fallback=$('downloadCalendar')
 let event=first
 function options(){
  select.replaceChildren(...events.map(e=>new Option((e.lead!==null?'● ':'')+profileDate(e.day)+' · '+(e.service?yearText(e.service):e.title),e.iso)))
  select.value=event.iso
 }
 function labels(){
  const lead=Number(timing.value)
  const day=new Date(+event.day-lead*DAY)
  $('reminderHint').textContent=enabled.checked?
   'При открытии приложения '+(lead?'с '+profileDate(day)+' по '+profileDate(event.day):'в день события')+'.':
   'Для уведомления при закрытом приложении сохраните событие в календаре.'
  const now=new Date(),elapsed=alarmTime(event,lead)<=now
  primary.disabled=alarmTime(event,0)<=now
  $('calendarHint').textContent=primary.disabled?'Время события сегодня уже прошло.':
   (elapsed?'Выбранный срок прошёл. ':'')+'Сигнал в календаре '+profileDate(elapsed?event.day:day)+' в 09:00 по местному времени. Подтвердите добавление на устройстве.'
  status.textContent=''
  fallback.hidden=true
 }
 function show(){
  options()
  $('reminderPreview').textContent=[event.goal?'Моя цель':'',event.service?event.title:'',event.details].filter(Boolean).join(' · ')
  const choices=reminderLeads.filter(n=>n===0||n===event.lead||alarmTime(event,n)>new Date())
  timing.replaceChildren(...choices.map(n=>new Option(n===0?'В день события':n===1?'За день':'За '+n+' дней',String(n))))
  timing.value=String(event.lead??(choices.includes(7)?7:choices.includes(1)?1:0))
  enabled.checked=event.lead!==null
  labels()
 }
 function save(){
  const rules=readReminders()
  const lead=enabled.checked?Number(timing.value):null
  for(const key of event.keys){
   if(lead===null)delete rules[key]
   else rules[key]={day:event.iso,lead}
  }
  if(!store('vp_reminders',rules)){show();return}
  event.lead=lead
  options()
  labels()
  const active=reminderSchedule(plan)
  for(const place of ['home','forecast']){
   const button=$(place+'Reminders')
   if(button)button.outerHTML=reminderButton(active,place)
  }
 }
 select.onchange=()=>{event=events.find(e=>e.iso===select.value);show()}
 timing.onchange=()=>enabled.checked?save():labels()
 enabled.onchange=save
 $('closeReminders').onclick=()=>dialog.close()
 dialog.onclose=()=>{dialog.remove();$(source)?.focus({preventScroll:true})}
 async function exportEvent(share){
  const now=new Date(),lead=Number(timing.value)
  if(alarmTime(event,0)<=now){labels();return}
  let downloaded=false
  labels()
  try{
   const file=calendarFile(event,alarmTime(event,lead)>now?lead:0,now)
   if(window.vpAndroid){
    primary.disabled=true
    if(await window.vpAndroid.save(file))status.textContent='Файл сохранён. Откройте его в приложении календаря и подтвердите добавление.'
    return
   }
   if(share&&navigator.share&&navigator.canShare?.({files:[file]})){
    primary.disabled=true
    await navigator.share({files:[file]})
    status.textContent='Проверьте сохранение события и уведомление в календаре.'
    return
   }
   downloadCalendar(file)
   downloaded=true
   status.textContent='Откройте файл .ics в календаре и сохраните событие.'
  }catch(error){
   if(error.name!=='AbortError')status.textContent='Не удалось открыть календарь. Попробуйте скачать файл.'
  }finally{
   primary.disabled=false
   fallback.hidden=downloaded
  }
 }
 primary.onclick=()=>exportEvent(true)
 fallback.onclick=()=>exportEvent(false)
 show()
 window.vpAndroid?.reminderControls(dialog)
 dialog.showModal()
}
