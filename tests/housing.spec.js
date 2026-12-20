const {test,expect}=require('@playwright/test')

test.beforeEach(async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-20T05:30:10Z'))
 await page.goto('/')
})
const open=async page=>{
 await page.click('nav [data-page="quick"]')
 await page.click('#quick .incomeTabs button:nth-child(3)')
}
const select=(page,scheme)=>page.selectOption('#hs-mode',scheme)
const result=page=>page.locator('#hs-total')

async function profile(page){
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'ФСБ',kind:'Служба по контракту',start:'2007-01-01',ongoing:true,end:'',factor:'1.5',allowfactor:'1',
   servicePlace:'Магадан · Магаданская область',trips:[{start:'2012-01-01',end:'2012-02-29',factor:'3'}]}]
  answers={agency:'ФСБ',post:'30000',rank:'10000',coef:'97,34',region:'1,3'}
  commitW()
  go('home')
 })
}

test('Субсидия по календарной службе, повышение и состав семьи',async({page})=>{
 await profile(page)
 await open(page)
 await expect(page.locator('#hs-serviceLine')).toContainText('19 лет 11 месяцев 20 дней')
 await expect(result(page)).toHaveText('9 184 725,00 ₽')
 await page.click('#hs-more')
 await expect(result(page)).toHaveText('11 689 650,00 ₽')
 await page.click('#hs-more')
 await expect(result(page)).toHaveText('15 029 550,00 ₽')
 await expect(page.locator('#hs-growth')).toContainText('31.12.2026')
 await expect(page.locator('#hs-growth')).toContainText('+834 975,00 ₽')
 await page.click('#hs-area summary')
 await page.check('#hs-extra')
 await page.fill('#hs-own','10,50')
 await page.fill('#hs-rent','3.5')
 await page.fill('#hs-sold','1')
 await expect(result(page)).toHaveText('15 029 550,00 ₽')
 await expect(page.locator('#hs-breakdown')).toContainText('−15 м²')
 await page.fill('#hs-own','70')
 await expect(result(page)).toHaveCount(0)
 await expect(page.locator('#hs-result')).toContainText('0 м²')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await expect(page.locator('#hs-growth')).toBeHidden()
 await page.fill('#hs-own','10,50')
 await page.selectOption('#hs-special','retired')
 await expect(result(page)).toHaveText('15 864 525,00 ₽')
 await expect(page.locator('#hs-growth')).toBeHidden()
 await page.selectOption('#hs-special','family')
 await expect(result(page)).toHaveText('18 369 450,00 ₽')
 await expect(page.locator('#hs-service')).toBeHidden()
})

test('Пороги коэффициентов по трём постановлениям, копейки и региональные нормативы',async({page})=>{
 const checks=await page.evaluate(()=>{
  const ages=[9,10,11,12,13,14,15,16,19,20,21,22,23,24,25,40]
  const factors=mode=>ages.map(y=>housing.serviceFactor(mode,y))
  return {
   mil:factors('subsidy'),police:factors('police'),staff:factors('staff'),
   special:[housing.serviceFactor('subsidy',9,'retired'),housing.serviceFactor('subsidy',10,'retired'),housing.serviceFactor('subsidy',null,'family')],
   rates:['2026-06-30','2026-07-01','2026-12-31','2027-01-01'].map(day=>housing.rateFor('subsidy',day)),
   places:['2026-09-30','2026-10-01','2026-12-31','2027-01-01'].map(day=>housing.rateFor('staff',day,'Москва')),
   entries:Object.keys(housingQ42026).length,
   money:[housing.grant(3300,12370000,2375),housing.grant(1,50,1000),housing.grant(1,49,1000)]
  }
 })
 expect(checks).toEqual({
  mil:[null,1850,1850,1850,1850,1850,1850,2250,2250,2375,2450,2525,2600,2675,2750,2750],
  police:[null,1000,1050,1100,1150,1200,1250,1250,1250,1250,1300,1350,1400,1450,1500,1500],
  staff:[null,1000,1050,1100,1150,1200,1250,1250,1250,1300,1350,1400,1450,1500,1500,1500],
  special:[null,2375,2750],rates:[null,123700,123700,null],places:[null,229661,229661,null],entries:94,money:[969498750,1,0]
 })
})

test('Стаж и место службы для ЕСВ, исключения для смешанных периодов и Арктики',async({page})=>{
 const rows=await page.evaluate(()=>{
  const p={agency:'МВД',kind:'Служба в ведомстве',factor:'1.5',start:'2006-01-01',end:'',ongoing:true,servicePlace:'Уссурийск · Приморский край'}
  const earlier={...p,start:'2002-01-01',end:'2002-12-31',ongoing:false}
  const read=items=>{
   const x=housing.profile(items,date(today()))
   return [x.mode,x.region||'',x.days??null,!!x.when]
  }
  return [read([p]),read([{...p,agency:'Росгвардия'}]),read([{...p,agency:'Росгвардия',kind:'Служба по контракту'}]),
   read([{...p,agency:'МЧС (ГПС)',servicePlace:'Ухта · Республика Коми'}]),read([{...earlier,agency:'ФССП'},p]),
   read([{...earlier,agency:'ФСИН',servicePlace:'Кемерово · Кемеровская область'}]),read([earlier,{...p,start:'2002-01-01'}])]
 })
 expect(rows).toEqual([
  ['police','Приморский край',7550,true],['police','Приморский край',7550,true],['subsidy','',7550,true],
  ['staff','',7550,true],['police','Приморский край',null,false],['staff','Кемеровская область - Кузбасс',360,false],
  ['police','Приморский край',null,false]
 ])
})

test('Региональная ЕСВ, сброс коэффициента при смене места и сохранение ввода по программам',async({page})=>{
 await open(page)
 await select(page,'police')
 await page.fill('#hs-years','20')
 await page.selectOption('#hs-region','Приморский край')
 await expect(page.locator('#hs-index')).toContainText('184 478')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await page.fill('#hs-kp','1,2')
 await expect(result(page)).toHaveText('9 131 661,00 ₽')
 await select(page,'staff')
 await expect(page.locator('#hs-kp')).toHaveValue('')
 await expect(page.locator('#hs-sold')).toHaveCount(0)
 await page.fill('#hs-years','20')
 await page.selectOption('#hs-region','Приморский край')
 await page.fill('#hs-kp','1.2')
 await expect(result(page)).toHaveText('9 496 927,44 ₽')
 await page.selectOption('#hs-region','Республика Коми · Арктическая зона')
 await expect(page.locator('#hs-kp')).toHaveValue('')
 await expect(result(page)).toHaveCount(0)
 await expect(page.locator('#hs-index')).toContainText('117 902')
 await page.selectOption('#hs-region','Республика Коми · вне Арктической зоны')
 await expect(page.locator('#hs-index')).toContainText('101 868')
 await select(page,'police')
 await expect(result(page)).toHaveText('9 131 661,00 ₽')
 await page.check('#hs-overridePrice')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await page.fill('#hs-price','100 000')
 await expect(result(page)).toHaveText('4 950 000,00 ₽')
 await page.selectOption('#hs-region','Москва')
 await expect(page.locator('#hs-kp')).toHaveValue('')
 await expect(page.locator('#hs-price')).toHaveValue('')
 await expect(page.locator('#hs-overridePrice')).not.toBeChecked()
})

test('НИС, бюджет и равный платёж без двойного учёта взносов и кредитов',async({page})=>{
 await open(page)
 await select(page,'nis')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await page.fill('#hs-balance','1500000')
 await page.fill('#hs-start','2024-02-29')
 await expect(page.locator('#hs-milestone')).toContainText('28.02.2027')
 await expect(result(page)).toHaveText('1 500 000,00 ₽')
 await page.fill('#hs-start','2026-12-21')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await page.fill('#hs-start','2023-02-01')
 await page.fill('#hs-ownFunds','500000')
 await page.fill('#hs-target','4000000')
 await expect(result(page)).toHaveText('2 000 000,00 ₽')
 await expect(page.locator('#hs-budget')).toContainText('Не хватает')
 await page.check('#hs-estimate')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await page.fill('#hs-rate','6')
 await page.fill('#hs-term','20')
 await expect(page.locator('#hs-monthly')).toContainText('14 328,62 ₽')
 await page.fill('#hs-rate','0')
 await expect(page.locator('#hs-monthly')).toContainText('8 333,33 ₽')
 await page.fill('#hs-target','2000000')
 await expect(page.locator('#hs-loan')).toBeHidden()
 await expect(page.locator('#hs-budget')).toContainText('Покрыто полностью')
 await page.fill('#hs-target','1800000')
 await expect(page.locator('#hs-buyNote')).toContainText('Останется 200 000,00 ₽')
 await page.click('#hs-save')
 const saved=await page.evaluate(()=>load('vp_history',[])[0])
 expect(saved.value).toBe(2000000)
 expect(saved.details['Платёж в месяц']).toBeUndefined()
})

test('Ручной расчёт без профиля и переход на новый период без старых ставок',async({page})=>{
 await page.clock.setFixedTime(new Date('2027-01-02T03:12:34Z'))
 await open(page)
 await expect(page.locator('#hs-save')).toBeDisabled()
 await page.fill('#hs-years','20')
 await expect(page.locator('#hs-price')).toBeVisible()
 await expect(result(page)).toHaveCount(0)
 for(const bad of ['0','5.555','1e6','-420','<script>']){
  await page.fill('#hs-price',bad)
  await expect(page.locator('#hs-save')).toBeDisabled()
 }
 await page.fill('#hs-price','100000')
 await expect(result(page)).toHaveText('7 837 500,00 ₽')
 for(const y of ['','9','3.3','-1','100']){
  await page.fill('#hs-years',y)
  await expect(page.locator('#hs-save')).toBeDisabled()
 }
 await page.selectOption('#hs-special','family')
 await expect(result(page)).toHaveText('9 075 000,00 ₽')
 await page.fill('#hs-family','0')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await select(page,'staff')
 await page.selectOption('#hs-region','Москва')
 await expect(page.locator('#hs-price')).toBeVisible()
 await expect(page.locator('#hs-index')).not.toContainText('229 661')
})

test('В истории и защищённой копии сохраняется сумма жилья, параметры пенсии не меняются',async({page})=>{
 await profile(page)
 const state=()=>page.evaluate(()=>{
  const {vp_history,...profile}=backupSnapshot().data
  return {vp_history,profile}
 })
 const before=await state()
 await open(page)
 await page.check('#hs-override')
 await page.fill('#hs-years','20')
 await expect(page.locator('#hs-growth')).toBeHidden()
 await page.click('#hs-save')
 await expect(page.locator('#hs-save')).toBeDisabled()
 await page.click('#hs-history')
 const after=await state()
 expect(after.profile).toEqual(before.profile)
 expect(after.vp_history.slice(1)).toEqual(before.vp_history)
 expect(after.vp_history[0]).toMatchObject({kind:'housing',value:9694987.5})
 await page.evaluate(async()=>{
  const encoded=new TextEncoder().encode(JSON.stringify(backupSnapshot()))
  const copy=await lockBackup(encoded,'housing-test-500')
  const data=await unlockBackup(copy,'housing-test-500')
  store('vp_history',[])
  applyBackup(data.data)
  go('history')
 })
 await expect(page.locator('#hist h2').first()).toHaveText('Жильё · 9 694 987,50 ₽')
 await page.locator('#hist summary').first().click()
 await expect(page.locator('#hist')).toContainText('20 лет вручную')
})

test('Узкий экран, светлая и тёмная темы, переходы между калькуляторами',async({page})=>{
 await page.setViewportSize({width:320,height:698})
 await open(page)
 for(const theme of ['dark','light']){
  await page.evaluate(t=>setTheme(t),theme)
  for(const mode of ['nis','staff','police','subsidy']){
   await select(page,mode)
   await page.evaluate(()=>document.querySelectorAll('#housing details').forEach(el=>el.open=true))
   if(mode==='nis'){
    const field=await page.locator('#hs-start').boundingBox()
    expect(field.width).toBeGreaterThan(180)
    expect(field.x+field.width).toBeLessThan(320)
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
   await expect(page.locator('nav [data-page="quick"]')).toHaveAttribute('aria-current','page')
  }
 }
 await page.click('#housing .incomeTabs button:nth-child(2)')
 await expect(page.locator('#earnings')).toBeVisible()
 await page.click('#earnings .incomeTabs button:nth-child(3)')
 await expect(page.locator('#housing')).toBeVisible()
 await page.click('#housing .incomeTabs button:first-child')
 await expect(page.locator('#quick')).toBeVisible()
})
