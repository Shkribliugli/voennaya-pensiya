const {test,expect}=require('@playwright/test')
const fs=require('node:fs/promises')

async function time(page,date){
 const stamp=await page.evaluate(d=>new Date(d+'T12:15:00').getTime(),date)
 await page.clock.setFixedTime(new Date(stamp))
}
async function setProfile(page,period={}){
 await page.evaluate(period=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2007-01-01',end:'',ongoing:true,factor:'1',allowfactor:'1',servicePlace:'Уссурийск',...period}]
  answers={agency:'Минобороны',post:'30000',rank:'10000',coef:'100',region:'1'}
  commitW()
 },period)
}
test.beforeEach(async({page})=>{
 await page.goto('/')
 await time(page,'2026-12-17')
 await page.evaluate(()=>refreshDay())
})

test('Одна дата для цели, процента пенсии и надбавки, корректный файл с сигналом',async({page})=>{
 await setProfile(page)
 await page.click('#homeReminders')
 await expect(page.locator('#reminderEvent')).toHaveValue('2026-12-31')
 await expect(page.locator('#reminderEvent option[value="2026-12-31"]')).toHaveCount(1)
 await expect(page.locator('#reminderPreview')).toContainText('Процент пенсии 50%')
 await expect(page.locator('#reminderPreview')).toContainText('Надбавка к окладам 30%')
 await expect(page.locator('#reminderLead')).toHaveValue('7')
 await expect(page.locator('#reminderLead option[value="30"]')).toHaveCount(0)
 await expect(page.locator('#reminderEnabled')).not.toBeChecked()
 await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true}))
 const download=page.waitForEvent('download')
 await page.click('#exportCalendar')
 const file=await download
 expect(file.suggestedFilename()).toBe('pension-2026-12-31.ics')
 const raw=await fs.readFile(await file.path(),'utf8')
 expect(raw).toMatch(/^BEGIN:VCALENDAR\r\n/)
 expect(raw).toMatch(/END:VCALENDAR\r\n$/)
 expect(raw.match(/BEGIN:VEVENT/g)).toHaveLength(1)
 expect(raw.match(/BEGIN:VALARM/g)).toHaveLength(1)
 expect(raw.split('\r\n').every(l=>Buffer.byteLength(l,'utf8')<=75)).toBe(true)
 expect(raw.replaceAll('\r\n','')).not.toMatch(/[\r\n]/)
 const event=raw.replaceAll('\r\n ','')
 expect(event).toContain('DTSTART:20261231T090000')
 expect(event).toContain('DTEND:20261231T091500')
 expect(event).toContain('TRIGGER:-P7D')
 expect(event).toContain('Надбавка к окладам 30%')
 expect(event).toContain('Процент пенсии 50%')
 expect(event).not.toMatch(/Уссурийск|Минобороны|₽|30.?000|10.?000|26.?000|�/)
 expect(await page.evaluate(()=>readReminders())).toEqual({})
})

test('Подсказка появляется в нужный день, сохраняется до достижения цели и выключается',async({page})=>{
 await setProfile(page)
 await page.click('#homeReminders')
 await page.check('#reminderEnabled')
 await expect(page.locator('#reminderHint')).toContainText('с 24.12.2026 по 31.12.2026')
 await page.click('#closeReminders')
 await expect(page.locator('#homeReminders')).toHaveText('Напоминания · 1')
 await time(page,'2026-12-24')
 await page.reload()
 await expect(page.locator('#homeReminders.due')).toContainText('31.12.2026')
 await time(page,'2026-12-31')
 await page.evaluate(()=>refreshDay())
 await expect(page.locator('#homeReminders.due')).toContainText('Сегодня')
 await page.click('#homeReminders')
 await expect(page.locator('#reminderEnabled')).toBeChecked()
 await expect(page.locator('#exportCalendar')).toBeDisabled()
 await page.uncheck('#reminderEnabled')
 await page.click('#closeReminders')
 await expect(page.locator('#homeReminders.due')).toHaveCount(0)
 expect(await page.evaluate(()=>readReminders())).toEqual({})
})

test('Изменение условий разделяет совпавшие даты и обновляет включённые напоминания',async({page})=>{
 await setProfile(page,{start:'2010-01-01'})
 await page.click('#homeReminders')
 await page.selectOption('#reminderEvent','2029-12-31')
 await page.check('#reminderEnabled')
 await page.selectOption('#reminderLead','30')
 await page.click('#closeReminders')
 await page.evaluate(()=>{
  document.querySelector('.period .factor').value='1.5'
  renderDashboard()
 })
 const state=await page.evaluate(()=>readReminders())
 expect(state['bonus-20']).toEqual({day:'2029-12-31',lead:30})
 expect(state['service-20']).toBeUndefined()
 await expect(page.locator('#homeReminders')).toHaveText('Напоминания · 1')
 await page.evaluate(()=>{$('manualbonus').checked=true;$('bonus').value='25';syncBonus();renderDashboard()})
 await page.click('#homeReminders')
 await expect(page.locator('#reminderEvent')).not.toContainText('Надбавка')
 await expect(page.locator('#reminderEnabled')).not.toBeChecked()
})

test('Учитываются ранние надбавки и собственная цель с командировкой, оклады не нужны',async({page})=>{
 await setProfile(page,{start:'2025-01-01',factor:'1.5',trips:[{start:'2026-03-01',end:'2026-03-31',factor:'3'}]})
 await page.evaluate(()=>{$('rank').value='';store('vp_goal',5);renderDashboard()})
 const target=await page.getAttribute('#goalClock','datetime')
 await page.click('nav [data-page="forecast"]')
 await page.click('#forecastReminders')
 await expect(page.locator('#reminderEvent')).toHaveValue(target)
 await expect(page.locator('#reminderPreview')).toContainText('5 лет выслуги')
 await expect(page.locator('#reminderPreview')).not.toContainText('Процент пенсии')
 await page.selectOption('#reminderEvent','2026-12-31')
 await expect(page.locator('#reminderPreview')).toContainText('Надбавка к окладам 10%')
 await page.selectOption('#reminderLead','1')
 await expect(page.locator('#calendarHint')).toContainText('30.12.2026')
})

test('После 85% доступна следующая надбавка, при закрытой службе новых событий нет',async({page})=>{
 await setProfile(page,{start:'2007-01-01',factor:'2'})
 await page.click('#homeReminders')
 await expect(page.locator('#reminderEvent option')).toHaveCount(2)
 await expect(page.locator('#reminderPreview')).toContainText('Надбавка к окладам 30%')
 await page.click('#closeReminders')
 await setProfile(page,{start:'2007-01-01',end:'2026-12-16',ongoing:false,factor:'2'})
 await expect(page.locator('#homeReminders,#forecastReminders')).toHaveCount(0)
})

test('Отмена системного меню оставляет скачивание и не отмечает событие сохранённым',async({page})=>{
 await page.setViewportSize({width:320,height:680})
 await setProfile(page)
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true})
  Object.defineProperty(navigator,'share',{value:async({files})=>{
   window.shared=files[0].name
   throw new DOMException('Cancel','AbortError')
  },configurable:true})
 })
 await page.click('#homeReminders')
 await page.selectOption('#reminderLead','0')
 await page.click('#exportCalendar')
 expect(await page.evaluate(()=>window.shared)).toBe('pension-2026-12-31.ics')
 await expect(page.locator('#calendarStatus')).toBeEmpty()
 await expect(page.locator('#downloadCalendar')).toBeVisible()
 expect(await page.locator('#reminderDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true)
 const ready=page.waitForEvent('download')
 await page.click('#downloadCalendar')
 const data=await fs.readFile(await (await ready).path(),'utf8')
 expect(data).toContain('TRIGGER:PT0S')
 expect(await page.evaluate(()=>readReminders())).toEqual({})
})

test('Восстановление напоминаний, изоляция профилей и проверка данных копии',async({page})=>{
 await setProfile(page)
 await page.click('#homeReminders')
 await page.check('#reminderEnabled')
 await page.click('#closeReminders')
 const data=await page.evaluate(()=>backupSnapshot().data)
 expect(data.vp_reminders['service-20']).toEqual({day:'2026-12-31',lead:7})
 await page.evaluate(()=>localStorage.setItem('vp_active','1'))
 await page.reload()
 expect(await page.evaluate(()=>readReminders())).toEqual({})
 expect(await page.evaluate(copy=>{
  for(const rules of [[],{'service-20':{day:'2026-02-30',lead:7}},{'bonus-37':{day:'2026-12-31',lead:30}},{'service-20':{day:'2026-12-31',lead:-2}}]){
   try{applyBackup({...copy,vp_reminders:rules});return false}catch{}
  }
  return !load('vp_periods',null)
 },data)).toBe(true)
 await page.evaluate(copy=>applyBackup(copy),data)
 await page.reload()
 await expect(page.locator('#homeReminders')).toHaveText('Напоминания · 1')
 delete data.vp_reminders
 await page.evaluate(copy=>applyBackup(copy),data)
 expect(await page.evaluate(()=>[readReminders(),Object.keys(JSON.parse(localStorage.vp_reminders)).length])).toEqual([{},2])
})

test('После пересчёта выслуги дата переносится, срок напоминания остаётся прежним',async({page})=>{
 await setProfile(page,{start:'2017-01-01'})
 await page.click('#homeReminders')
 await page.check('#reminderEnabled')
 await page.click('#closeReminders')
 await page.evaluate(()=>{
  document.querySelector('.period .factor').value='1.5'
  renderDashboard()
 })
 const when=await page.getAttribute('#goalClock','datetime')
 expect(when).not.toBe('2036-12-31')
 const rules=await page.evaluate(()=>readReminders())
 expect(rules['service-20']).toEqual({day:when,lead:7})
 expect(rules['bonus-20']).toEqual({day:'2036-12-31',lead:7})
 await expect(page.locator('#homeReminders')).toHaveText('Напоминания · 2')
})

test('Сигнал в день события и истечение срока без повторного показа',async({page})=>{
 await setProfile(page)
 await page.click('#homeReminders')
 await page.check('#reminderEnabled')
 await page.click('#closeReminders')
 await time(page,'2026-12-30')
 await page.evaluate(()=>refreshDay())
 await page.click('#homeReminders')
 await expect(page.locator('#calendarHint')).toContainText('Выбранный срок прошёл')
 await expect(page.locator('#calendarHint')).toContainText('31.12.2026 в 09:00')
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true})
  Object.defineProperty(navigator,'share',{value:async({files})=>{window.ics=await files[0].text()},configurable:true})
 })
 await page.click('#exportCalendar')
 await expect(page.locator('#calendarStatus')).toContainText('Проверьте сохранение')
 expect(await page.evaluate(()=>window.ics)).toContain('TRIGGER:PT0S')
 await time(page,'2027-01-01')
 await page.evaluate(()=>refreshDay())
 await expect(page.locator('#reminderDialog')).toHaveCount(0)
 await expect(page.locator('#homeReminders.due')).toHaveCount(0)
 expect(await page.evaluate(()=>readReminders())).toEqual({})
})
