const {test,expect}=require('@playwright/test')

test.beforeEach(async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-18T05:30:10Z'))
 await page.goto('/')
})

async function profile(page,params={}){
 await page.evaluate(opts=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:opts.start||'2006-01-01',ongoing:!opts.end,end:opts.end||'',factor:'1',allowfactor:'1'}]
  answers={agency:'Минобороны',post:'30000',rank:'10000',coef:opts.share||'97,34',region:'1'}
  commitW()
  go('home')
 },params)
}
async function archive(page){
 return page.evaluate(()=>[localStorage.vp_history,localStorage.vp_periods])
}
test('Доля уже учтена. В январе повторной прибавки нет',async({page})=>{
 await profile(page)
 await page.click('#homeIndex')
 await expect(page.locator('#indexBefore')).toHaveText(/24\s*333,40/)
 await expect(page.locator('#indexAfter')).toHaveText(/25\s*308,40/)
 await expect(page.locator('#indexDelta')).toHaveText(/\+975,00/)
 await expect(page.locator('.indexApplied')).toContainText('уже учтено')
 await expect(page.locator('#indexApply')).toHaveCount(0)
 await page.click('.indexSources summary')
 await expect(page.locator('.indexSources a')).toHaveCount(3)
 await page.clock.setFixedTime(new Date('2027-01-01T10:00:00Z'))
 await page.evaluate(()=>refreshDay())
 await expect(page.locator('#indexDialog')).toHaveCount(0)
 await page.click('#homeIndex')
 await expect(page.locator('#indexChoice option[value=share]')).toHaveCount(1)
 await expect(page.locator('#indexBody')).toContainText('Повторной прибавки в январе нет')
 await expect(page.locator('#indexApply')).toHaveCount(0)
})

test('Устаревшую долю меняет только кнопка. Периоды и история сохраняются',async({page})=>{
 await profile(page,{share:'93,59'})
 const saved=await archive(page)
 await page.click('#homeIndex')
 await expect(page.locator('#coef')).toHaveValue('93,59')
 await page.click('#indexApply')
 await expect(page.locator('#coef')).toHaveValue('97,34')
 await page.reload()
 await expect(page.locator('#coef')).toHaveValue('97,34')
 expect(await archive(page)).toEqual(saved)
 await page.click('#homeIndex')
 await expect(page.locator('#indexApply')).toHaveCount(0)
})

test('Расширенная форма обновляет результат после пересчёта без периодов профиля',async({page})=>{
 await page.evaluate(()=>go('pension'))
 await page.check('#eligible')
 await page.selectOption('#coefpreset','93.59')
 for (const [id,value] of Object.entries({post:'30000',rank:'10000',bonusyears:'20',years:'20',months:'0'}))
  await page.fill('#'+id,value)
 await page.click('#pf [type=submit]')
 await page.click('#resultIndex')
 await expect(page.locator('#indexDelta')).toHaveText(/\+975,00/)
 await page.click('#indexApply')
 await expect(page.locator('#pres .amount').first()).toHaveText(/25\s*308,40/)
 await page.click('#resultIndex')
 await expect(page.locator('#indexApply')).toHaveCount(0)
})

test('До 20 лет показывается условный прогноз на дату, когда будет достигнут порог',async({page})=>{
 await profile(page,{start:'2010-01-01'})
 await page.click('nav [data-page="forecast"]')
 await page.click('#forecastIndex')
 await expect(page.locator('.indexProfile')).toContainText('Прогноз на 31.12.2029')
 await expect(page.locator('.indexProfile')).toContainText('надбавка 30%')
 await expect(page.locator('#indexDelta')).toHaveText(/\+975,00/)
})

test('Без данных или при завершённой короткой службе не обещаем выплат',async({page})=>{
 for(const withPeriod of [false,true]){
  if(withPeriod)await profile(page,{start:'2010-01-01',end:'2021-12-31'})
  await page.click('nav [data-page="forecast"]')
  await page.click('#forecastIndex')
  await expect(page.locator('#indexDelta')).toHaveCount(0)
  await page.click('#indexEdit')
  await expect(page.locator('#pension')).toBeVisible()
 }
})

test('Минимум, иждивенец, ветеран и обе выплаты по уходу при районном коэффициенте 1,3',async({page})=>{
 const result=await page.evaluate(()=>{
  const person={p:8000,r:2000,b:0,pct:50,c:93.59,k:1.3}
  const floor=indexCompare(person,'base')
  const difference=indexDelta(floor.before.total,floor.after.total)
  $('notWorking').checked=true
  $('dependents').value='1'
  $('veteran').checked=true
  $('care').checked=true
  $('careExtra').value='1234'
  return {difference,base:indexCompare(person,'base'),share:indexCompare(person,'share'),field:$('socialBase').value}
 })
 for(const [which,amount] of [['before',8824.08],['after',9424.12]]){
  const row=result.base[which]
  expect(row.minimum).toBe(amount)
  expect(row.main).toBeCloseTo(amount*1.3,6)
  expect(row.extra).toBeCloseTo(amount*(.32*1.3+.32+1.3)+1234*1.3,6)
 }
 expect(result.share.after.total).toBe(result.share.before.total)
 expect(result.field).toBe('9424,12')
 expect(result.difference).toMatch(/\+780,06/)
})

test('Индивидуальные 100% сохраняются, без доплат выше минимума апрельское изменение даёт 0 ₽',async({page})=>{
 await profile(page,{share:'100'})
 await page.click('#homeIndex')
 await expect(page.locator('#indexBody')).toContainText('Вы указали 100%')
 await expect(page.locator('#indexDelta,#indexApply')).toHaveCount(0)
 await page.selectOption('#indexChoice','base')
 await expect(page.locator('#indexDelta')).toHaveText(/0,00/)
 await expect(page.locator('#indexAfter')).toHaveText(/26\s*000,00/)
 await expect(page.locator('#indexBody')).toContainText('100% по вашему вводу')
 await expect(page.locator('#coef')).toHaveValue('100')
})

test('Изменение окладов на узком экране, суммы с копейками, защита от ошибок и перезаписи',async({page})=>{
 await page.setViewportSize({width:320,height:680})
 await profile(page)
 const saved=await archive(page)
 await page.click('#homeIndex')
 await page.selectOption('#indexChoice','salary')
 await expect(page.locator('#indexDelta')).toHaveCount(0)
 await page.fill('#indexPost','31000')
 await expect(page.locator('#indexDelta')).toHaveText(/\+632,71/)
 await page.fill('#indexPost','29 000,00')
 await expect(page.locator('#indexDelta')).toHaveText(/-632,71/)
 await page.fill('#indexRank','11000.25')
 await expect(page.locator('#indexDelta')).toHaveText(/\+0,16/)
 await page.click('.indexBreakdown summary')
 expect(await page.locator('#indexDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
 await page.fill('#indexRank','3,415')
 await expect(page.locator('#indexDelta')).toHaveCount(0)
 await page.fill('#indexRank','0')
 await page.fill('#indexPost','0')
 await expect(page.locator('#indexComparison')).toContainText('больше нуля')
 await page.click('#indexClose')
 expect(await archive(page)).toEqual(saved)
 await expect(page.locator('#post')).toHaveValue('30000')
 await expect(page.locator('#rank')).toHaveValue('10000')
})

test('Изменения доступны по местной дате вступления в силу',async({page})=>{
 for(const [day,rules] of [['2026-03-31',[]],['2026-04-01',['base']],['2026-09-30',['base']],['2026-10-01',['share','base']]]){
  const local=await page.evaluate(d=>new Date(d+'T12:00:00').getTime(),day)
  await page.clock.setFixedTime(new Date(local))
  await page.evaluate(()=>{refreshDay();go('forecast')})
  await page.click('#forecastIndex')
  expect(await page.locator('#indexChoice option').evaluateAll(options=>options.map(o=>o.value))).toEqual([...rules,'salary'])
  await page.click('#indexClose')
  await expect(page.locator('#indexDialog')).toHaveCount(0)
 }
})
