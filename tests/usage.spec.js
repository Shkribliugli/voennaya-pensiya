const {test,expect}=require('@playwright/test')
const key='vp_usage_v1'
const endpoint='https://vp-ingest.lightcob32.chatgpt.site/v1/count'
const allowed='day id fresh monthFirst d7 d30 opens standalone telegram pension service home timeline quick forecast settings history'.split(' ').sort()
const state=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
async function init(page,url='/'){
 const calls=[]
 await page.addInitScript(target=>{
  const original=window.fetch
  window.attempts=[]
  window.fetch=(url,options)=>{
   if(url!==target)return original(url,options)
   window.attempts.push({body:JSON.parse(options.body),credentials:options.credentials,referrerPolicy:options.referrerPolicy})
   return Promise.resolve(new Response(null,{status:window.simulatedFailure?503:204}))
  }
 },endpoint)
 page.on('pageerror',error=>calls.push(error.message))
 await page.goto(url)
 await page.evaluate(()=>go('settings'))
 return calls
}
const flush=page=>page.evaluate(()=>{window.dispatchEvent(new Event('online'));return Promise.resolve()})
const time=(page,s)=>page.clock.setFixedTime(new Date(s))
test('Без согласия нет сетевых запросов, переключатель общий и не входит в копию',async({page})=>{
 const errors=await init(page)
 await expect(page.locator('#usageConsent')).not.toBeChecked()
 await page.evaluate(()=>{go('forecast');go('settings')})
 await flush(page)
 expect(await state(page)).toBeNull()
 expect(await page.evaluate(()=>window.attempts)).toEqual([])
 await page.check('#usageConsent')
 expect(await page.evaluate(()=>JSON.stringify(backupSnapshot()))).not.toContain('vp_usage')
 await page.evaluate(()=>localStorage.setItem('vp_active','1'))
 await page.reload()
 await page.evaluate(()=>go('settings'))
 await expect(page.locator('#usageConsent')).toBeChecked()
 expect((await state(page)).rows[0].opens).toBe(2)
 await page.uncheck('#usageConsent')
 await page.reload()
 await flush(page)
 expect(await state(page)).toBeNull()
 expect(await page.evaluate(()=>window.attempts)).toEqual([])
 expect(errors).toEqual([])
})
test('Счётчики содержат только числа и суточный код, без адресов и значений расчёта',async({page})=>{
 await init(page,'/?utm_source=telegram&q=SecretName')
 await page.evaluate(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}))
 await page.check('#usageConsent')
 await page.evaluate(()=>{
  go('forecast');go('pension')
  const s=JSON.parse(localStorage.vp_usage_v1)
  s.rows[0].post=47319
  localStorage.vp_usage_v1=JSON.stringify(s)
 })
 await page.check('#eligible')
 await page.selectOption('#coefpreset','93.59')
 await page.evaluate(()=>{
  for(const [id,value] of Object.entries({post:'47319',rank:'10000',bonusyears:'20',years:'20',months:'0'}))$(id).value=value
  syncBonus()
 })
 await page.click('#pf [type=submit]')
 await expect(page.locator('#pres .amount').first()).toBeVisible()
 await flush(page)
 const call=await page.evaluate(()=>attempts.at(-1))
 expect(call.credentials).toBe('omit')
 expect(call.referrerPolicy).toBe('no-referrer')
 expect(Object.keys(call.body).sort()).toEqual(allowed)
 expect(call.body).toMatchObject({fresh:1,monthFirst:1,opens:1,standalone:1,telegram:1,pension:1,service:0,forecast:1})
 expect(call.body.id).toMatch(/^[a-f0-9]{32}$/)
 expect(JSON.stringify(call.body)).not.toContain('SecretName')
 expect(Object.values(call.body)).not.toContain(47319)
})
test('Новый день по Москве меняет код, а 7-й и 30-й дни определяются локально',async({page})=>{
 await time(page,'2026-12-31T20:59:50Z')
 await init(page)
 await page.check('#usageConsent')
 const first=(await state(page)).rows[0]
 for(const [stamp,delta,monthFirst] of [['2026-12-31T21:00:10Z',1,1],['2027-01-07T04:00:00Z',7,0],['2027-01-30T08:00:00Z',30,0]]){
  await time(page,stamp)
  await page.evaluate(()=>go('home'))
  const s=await state(page),r=s.rows.at(-1)
  expect(r.id).not.toBe(first.id)
  expect(r).toMatchObject({day:first.day+delta,fresh:0,d7:+(delta===7),d30:+(delta===30),monthFirst})
  if(delta>2)expect(s.rows).toHaveLength(1)
 }
})
test('Сбой доставки не мешает расчёту. Повтор с тем же кодом, отмена очищает очередь',async({page})=>{
 const errors=await init(page)
 await page.evaluate(()=>{window.simulatedFailure=true})
 await page.check('#usageConsent')
 await page.evaluate(()=>{
  startWizard(true)
  wp=[{agency:'ФСБ',kind:'Служба по контракту',start:'2001-01-01',end:'2022-01-01',ongoing:false,factor:'1',allowfactor:'1'}]
  answers={agency:'ФСБ'}
  jumpW(14)
  commitW()
 })
 await flush(page)
 const failed=await state(page)
 expect(failed.rows[0]).toMatchObject({service:1,pension:0,sent:false})
 await page.evaluate(()=>window.simulatedFailure=false)
 await flush(page)
 await expect.poll(async()=>(await state(page)).rows[0].sent).toBe(true)
 expect((await state(page)).rows[0].id).toBe(failed.rows[0].id)
 await page.evaluate(()=>go('settings'))
 await page.uncheck('#usageConsent')
 const before=await page.evaluate(()=>attempts.length)
 await flush(page)
 expect(await state(page)).toBeNull()
 expect(await page.evaluate(()=>attempts.length)).toBe(before)
 expect(errors).toEqual([])
})
test('Повреждённая настройка не включает передачу и не блокирует приложение',async({page})=>{
 await init(page)
 await page.evaluate(()=>localStorage.vp_usage_v1=JSON.stringify({consent:1,first:1,last:1,rows:[{home:1}]}))
 await page.reload()
 await expect(page.locator('#home')).toBeVisible()
 await flush(page)
 expect(await page.evaluate(()=>attempts)).toEqual([])
 await expect(page.locator('#usageConsent')).not.toBeChecked()
})
