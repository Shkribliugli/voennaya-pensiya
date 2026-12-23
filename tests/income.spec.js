const {test,expect}=require('@playwright/test')
test.beforeEach(async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-19T05:30:10Z'))
 await page.goto('/')
 await expect(page.locator('#incomeHome')).toBeVisible()
})
async function profile(page){
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'ФСБ',kind:'Служба по контракту',start:'2006-01-01',ongoing:true,end:'',factor:'1.5',allowfactor:'1',servicePlace:'Магадан · Магаданская область'}]
  answers={agency:'ФСБ',post:'30000',rank:'10000',coef:'97,34',region:'1'}
  commitW()
  go('home')
 })
}
async function basic(page){
 await page.click('#incomeHome')
 await page.fill('#inc-post','30000')
 await page.fill('#inc-rank','10000')
}
async function pensionState(page){
 return page.evaluate(()=>[localStorage.vp_form11,localStorage.vp_periods,localStorage.vp_history,$('post').value,$('rank').value,$('region').value])
}

test('Вычисление за месяц, состав региональной базы и сверка по листку',async({page})=>{
 await profile(page)
 await expect(page.locator('#incomeHome')).toContainText(/76\s*908,00/)
 await page.click('nav [data-page="quick"]')
 await page.click('#quick .incomeTabs button:nth-child(2)')
 await expect(page.locator('#inc-baseNote')).toContainText('за выслугу 30%')
 await expect(page.locator('#inc-regionNote')).toContainText('×1,7')
 await page.click('#inc-full')
 await page.click('#inc-extra summary')
 await page.selectOption('#inc-grade','20')
 await page.fill('#inc-special','10')
 await page.fill('#inc-premium','25')
 await page.click('#inc-region summary')
 await page.fill('#inc-north','50')
 await expect(page.locator('#inc-gross')).toHaveText(/144\s*200,00/)
 await expect(page.locator('#inc-taxValue')).toHaveText(/18\s*746,00/)
 await expect(page.locator('#inc-net')).toHaveText(/125\s*454,00/)
 await page.click('#inc-details summary')
 await expect(page.locator('#inc-lines')).toContainText(/61\s*000,00\s*₽ × 70%/)
 await page.fill('#inc-paid','120 000')
 await expect(page.locator('#inc-diff')).toContainText(/меньше на 5\s*454/)
 await page.fill('#inc-paid','125454')
 await expect(page.locator('#inc-diff')).toContainText('совпадает')
 await page.fill('#inc-paid','125455,51')
 await expect(page.locator('#inc-diff')).toContainText('больше на 1,51')
})

test('Обе шкалы НДФЛ, годовые границы, вычет и особые условия',async({page})=>{
 const results=await page.evaluate(()=>{
  const pay={month:'2026-12',post:'10000',rank:'0',service:'0',district:'1',taxMode:'actual',pastLocal:'0',pastBase:'0'}
  const tax=params=>income.calculate({...pay,...params}).tax/100
  return [
   ...[0,2395000,4995000,19995000,49995000].map(pastBase=>tax({pastBase})),
   tax({district:'2',pastBase:2600000,pastLocal:4995000}),
   tax({specialTax:true,pastLocal:4995000}),
   tax({month:'2026-01',pastBase:50000000,deduction:2000}),
   tax({post:210000,taxMode:'estimate'}),
   tax({post:210000,deduction:10000,taxMode:'estimate'}),
   tax({post:10005,taxMode:'manual',tax:'1250'})
  ]
 })
 expect(results).toEqual([1300,1400,1650,1900,2100,2900,1400,1040,29700,26000,1250])
})

test('Копейки, премия в двух режимах, районная база и раздельное округление',async({page})=>{
 const result=await page.evaluate(()=>{
  const v={month:'2026-01',post:'30 000,55',rank:'10000',service:'25',district:'1,3',north:'30',grade:'10',secret:'15',special:'20',premium:'25',other:'444,99'}
  const x=income.calculate(v)
  const r=income.calculate({...v,premium:'10000,14',unit:'rub'})
  const total=income.calculate({...v,unit:'rub',premium:'0',other:'0'})
  return [x.items,x.base,x.net===r.net,total.base===r.base, x.gross-total.gross]
 })
 expect(result).toEqual([{post:3000055,rank:1000000,service:1000014,grade:300006,secret:450008,special:600011,district:1905028,north:1905028,premium:1000014,other:44499},6350094,true,true,1044513])
})

test('Выбор ведомства, справочники и документальная выслуга без пенсионного профиля',async({page})=>{
 await page.click('#incomeHome')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await page.selectOption('#inc-agency',{label:'ФСБ'})
 await page.selectOption('#inc-postChoice','0')
 await expect(page.locator('#inc-post')).toHaveValue('24359')
 await page.selectOption('#inc-rankChoice','0')
 await expect(page.locator('#inc-rank')).toHaveValue('7166')
 await page.uncheck('#inc-autoService')
 await page.fill('#inc-years','25')
 await expect(page.locator('#inc-service')).toHaveValue('40')
 await expect(page.locator('#inc-service')).not.toBeEditable()
 await page.fill('#inc-years','')
 await page.fill('#inc-service','15')
 await expect(page.locator('#inc-service')).toBeEditable()
 await expect(page.locator('#inc-save')).toBeEnabled()
 await page.selectOption('#inc-agency','Росгвардия')
 await expect(page.locator('#inc-post')).toHaveValue('')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await page.selectOption('#inc-type','mil')
 await expect(page.locator('#inc-postChoice')).toContainText('стрелкового взвода')
 await page.selectOption('#inc-type','police')
 await expect(page.locator('#inc-postChoice')).toBeHidden()
 await expect(page.locator('#inc-rankChoice')).toContainText('полиции')
 await page.selectOption('#inc-agency','МЧС (ГПС)')
 await page.selectOption('#inc-type','mil')
 await expect(page.locator('#inc-postChoice')).toContainText('спасательного взвода')
 expect(await page.evaluate(()=>[
  income.directory('МВД','').posts.at(-1)[1]===indexed2025(16500),
  income.directory('ФСИН','').posts[8][1]===indexed2025(10500),
  income.directory('ФСБ','').posts.at(-1)[1]===indexed2025(43200),
  income.directory('МЧС (ГПС)','fire').posts[8][1]===indexed2025(10000)
 ])).toEqual([true,true,true,true])
})

test('Поиск места службы и защита от устаревшего коэффициента',async({page})=>{
 await basic(page)
 await page.click('#inc-region summary')
 await page.fill('#inc-place','Магадан')
 await page.locator('#inc-results button').first().click()
 await expect(page.locator('#inc-district')).toHaveValue('1,7')
 await expect(page.locator('#inc-autoPlace')).not.toBeChecked()
 await page.fill('#inc-place','новое')
 await expect(page.locator('#inc-district')).toHaveValue('')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await page.fill('#inc-place','Москва')
 await page.locator('#inc-results button').first().click()
 await expect(page.locator('#inc-district')).toHaveValue('1')
 await expect(page.locator('#inc-net')).toHaveText(/34\s*800,00/)
})

test('Ручные удержания, некорректные данные и расчёт по фактической базе',async({page})=>{
 await basic(page)
 await page.click('#inc-extra summary')
 await page.fill('#inc-secret','66')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await page.fill('#inc-secret','0')
 await page.selectOption('#inc-unit','rub')
 await page.fill('#inc-premium','10000')
 await page.click('#inc-taxes summary')
 await page.selectOption('#inc-taxMode','actual')
 await expect(page.locator('#inc-net')).toHaveCount(0)
 await page.fill('#inc-pastBase','2390000')
 await page.fill('#inc-pastLocal','0')
 await expect(page.locator('#inc-taxValue')).toHaveText(/7\s*300,00/)
 await page.check('#inc-specialTax')
 await expect(page.locator('#inc-taxValue')).toHaveText(/6\s*500,00/)
 await page.selectOption('#inc-taxMode','manual')
 await page.fill('#inc-tax','10000')
 await page.fill('#inc-withheld','60000')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await page.fill('#inc-withheld','1,234')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await page.fill('#inc-withheld','1500,35')
 await expect(page.locator('#inc-net')).toHaveText(/38\s*499,65/)
 await page.reload()
 await expect(page.locator('#incomeHome')).toContainText(/38\s*499,65/)
})

test('Сравнение без записи в профиль и без переноса служебного коэффициента на пенсию',async({page})=>{
 await profile(page)
 const saved=await pensionState(page)
 await page.click('#incomeHome')
 await page.click('#inc-compare summary')
 await page.fill('#inc-altdistrict','1')
 await expect(page.locator('#inc-vs strong').nth(1)).toHaveText(/^0,00/)
 await page.fill('#inc-altpost','31000')
 await expect(page.locator('#inc-vs strong').nth(1)).toHaveText(/^\+1\s*050,30/)
 await page.fill('#inc-altPension','1,5')
 await expect(page.locator('#inc-vs strong').nth(1)).toHaveText(/^\+22\s*581,42/)
 await page.click('#inc-reset')
 await expect(page.locator('#inc-vs')).toBeEmpty()
 expect(await page.evaluate(()=>localStorage.getItem('vp_income'))).toBeNull()
 await page.click('#inc-base summary')
 await page.uncheck('#inc-linked')
 await page.fill('#inc-post','20000')
 await page.click('#inc-save')
 expect(await pensionState(page)).toEqual(saved)
})

test('Месячный архив, повторное сохранение, возврат к расчёту и восстановление копии',async({page})=>{
 page.on('dialog',d=>d.accept())
 await basic(page)
 await page.fill('#inc-paid','34000')
 await page.click('#inc-save')
 await page.selectOption('#inc-month','2026-11')
 await expect(page.locator('#inc-paid')).toHaveValue('')
 await page.fill('#inc-post','20000')
 await page.click('#inc-save')
 await page.click('#inc-save')
 await page.selectOption('#inc-month','2026-12')
 await expect(page.locator('#inc-post')).toHaveValue('30000')
 await expect(page.locator('#inc-paid')).toHaveValue('34000')
 await page.evaluate(()=>go('history'))
 await expect(page.locator('#incomeHistory details')).toHaveCount(2)
 await page.locator('#incomeHistory summary').last().click()
 await page.locator('#incomeHistory details').last().getByText('Открыть расчёт').click()
 await expect(page.locator('#inc-month')).toHaveValue('2026-11')
 await expect(page.locator('#inc-post')).toHaveValue('20000')
 expect(await page.evaluate(()=>{
  const data=backupSnapshot().data
  store('vp_income',null)
  applyBackup(data)
  return [income.valid(data.vp_income),load('vp_income',null).records.map(r=>r.net)]
 })).toEqual([true,[3480000,2610000]])
 await page.evaluate(()=>go('history'))
 await page.locator('#incomeHistory summary').first().click()
 await page.locator('#incomeHistory details').first().getByText('Удалить месяц').click()
 await expect(page.locator('#incomeHistory details')).toHaveCount(1)
})

test('Старый формат копии, отклонение повреждённой записи, раздельные профили',async({page})=>{
 await basic(page)
 await page.click('#inc-save')
 expect(await page.evaluate(()=>{
  const data=backupSnapshot().data
  const damaged=structuredClone(data)
  damaged.vp_income.records[0].lines=[[1,{}]]
  try{applyBackup(damaged);return false}catch{}
  if(load('vp_income',null).records.length!==1)return false
  const old={...data}
  delete old.vp_income
  applyBackup(old)
  const cleared=load('vp_income',null)===null
  applyBackup(data)
  return cleared
 })).toBe(true)
 await page.evaluate(()=>go('settings'))
 await Promise.all([page.waitForEvent('load'),page.selectOption('#profileChoice','1')])
 await expect(page.locator('#incomeHome')).toContainText('Рассчитать на руки')
 await page.evaluate(()=>go('history'))
 await expect(page.locator('#incomeHistory')).toBeHidden()
})

test('Ширина 320 пикселей, длинные значения, обе темы и отсутствие HTML из ввода',async({page})=>{
 await page.setViewportSize({width:320,height:698})
 await basic(page)
 for(const id of ['extra','region','taxes','compare'])await page.click('#inc-'+id+' summary')
 await page.fill('#inc-place','<b>test</b>')
 await page.fill('#inc-district','1.15')
 await expect(page.locator('#inc-regionNote b')).toHaveCount(0)
 await page.fill('#inc-altpost','9000000')
 await page.click('#inc-details summary')
 for(let i=0;i<2;i++){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
  await page.click('#themeToggle')
 }
})

test('Переход в январь сбрасывает НДФЛ с начала года и факт выплаты, история остаётся',async({page})=>{
 await basic(page)
 await page.click('#inc-taxes summary')
 await page.selectOption('#inc-taxMode','actual')
 await page.fill('#inc-pastBase','3000000')
 await page.fill('#inc-pastLocal','0')
 await page.fill('#inc-paid','34000')
 await expect(page.locator('#inc-taxValue')).toHaveText(/6\s*000,00/)
 await page.click('#inc-save')
 await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'))
 await page.evaluate(()=>refreshDay())
 await expect(page.locator('#inc-month')).toHaveValue('2027-01')
 await expect(page.locator('#inc-taxValue')).toHaveText(/5\s*200,00/)
 await expect(page.locator('#inc-paid')).toHaveValue('')
 await page.evaluate(()=>go('history'))
 await expect(page.locator('#incomeHistory summary')).toContainText('Декабрь 2026')
})

test('Защищённая копия сохраняет листок и данные остаются локальными',async({page})=>{
 await basic(page)
 await page.click('#inc-save')
 const check=await page.evaluate(async()=>{
  const snapshot=backupSnapshot()
  const blob=await lockBackup(new TextEncoder().encode(JSON.stringify(snapshot)),'demo-password-554')
  const restored=await unlockBackup(blob,'demo-password-554')
  return [JSON.stringify(blob).includes('vp_income'),restored.data.vp_income.records[0].net,income.valid(restored.data.vp_income)]
 })
 expect(check).toEqual([false,3480000,true])
})

test('ФСБ · разряды без дублей и восстановление прежнего выбора',async({page})=>{
 await page.click('#incomeHome')
 await page.selectOption('#inc-agency','ФСБ')
 const expected=['5 разряд - 22 926 ₽','6 разряд - 24 359 ₽','7 разряд - 25 791 ₽','8 разряд - 27 224 ₽']
 for(const id of ['postChoice','altpostChoice']){
  const options=page.locator('#inc-'+id+' option')
  await expect(options.filter({hasText:'разряд'})).toHaveText(expected)
  await expect(options.filter({hasText:/25\s*791/})).toHaveCount(1)
 }
 await page.selectOption('#inc-postChoice','1')
 await expect(page.locator('#inc-post')).toHaveValue('25791')
 await page.selectOption('#inc-rankChoice','6')
 await page.click('#inc-save')
 const old=await page.evaluate(()=>load('vp_income',null))
 expect(old.draft.guard).toBeUndefined()
 expect(await page.evaluate(data=>income.valid(data),old)).toBe(true)
 await page.reload()
 await page.click('#incomeHome')
 await page.click('#inc-base summary')
 await expect(page.locator('#inc-postChoice option:checked')).toHaveText(expected[2])
 await page.selectOption('#inc-postChoice','22926')
 await expect(page.locator('#inc-post')).toHaveValue('22926')
 await page.click('#inc-compare summary')
 await page.selectOption('#inc-altpostChoice','27224')
 await expect(page.locator('#inc-altpost')).toHaveValue('27224')
 await expect(page.locator('#inc-vs')).toContainText('На руки')
})

test('ФСБ · охрана границы включена в районную базу, достижения и доплата начислены отдельно',async({page})=>{
 const result=await page.evaluate(()=>{
  const input={agency:'ФСБ',month:'2026-11',post:'30000',rank:'10000',service:'20',secret:'10',
   grade:'20',guard:'10',complexity:'28',additional:'5000',district:'1,3',north:'30',premium:'25'}
  const x=income.calculate(input)
  const plain=income.calculate({...input,agency:'Минобороны'})
  const without=income.calculate({...input,guard:'',complexity:'',additional:''})
  const only=income.calculate({...input,specialTax:true})
  const parts=income.calculate({...input,guard:'7,5',special:'2,5'})
  return [x.items.guard,x.items.complexity,x.items.additional,x.items.premium,x.base,x.items.north,x.items.district,
   x.gross,x.tax,x.net,x.previous.common,only.previous.local,plain.gross===without.gross,parts.base]
 })
 expect(result).toEqual([300000,840000,500000,1000000,6000000,1800000,1800000,11940000,1552200,10387800,78400000,114400000,true,6000000])
})

test('Доплата на руки учитывает обе шкалы НДФЛ, остаток вычета и удержания',async({page})=>{
 const result=await page.evaluate(()=>{
  const input={agency:'ФСБ',month:'2026-11',post:30000,rank:10000,service:0,district:1,additional:5000}
  const split=params=>income.calculate({...input,...params}).split
  const actual={taxMode:'actual',pastBase:2358000,pastLocal:4958000}
  return [split({withheld:1000}),split(actual),split({...actual,specialTax:true}),split({deduction:42000}),
   split({taxMode:'manual',tax:5850}),split({withheld:39000}),split({additional:0})]
 })
 expect(result).toEqual([
  {main:3380000,extra:435000,extraTax:65000},
  {main:3480000,extra:429000,extraTax:71000},
  {main:3480000,extra:429000,extraTax:71000},
  {main:4000000,extra:461000,extraTax:39000},
  null,null,null])
})

test('Сверка основной выплаты и итога за месяц с отдельной доплатой',async({page})=>{
 await page.setViewportSize({width:320,height:698})
 await page.click('#incomeHome')
 await page.selectOption('#inc-agency','ФСБ')
 await page.fill('#inc-post','30000')
 await page.fill('#inc-rank','10000')
 await page.fill('#inc-additional','5000')
 await expect(page.locator('#inc-mainNet')).toHaveText(/34\s*800,00/)
 await expect(page.locator('#inc-net')).toHaveText(/39\s*150,00/)
 await expect(page.locator('#inc-total strong')).toHaveText(/34\s*800,00/)
 await expect(page.locator('#inc-total')).toContainText(/4\s*350,00/)
 await page.fill('#inc-paid','34800')
 await expect(page.locator('#inc-diff')).toContainText('Основная выплата совпадает')
 await expect(page.locator('#inc-lines')).not.toContainText('Получено минус')
 await page.fill('#inc-paid','39150')
 await expect(page.locator('#inc-diff')).toContainText('за месяц совпадает')
 await page.click('#inc-save')
 await page.evaluate(()=>go('history'))
 await expect(page.locator('#incomeHistory summary')).toContainText(/39\s*150,00/)
 await expect(page.locator('#incomeHistory')).toContainText('В том числе НДФЛ с доплаты')
 await page.evaluate(()=>go('home'))
 await expect(page.locator('#incomeHome b')).toContainText(/39\s*150,00/)
 await expect(page.locator('#incomeHome small strong')).toContainText(/34\s*800,00/)
 await page.click('#incomeHome')
 await page.fill('#inc-additional','')
 await expect(page.locator('#inc-mainNet')).toHaveCount(0)
 await expect(page.locator('#inc-net')).toHaveText(/34\s*800,00/)
 await expect(page.locator('#inc-total')).not.toContainText('Доплата на руки')
})

test('Ползунки надбавок и точный ручной ввод синхронизированы с черновиком',async({page})=>{
 await page.click('#incomeHome')
 await page.selectOption('#inc-agency','ФСБ')
 await page.fill('#inc-post','30000')
 await page.fill('#inc-rank','10000')
 await page.click('#inc-full')
 await page.click('#inc-extra summary')
 const group=page.locator('#inc-fsb')
 await expect(group.getByRole('slider')).toHaveCount(2)
 await expect(group.getByRole('button')).toHaveCount(0)
 await expect(page.getByLabel('Дополнительная доплата, ₽')).toHaveValue('')
 const guard=group.getByRole('slider',{name:/Охрана/})
 await expect(guard).toHaveValue('0')
 await guard.press('ArrowRight')
 await expect(page.locator('#inc-guard')).toHaveValue('1')
 await expect(page.locator('#inc-gross')).toHaveText(/40\s*300,00/)
 await guard.press('End')
 await expect(page.locator('#inc-guard')).toHaveValue('100')
 await guard.press('Home')
 await expect(page.locator('#inc-guard')).toHaveValue('0')
 await page.fill('#inc-complexity','28,75')
 await expect(page.locator('#inc-complexityRange')).toHaveValue('28.75')
 await page.fill('#inc-additional','1250,50')
 await page.reload()
 await page.click('#incomeHome')
 await page.click('#inc-full')
 await page.click('#inc-extra summary')
 await expect(page.locator('#inc-complexityRange')).toHaveValue('28.75')
 await expect(page.locator('#inc-complexity')).toHaveValue('28,75')
 await expect(page.locator('#inc-additional')).toHaveValue('1250,50')
 await page.fill('#inc-complexity','')
 await expect(page.locator('#inc-complexityRange')).toHaveValue('0')
 await expect(page.locator('#inc-gross')).toHaveText(/41\s*250,50/)
})

test('ФСБ · выбранные выплаты, история, следующий месяц и смена ведомства',async({page})=>{
 await page.setViewportSize({width:320,height:698})
 await page.click('#incomeHome')
 await page.click('#inc-extra summary')
 await expect(page.locator('#inc-fsb')).toBeHidden()
 await page.selectOption('#inc-agency','ФСБ')
 await page.click('#inc-full')
 await page.fill('#inc-post','30000')
 await page.fill('#inc-rank','10000')
 await expect(page.locator('#inc-gross')).toHaveText(/40\s*000,00/)
 await page.fill('#inc-guardRange','10')
 await page.fill('#inc-complexityRange','28')
 await page.fill('#inc-additional','5000')
 await expect(page.locator('#inc-guard')).toHaveValue('10')
 await expect(page.locator('#inc-complexity')).toHaveValue('28')
 await expect(page.locator('#inc-gross')).toHaveText(/56\s*400,00/)
 await page.fill('#inc-guard','')
 await expect(page.locator('#inc-guardRange')).toHaveValue('0')
 await page.fill('#inc-guardRange','10')
 await page.fill('#inc-special','91')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await page.fill('#inc-special','0')
 await page.fill('#inc-complexity','28,5')
 await expect(page.locator('#inc-complexityRange')).toHaveValue('28.5')
 await page.fill('#inc-additional','4150,50')
 await expect(page.locator('#inc-gross')).toHaveText(/55\s*700,50/)
 await page.click('#inc-details summary')
 await expect(page.locator('#inc-lines')).toContainText('Сложность и значимость')
 await expect(page.locator('#inc-lines')).toContainText('Охрана государственной границы')
 await expect(page.locator('#inc-lines')).toContainText('Дополнительная доплата')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await page.click('#inc-save')
 expect(await page.evaluate(()=>{
  const data=backupSnapshot().data
  store('vp_income',null)
  applyBackup(data)
  const v=load('vp_income',null)
  const ok=income.valid(v)
  v.draft.guard={}
  return [ok,income.valid(v)]
 })).toEqual([true,false])
 await page.selectOption('#inc-month','2026-11')
 await expect(page.locator('#inc-additional')).toHaveValue('')
 await expect(page.locator('#inc-complexity')).toHaveValue('28,5')
 await expect(page.locator('#inc-gross')).toHaveText(/51\s*550,00/)
 await page.evaluate(()=>go('history'))
 await page.locator('#incomeHistory summary').first().click()
 await page.locator('#incomeHistory').getByText('Открыть расчёт').click()
 await expect(page.locator('#inc-gross')).toHaveText(/55\s*700,50/)
 await expect(page.locator('#inc-additional')).toHaveValue('4150,50')
 await expect(page.locator('#inc-guardRange')).toHaveValue('10')
 await expect(page.locator('#inc-complexityRange')).toHaveValue('28.5')
 await page.click('#inc-base summary')
 await page.selectOption('#inc-agency','ФСО')
 await page.fill('#inc-post','30000')
 await page.fill('#inc-rank','10000')
 await expect(page.locator('#inc-gross')).toHaveText(/40\s*000,00/)
 await page.selectOption('#inc-agency','ФСБ')
 await expect(page.locator('#inc-guard')).toHaveValue('')
 await expect(page.locator('#inc-guardRange')).toHaveValue('0')
 await expect(page.locator('#inc-complexityRange')).toHaveValue('0')
 await expect(page.locator('#inc-additional')).toHaveValue('')
})
