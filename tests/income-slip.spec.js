const {test,expect}=require('@playwright/test')

test.describe.configure({timeout:90000})
test.beforeEach(async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-19T05:30:10Z'))
 await page.goto('/')
 await expect(page.locator('#incomeHome')).toBeVisible()
})

async function openSlip(page){
 await page.click('#incomeHome')
 await expect(page.locator('#inc-slip')).toBeHidden()
 await page.selectOption('#inc-agency','ФСБ')
 await page.fill('#inc-post','30000')
 await page.fill('#inc-rank','10000')
}

test('Оклады из профиля и проценты по листку, независимые от пенсии',async({page})=>{
 const pension=()=>page.evaluate(()=>[localStorage.vp_form11,localStorage.vp_periods,$('region').value])
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'ФСБ',kind:'Служба по контракту',start:'2006-01-01',ongoing:true,end:'',factor:'1',allowfactor:'1',servicePlace:'Магадан · Магаданская область'}]
  answers={agency:'ФСБ',post:'30000',rank:'10000',coef:'97,34',region:'1'}
  commitW()
  go('home')
 })
 const before=await pension()
 await page.click('#incomeHome')
 await expect(page.locator('#inc-simple')).toHaveAttribute('aria-pressed','true')
 await expect(page.locator('#inc-slip-salary')).toContainText(/40\s*000,00/)
 await expect(page.locator('#inc-slip-service')).toHaveValue('30')
 await expect(page.locator('#inc-slip-district')).toHaveValue('1,7')
 await expect(page.locator('#inc-basis-district')).toContainText('70%')
 await page.selectOption('#inc-slip-grade',{label:'1-й класс'})
 await expect(page.locator('#inc-basis-grade')).toContainText('20%')
 for(const [key,value] of Object.entries({service:20,secret:10,guard:10,district:'1,3',north:30,complexity:28,premium:25})){
  await page.fill('#inc-slip-'+key,String(value))
 }
 await page.fill('#inc-additional','5000')
 await expect(page.locator('#inc-slip-base')).toHaveText(/60\s*000,00/)
 await expect(page.locator('#inc-basis-district')).toContainText('30%')
 await expect(page.locator('#inc-sum-district')).toHaveText(/18\s*000,00/)
 await expect(page.locator('#inc-sum-north')).toHaveText(/18\s*000,00/)
 await expect(page.locator('#inc-sum-complexity')).toHaveText(/8\s*400,00/)
 await expect(page.locator('#inc-gross')).toHaveText(/119\s*400,00/)
 await expect(page.locator('#inc-taxValue')).toHaveText(/15\s*522,00/)
 await expect(page.locator('#inc-mainNet')).toHaveText(/99\s*528,00/)
 await expect(page.locator('#inc-net')).toHaveText(/103\s*878,00/)
 await page.click('#inc-full')
 await expect(page.locator('#inc-autoPlace')).not.toBeChecked()
 await expect(page.locator('#inc-district')).toHaveValue('1,3')
 await expect(page.locator('#inc-guardRange')).toHaveValue('10')
 await page.click('#inc-extra summary')
 await page.fill('#inc-guard','7,5')
 await page.click('#inc-simple')
 await expect(page.locator('#inc-slip-guard')).toHaveValue('7,5')
 await page.fill('#inc-slip-special','2,5')
 await expect(page.locator('#inc-mainNet')).toHaveText(/99\s*528,00/)
 expect(await pension()).toEqual(before)
})

test('Несколько выплат, удаление, история, резервная копия и смена месяца',async({page})=>{
 await page.setViewportSize({width:320,height:698})
 await openSlip(page)
 await page.fill('#inc-additional','5000')
 const rows=page.locator('.incPayment')
 await page.click('#inc-addPayment')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await expect(page.locator('#inc-payNote')).toContainText('укажите сумму')
 await expect(page.locator('#inc-slip-salary')).toContainText(/40\s*000,00/)
 await rows.first().locator('[data-payment=name]').fill('<img src=x> Разовая')
 await rows.first().locator('[data-payment=value]').fill('1000')
 await page.click('#inc-addPayment')
 await rows.last().locator('select').selectOption('post')
 await rows.last().locator('[data-payment=value]').fill('10')
 await expect(rows.last().locator('small')).toContainText(/2\s*610,00/)
 await expect(page.locator('#inc-mainNet')).toHaveText(/34\s*800,00/)
 await expect(page.locator('#inc-net')).toHaveText(/42\s*630,00/)
 await rows.last().locator('select').selectOption('salary')
 await expect(page.locator('#inc-net')).toHaveText(/43\s*500,00/)
 await page.click('#inc-addPayment')
 await rows.last().locator('[data-payment=value]').fill('3000')
 await rows.last().locator('button').click()
 await expect(page.locator('#inc-net')).toHaveText(/43\s*500,00/)
 await expect(page.locator('#inc-total img')).toHaveCount(0)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await page.click('#inc-save')
 expect(await page.evaluate(()=>{
  const data=backupSnapshot().data
  store('vp_income',null)
  applyBackup(data)
  const stored=load('vp_income',null)
  const ok=income.valid(stored)
  stored.records[0].input.payments[0].unit='bad'
  return [ok,income.valid(stored)]
 })).toEqual([true,false])
 await page.selectOption('#inc-month','2026-11')
 await expect(rows).toHaveCount(0)
 await expect(page.locator('#inc-net')).toHaveText(/34\s*800,00/)
 await page.evaluate(()=>go('history'))
 await page.locator('#incomeHistory summary').click()
 await expect(page.locator('#incomeHistory')).toContainText('<img src=x> Разовая')
 await expect(page.locator('#incomeHistory img')).toHaveCount(0)
 await page.locator('#incomeHistory').getByText('Открыть расчёт').click()
 await expect(rows).toHaveCount(2)
 await expect(page.locator('#inc-net')).toHaveText(/43\s*500,00/)
 await page.click('#inc-base summary')
 await page.selectOption('#inc-agency','ФСО')
 await expect(page.locator('#inc-separate')).toBeHidden()
 await expect(page.locator('#inc-slip')).toBeHidden()
 await page.selectOption('#inc-agency','ФСБ')
 await expect(rows).toHaveCount(0)
})

test('Проверка процентов и перевод коэффициента в процент',async({page})=>{
 await openSlip(page)
 await page.fill('#inc-slip-district','30')
 await expect(page.locator('#inc-save')).toBeDisabled()
 await expect(page.locator('#inc-basis-district')).toContainText('от 1 до 3')
 await page.fill('#inc-slip-district','1')
 await expect(page.locator('#inc-district')).toHaveValue('1')
 await page.fill('#inc-slip-guard','10')
 await page.fill('#inc-slip-special','95')
 await expect(page.locator('#inc-slip-error')).toContainText('превышают 100%')
 await page.fill('#inc-slip-special','0')
 await expect(page.locator('#inc-save')).toBeEnabled()
 await page.click('#inc-full')
 await page.click('#inc-extra summary')
 await page.selectOption('#inc-unit','rub')
 await page.fill('#inc-premium','2500')
 await page.click('#inc-simple')
 await expect(page.locator('#inc-slip-premium')).toHaveValue('2500')
 await expect(page.locator('#inc-sum-premium')).toHaveText(/2\s*500,00/)
 await expect(page.locator('#inc-gross')).toHaveText(/45\s*500,00/)
})

test('Выплаты проходят порог НДФЛ по порядку и не повторяются в предыдущих месяцах',async({page})=>{
 const result=await page.evaluate(()=>{
  const input={agency:'ФСБ',month:'2026-11',post:30000,rank:10000,service:0,district:1,
   payments:[{unit:'rub',value:'1000',name:''},{unit:'salary',value:'10',name:'Вторая'}]}
  const actual={taxMode:'actual',pastBase:2358000,pastLocal:4958000}
  const calc=params=>income.calculate({...input,...params})
  const manual=calc({taxMode:'manual',tax:6000})
  return [calc(actual).payments.map(p=>[p.tax,p.net]),calc({...actual,specialTax:true}).split,
   calc().previous,manual.net,manual.split,calc({agency:'Минобороны'}).gross]
 })
 expect(result).toEqual([[[13000,87000],[58000,342000]],{main:3480000,extra:429000,extraTax:71000},
  {common:40000000,local:0},3900000,null,4000000])
})
