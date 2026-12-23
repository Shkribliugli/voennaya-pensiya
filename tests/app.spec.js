const { test, expect } = require('@playwright/test')
const fs = require('node:fs/promises')

test.beforeEach(async ({page}) => {
  page.on('dialog', dialog => dialog.accept())
  await page.goto('/')
  await expect(page.locator('#home')).toBeVisible()
})

async function calculate(page) {
  await page.click('nav [data-page="settings"]')
  await page.getByText('Расширенный расчёт пенсии', {exact:true}).click()
  await page.check('#eligible')
  await page.selectOption('#coefpreset','93.59')
  for (const [id,value] of Object.entries({post:'30000',rank:'10000',bonusyears:'20',years:'20',months:'0'}))
    await page.fill('#'+id,value)
  await page.click('#pf [type=submit]')
  await expect(page.locator('#pres .amount').first()).toHaveText(/24\s*333,40/)
}

test('Ставки, предел, смешанный стаж и районный коэффициент', async ({page}) => {
  expect(await page.evaluate(() => [
    [20,21,31,32,40].map(pctService), [25,30].map(pctMixed),
    [1,2,5,10,15,20,25].map(bonusRate), pensionMath(30000,10000,30,50,100,1.2)
  ])).toEqual([[50,53,83,85,85],[50,55],[0,10,15,20,25,30,40],31200])
})

test('Выслуга с учётом последнего дня и льготного множителя', async ({page}) => {
  expect(await page.evaluate(() => {
    const {cal,w} = dashboardStats([{start:'2024-01-01',end:'2024-12-31',factor:'1.5',ongoing:false}],new Date(2025,0,1))
    return [cal,w]
  })).toEqual([360,540])
})

test('Мастер и ширина экрана', async ({page}) => {
  await page.click('#home [onclick="startWizard(false)"]')
  await expect(page.locator('#wiz')).toContainText('Вы сейчас служите')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1)).toBe(true)
})

test('Расчёт и проверка месяцев', async ({page}) => {
  await calculate(page)
  await page.fill('#months','12')
  await page.click('#pf [type=submit]')
  await expect(page.locator('#pres .error')).toContainText('11')
})

test('Сохранение, перезагрузка и удаление истории', async ({page}) => {
  await calculate(page)
  await page.click('#pres button[onclick="saveResult()"]')
  await page.reload()
  await page.click('nav [data-page="settings"]')
  await page.getByText('Резервные копии и история',{exact:true}).click()
  await expect(page.locator('#hist h2')).toHaveText(/24\s*333,40/)
  await page.click('#hist button')
  await expect(page.locator('#hist .card')).toHaveCount(0)
})

test('Экспорт и восстановление формы и истории', async ({page}) => {
  await calculate(page)
  await page.click('#pres button[onclick="saveResult()"]')
  await page.evaluate(() => go('history'))
  const pending = page.waitForEvent('download')
  await page.evaluate(() => exportBackup())
  const path = await (await pending).path()
  const backup = JSON.parse(await fs.readFile(path,'utf8'))
  expect(backup.data.vp_history[0].value).toBeCloseTo(24333.4)
  await page.evaluate(() => localStorage.clear())
  const reload = page.waitForEvent('load')
  await page.locator('input[type=file]').first().setInputFiles({name:'copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))})
  await reload
  await expect(page.locator('#post')).toHaveValue('30000')
  expect(await page.evaluate(() => load('vp_history',[]))).toEqual(backup.data.vp_history)
})

test('Поиск по названию и региону', async ({page}) => {
  await page.evaluate(() => {go('wizard'); jumpW(11)})
  await page.fill('#wa','Вл')
  await expect(page.locator('#territoryResults')).toBeEmpty()
  await page.fill('#wa','Кипарисово Надёждинский район Приморский край')
  await expect(page.locator('#territoryResults button').first()).toHaveText(/^Кипарисово · Надеждинский · Приморский край/,{timeout:15000})
  await page.fill('#wa','ВЛАДИВОСТОК примор')
  await expect(page.locator('#territoryResults button').first()).toHaveText(/^Владивосток · Приморский край/)
  await page.locator('#territoryResults button').filter({hasText:/Владивосток/i}).first().click()
  await expect(page.locator('#wiz summary').first()).toContainText('Владивосток · коэффициент 1,2')
  expect(await page.evaluate(()=>answers.region)).toBe('1,2')
  await page.locator('#wiz summary').first().click()
  await page.getByText('Указать другой коэффициент').click()
  await page.fill('#wa','1,5')
  await page.evaluate(()=>nextW())
  expect(await page.evaluate(()=>answers.region)).toBe('1,5')
  await page.evaluate(()=>backW())
  await page.fill('#wa','Посьет')
  await page.locator('#territoryResults button').first().click()
  expect(await page.evaluate(()=>answers.region)).toBe('1,3')
  await page.evaluate(()=>backW())
  await page.fill('#wa','Хасан Хасанский')
  await page.locator('#territoryResults button').first().click()
  await expect(page.locator('#wa')).toHaveValue('')
  await page.getByText('Считать без повышения',{exact:true}).click()
  expect(await page.evaluate(()=>answers.region)).toBe('')
})

async function checkOfflineApp(page) {
  await calculate(page)
  await page.evaluate(() => {go('wizard');jumpW(11)})
  await page.fill('#wa','Владивосток')
  await expect(page.locator('#territoryResults button').first()).toHaveText(/^Владивосток · Приморский край/,{timeout:15000})
}

test('Повторное открытие и расчёт без сети', async ({page,context,browserName}) => {
  if (browserName !== 'webkit') {
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    // A worker can activate before the initial document is controlled.
    await page.reload()
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await checkRefill(page)
    await context.setOffline(true)
    await page.reload()
    await checkOfflineApp(page)
    return
  }
  // A separate origin lets us shut down the server without affecting parallel tests.
  const {spawn} = require('node:child_process')
  const {once} = require('node:events')
  let port
  const server = spawn('python3',['tests/server.py','0'], {stdio:['ignore','pipe','inherit']})
  try {
    const lines = require('node:readline').createInterface({input:server.stdout})
    const {value} = await lines[Symbol.asyncIterator]().next()
    port = Number(value)
    expect(port).toBeGreaterThan(0)
    await page.goto('https://127.0.0.1:'+port+'/')
    await page.waitForFunction(() => !!navigator.serviceWorker?.controller,null,{timeout:12000})
    await checkRefill(page)
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const stopped = once(server,'exit')
      server.kill()
      await stopped
    }
  }
  await page.goto('https://127.0.0.1:'+port+'/?offline=1')
  await checkOfflineApp(page)
})

test('Смешанный стаж: граница 12 лет 6 месяцев', async ({page}) => {
  await calculate(page)
  await page.selectOption('#mode','mixed')
  await page.selectOption('#reason','yes')
  for (const [id,value] of Object.entries({age:'45',total:'30',milyears:'12',milmonths:'5'}))
    await page.fill('#'+id,value)
  await page.click('#pf [type=submit]')
  await expect(page.locator('#pres .error')).toContainText('смешанного стажа')
  await page.fill('#milmonths','6')
  await page.click('#pf [type=submit]')
  await expect(page.locator('#pres .amount').first()).toHaveText(/26\s*766,74/)
})

test('Отклонение неверной копии без потери данных', async ({page}) => {
  await calculate(page)
  await page.evaluate(() => go('history'))
  const before = await page.evaluate(() => localStorage.vp_form11)
  expect(before).toContain('30000')
  const dialog = page.waitForEvent('dialog')
  await page.locator('input[type=file]').first().setInputFiles({
    name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')
  })
  expect((await dialog).message()).toContain('Неподдерживаемый формат')
  expect(await page.evaluate(() => localStorage.vp_form11)).toBe(before)
})

test('Остаток выслуги переносится в форму и историю', async ({page}) => {
  await calculate(page)
  await page.evaluate(() => {
    $('periods').replaceChildren()
    addPeriod({start:'2001-01-01',end:'2021-02-07',factor:'1',ongoing:false,
      agency:'Минобороны',allowfactor:'1'})
    transfer()
  })
  await expect(page.locator('#days')).toHaveValue('7')
  await page.fill('#bonusyears','20')
  await page.click('#pf [type=submit]')
  expect(await page.evaluate(() => last.details['Пенсионная выслуга'])).toContain('7 дней')
  await page.reload()
  await expect(page.locator('#days')).toHaveValue('7')
})

test('Доплаты, прогноз и ограничения для работающих', async ({page}) => {
  await page.clock.setFixedTime(new Date('2026-07-01T12:00:00Z'))
  await page.reload()
  await calculate(page)
  await expect(page.locator('#socialBase')).toHaveValue('9424,12')
  await expect(page.locator('#dependents')).toBeDisabled()
  await page.check('#notWorking')
  await page.selectOption('#dependents','2')
  await page.check('#veteran')
  await page.check('#care')
  await page.fill('#region','1,5')
  await page.click('#pf [type=submit]')
  const expected=24333.4*1.5+9424.12*(1.64*1.5+0.32)
  expect(await page.evaluate(()=>last.value)).toBeCloseTo(expected)
  await expect(page.locator('#pres')).toContainText('64% × 1.5')
  await expect(page.locator('#pres')).toContainText('Ветеран боевых действий')
  await expect(page.locator('#pres .line').filter({hasText:'20 лет · 50%'})).toContainText(
    await page.evaluate(v=>money(v),expected))
  await page.uncheck('#notWorking')
  await expect(page.locator('#dependents')).toHaveValue('0')
  await expect(page.locator('#dependents')).toBeDisabled()
  await page.evaluate(()=>{go('wizard');jumpW(24)})
  for (const id of ["wvet", "veteran"]) await expect(page.locator("#"+id).locator("..")).toHaveText(/Являетесь ли вы ветераном боевых действий/)
  for (const id of ["wcare", "care"]) await expect(page.locator("#"+id).locator("..")).toContainText("Вам уже исполнилось 80 лет")
  await expect(page.locator('#wdep')).toBeDisabled()
  await page.check('#wnot')
  await page.selectOption('#wdep','1')
  await page.uncheck('#wnot')
  await expect(page.locator('#wdep')).toHaveValue('0')
  expect(await page.evaluate(()=>['2026-03-31','2026-04-01','2027-04-01'].map(verifiedBase))).toEqual(['','9424,12',''])
})

test('Канал Telegram в настройках', async ({page}) => {
  await page.click('nav [data-page="settings"]')
  const link = page.getByRole('link', {name:/Новости и обратная связь в Telegram/})
  await expect(link).toBeVisible()
  await expect(link.locator('svg')).toBeVisible()
  await expect(link).toHaveAttribute('href','https://t.me/voennaya_pensiya')
  await expect(link).toHaveAttribute('target','_blank')
})

test('Переключатели и нажатие по подписи', async ({page}) => {
  await page.evaluate(()=>{go('wizard');jumpW(24)})
  for (const id of ['wnot','wvet','wcare']) {
    const box = page.locator('#'+id)
    const label = box.locator('..')
    expect((await box.boundingBox()).height).toBeCloseTo(30, 2)
    expect((await box.boundingBox()).width).toBeCloseTo(50, 2)
    await expect(box).toHaveAttribute("role","switch")
    expect((await label.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await label.click()
    await expect(box).toBeChecked()
    await box.press("Space")
    await expect(box).not.toBeChecked()
  }
})

test('Коэффициент учитывает район и исключения из общих правил', async ({page}) => {
  const values = await page.evaluate(()=>[
    'Владивосток · Приморский край','Посьет · Хасанский · Приморский край',
    'Лесной · Свердловская область','Лесной · Ирбитский · Свердловская область',
    'Островной · Мурманская область','Туманный · Кольский · Мурманская область',
    'Мурманск · Мурманская область','Норильск · Красноярский край',
    'Москва','Никольское · Алеутский · Камчатский край','Петропавловск-Камчатский · Камчатский край',
    'Хасан · Хасанский · Приморский край','Неизвестный регион'
  ].map(label=>districtRates[localPoint(label)]??null))
  expect(values).toEqual([1.2,1.3,1.2,1.15,1.8,1.7,1.4,1.8,1,2,1.6,null,null])
})

test('Выбранный районный коэффициент попадает в расчёт и сохраняется',async ({page})=>{
  await page.evaluate(()=>{
    only=false
    wp=[{start:'2001-01-01',end:'2020-12-31',kind:'Служба по контракту',agency:'Минобороны',factor:'1',allowfactor:'1',ongoing:false}]
    answers={agency:'Минобороны',post:'30000',rank:'10000',coef:'93.59'}
    go('wizard')
    jumpW(11)
  })
  await page.fill('#wa','Владивосток')
  await page.locator('#territoryResults button').first().click()
  await expect(page.locator('#wnot')).toBeVisible()
  await page.getByText('Рассчитать →',{exact:true}).click()
  await expect(page.locator('#wiz .amount')).toContainText(/29\s*200,08/)
  await page.getByText('Сохранить данные',{exact:true}).click()
  await page.reload()
  await expect(page.locator('#region')).toHaveValue('1,2')
  expect(await page.evaluate(()=>load('vp_history',[])[0].value)).toBeCloseTo(29200.08)
})

test('Срочная служба и контракт в разных ведомствах', async ({page})=>{
  await page.evaluate(()=>go('service'))
  const rows=page.locator('.period')
  for(const [i,kind,agency,start,end] of [
    [0,'Срочная служба','МВД','2000-01-01','2000-12-31'],
    [1,'Служба по контракту','Минобороны','2001-01-01','2019-12-31']
  ]){
    if(i)await page.getByText('＋ Добавить период службы',{exact:true}).click()
    const row=rows.nth(i)
    await row.locator('.kind').selectOption(kind)
    await row.locator('.agency').selectOption(agency)
    await row.locator('.start').fill(start)
    await row.locator('.end').fill(end)
    await row.locator('.allowfactor').selectOption('1')
  }
  await page.reload()
  await page.evaluate(()=>go('service'))
  await expect(rows.first().locator('.agency')).toHaveValue('МВД')
  await expect(rows.last().locator('.agency')).toHaveValue('Минобороны')
  await page.locator('#service .actions button').first().click()
  await expect(page.locator('#sres h1')).toHaveText('20 лет')
  await expect(page.locator('#sres')).not.toContainText('Надбавка (Минобороны)')
  await page.getByText('Перенести в калькулятор пенсии',{exact:true}).click()
  await expect(page.locator('#years')).toHaveValue('20')
  await expect(page.locator('#manualbonus')).toBeChecked()
  await page.evaluate(()=>{startWizard(true);chooseW('no')})
  await expect(page.locator('.wperiod').first()).toContainText('МВД')
  await expect(page.locator('.wperiod').last()).toContainText('Минобороны')
})

test('Обычная служба в другом ведомстве засчитывается месяц за месяц',async ({page})=>{
  await page.evaluate(()=>{startWizard(true);chooseW('no');editW(0)})
  await page.getByRole('button',{name:'Срочная служба',exact:true}).click()
  await page.locator('#wiz [data-v="Росгвардия"]').click()
  await page.evaluate(()=>{draft.start='2018-01-01';draft.end='2018-12-31';draft.ongoing=false;jumpW(6)})
  await page.locator('#wiz [data-v="normal"]').click()
  await expect(page.locator('.wperiod')).toBeVisible()
  expect(await page.evaluate(()=>wp[0])).toMatchObject({agency:'Росгвардия',factor:'1',allowfactor:''})
})

test('Профиль сравнивает календарные даты и учитывает льготную выслугу', async ({page})=>{
  const result=await page.evaluate(()=>{
    const now=date('2026-12-31')
    const period={start:'2012-01-01',ongoing:true,factor:'1.5',agency:'Минобороны',allowfactor:'1'}
    const plan=servicePlan([period],now)
    const pay={p:30000,r:10000,b:25,c:100,k:1,auto:true}
    const later=scenario(plan.at(addMonths(now,60)),pay)
    return [plan.start.w,plan.start.pct,plan.next.toISOString().slice(0,10),later.pct,later.bonus,later.amount]
  })
  expect(result).toEqual([8100,56,'2027-04-30',80,30,41600])
})

test('Порог 20 лет, предел 85% и завершённая служба',async ({page})=>{
  expect(await page.evaluate(()=>{
    const p={start:'2026-01-01',ongoing:true,factor:'1',agency:'МВД',allowfactor:'1'}
    const now=date('2026-01-02')
    const early=servicePlan([p],now)
    const late=servicePlan([p],date('2057-12-31'))
    const closed=servicePlan([{...p,ongoing:false,end:'2026-01-01'}],now)
    return [early.start.pct,early.threshold.toISOString().slice(0,10),early.maximum.toISOString().slice(0,10),
      late.start.pct,late.next,closed.active,closed.next,early.start.bonusDays]
  })).toEqual([null,'2045-12-31','2057-12-31',85,null,false,null,null])
})

test('Сравнение переезда не изменяет профиль',async({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-12T05:00:00Z'))
  await calculate(page)
  await page.evaluate(()=>{
    $('periods').replaceChildren()
    addPeriod({start:'2006-01-01',ongoing:true,factor:'1',allowfactor:'1',agency:'Минобороны'})
    savePeriods()
    go('home')
  })
  await expect(page.locator('.scenario')).toHaveCount(6)
  await expect(page.locator('.profile-value')).toContainText(/24\s*333,40/)
 await page.click('nav [data-page="forecast"]')
  await page.getByText('Что изменится при переезде?',{exact:true}).click()
  await page.fill('#moveRate','1,2')
  await expect(page.locator('#moveEstimate')).toContainText(/29\s*200,08/)
  await expect(page.locator('#region')).toHaveValue('1')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
  await page.reload()
  await expect(page.locator('.scenario')).toHaveCount(6)
})

test('Год службы не завершается на день раньше в декабре',async({page})=>{
  expect(await page.evaluate(()=>{
    const ps=[{start:'2006-01-01',factor:'1',ongoing:true}]
    return ['2025-12-30','2025-12-31','2026-01-01'].map(d=>servicePlan(ps,date(d)).start.pct)
  })).toEqual([null,50,50])
})

test('Место службы учитывает вид службы, дату, район и ведомство',async({page})=>{
  expect(await page.evaluate(()=>{
    const p={agency:'Минобороны',kind:'Служба по контракту',start:'2010-01-01',end:'2014-12-31'}
    const city='Владивосток · Приморский край'
    const staff={...p,kind:'Служба в ведомстве',agency:'МВД'}
    return [
      serviceRule(p,city).factor,serviceRule({...p,kind:'Срочная служба'},city).factor,
      serviceRule(p,'Арка · Охотский · Хабаровский край').factor,
      serviceRule(p,'Хабаровск · Хабаровский край').factor,
      serviceRule(staff,city).hint.includes('01.01.2012'),
      serviceRule({...staff,start:'2012-01-01'},city).factor,
      serviceRule(p,'Москва').factor??null
    ]
  })).toEqual(['1.5','1','2','1.5',true,'1.5',null])
})

test('Мастер сохраняет место службы без изменения места жительства',async({page})=>{
  await page.evaluate(()=>{
    startWizard(true)
    answers.home='Москва'
    answers.region='1'
    draft={agency:'Минобороны',kind:'Служба по контракту',start:'2010-01-01',end:'2010-12-31',ongoing:false}
    jumpW(6)
  })
  await page.click('#wiz [data-v=north]')
  await page.fill('#wiz .placeQuery','Владивосток')
  const match=page.locator('#wiz .placeResults button').first()
  await expect(match).toContainText('Месяц за полтора',{timeout:15000})
  await match.click()
  await expect(page.locator('.wperiod')).toContainText('Надбавка · по календарю')
  await expect(page.locator('.wperiod')).toContainText('Владивосток')
  expect(await page.evaluate(()=>[answers.home,answers.region,wp[0].factor,wp[0].allowfactor])).toEqual(['Москва','1','1.5','1'])
  await page.evaluate(()=>commitW())
  await page.reload()
  expect(await page.evaluate(()=>periods()[0].servicePlace)).toContain('Владивосток')
})

test('Расширенный расчёт сбрасывает льготу при смене вида службы',async({page})=>{
  await page.evaluate(()=>go('service'))
  const row=page.locator('.period').first()
  await row.locator('.agency').selectOption('Минобороны')
  await row.locator('.start').fill('2010-01-01')
  await row.locator('.end').fill('2010-12-31')
  await row.locator('.placePick summary').click()
  await row.locator('.placeQuery').fill('Магадан')
  await row.locator('.placeResults button').first().click({timeout:15000})
  await expect(row.locator('.factor-choice')).toHaveValue('2')
  await row.locator('.kind').selectOption('Срочная служба')
  await expect(row.locator('.factor-choice')).toHaveValue('1')
  expect(await page.evaluate(()=>periods()[0].factor)).toBe('1')
})

test('При отсутствии правила остаётся ручной зачёт',async({page})=>{
  await page.evaluate(()=>{
    startWizard(true)
    draft={agency:'Минобороны',kind:'Служба по контракту',start:'2010-01-01',end:'2010-12-31',ongoing:false}
    jumpW(6)
    chooseW('north')
  })
  await page.fill('#wiz .placeQuery','Москва')
  await expect(page.locator('#wiz .placeResults button').first()).toBeDisabled({timeout:15000})
  await page.getByText('Выбрать зачёт вручную').click()
  await page.locator('#wiz [data-v="1"]').click()
  await expect(page.locator('.wperiod')).toBeVisible()
  expect(await page.evaluate(()=>wp[0].factor)).toBe('1')
})

test('Прогноз объединяет события одной даты и учитывает надбавку один раз',async ({page})=>{
 const result=await page.evaluate(()=>{
  const common={agency:'Минобороны',factor:'1',allowfactor:'1'}
  const plan=servicePlan([{...common,start:'2013-01-01',end:'2014-01-01'},
    {...common,start:'2014-04-19',ongoing:true,factor:'1.5',allowfactor:'1.5'}],date('2026-12-12'))
  const pay={p:30000,r:10000,b:25,c:100,k:1,auto:true}
  const el=document.createElement('div')
  el.innerHTML=milestones(plan,pay)
  return [plan.start.cal,plan.start.w,plan.at(date('2026-12-17')).pct,
   scenario(plan.at(plan.next),pay).amount,Array.from(el.querySelectorAll('h3'),h=>h.textContent),el.textContent]
 })
 expect(result.slice(0,5)).toEqual([4915,7192,null,26000,['18.12.2026','18.12.2034']])
 expect(result[5]).toContain('с 25% до 30%')
 expect(result[5]).toContain('85% учитываемого')
 expect(result[5]).toContain('32 полных года пенсионной выслуги')
})

test('Профиль обновляет автоматическую надбавку и сохраняет ручную',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-18T05:00:00Z'))
 await calculate(page)
 await page.evaluate(()=>{
  $('periods').replaceChildren()
  addPeriod({agency:'Минобороны',start:'2013-01-01',end:'2014-01-01',factor:'1',allowfactor:'1'})
  addPeriod({agency:'Минобороны',start:'2014-04-19',ongoing:true,factor:'1.5',allowfactor:'1'})
  go('home')
 })
 await expect(page.locator('.profile')).toContainText('Надбавка по периодам20%')
 await expect(page.locator('.profile-value')).toContainText(/22\s*461,60/)
 await expect(page.locator('.comparison progress')).toHaveCount(6)
 expect(await page.evaluate(()=>allowanceStats())).toBe(4921)
 await page.evaluate(()=>{document.querySelector('.allowfactor').value='';renderDashboard()})
 await expect(page.locator('.profile-value')).toContainText('20 лет')
 await expect(page.locator('.comparison progress')).toHaveCount(0)
 await page.evaluate(()=>{$('manualbonus').checked=true;$('bonus').value='25';syncBonus();renderDashboard()})
 await expect(page.locator('.profile')).toContainText('Надбавка вручную25%')
 await expect(page.locator('.profile-value')).toContainText(/23\s*397,50/)
})

test('Календарный зачёт предлагается автоматически и его можно отменить',async({page})=>{
 await page.evaluate(()=>{startWizard(true);draft={agency:'Минобороны',kind:'Служба по контракту',start:'2018-01-01',end:'2018-12-31',ongoing:false};jumpW(6)})
 await page.locator('#wiz [data-v="normal"]').click()
 expect(await page.evaluate(()=>wp[0].allowfactor)).toBe('1')
 await page.locator('.wperiod summary').click()
 await page.getByText('Уточнить стаж для надбавки').click()
 await expect(page.locator('#wiz')).toContainText('№ 1074')
 await page.locator('#wiz [data-v="?"]').click()
 expect(await page.evaluate(()=>wp[0].allowfactor)).toBe('')
})

test('Справочники МВД, ФСИН и МЧС не смешивают оклады',async({page})=>{
 await page.evaluate(()=>go('pension'))
 await page.selectOption('#agency','МВД')
 await page.selectOption('#rankselect','14331')
 await page.selectOption('#tariff','12897')
 await expect(page.locator('#post')).toHaveValue('12897')
 await expect(page.locator('#rank')).toHaveValue('14331')
 await expect(page.locator('#tariff option:checked')).toContainText('Полицейский')
 await page.reload()
 await page.evaluate(()=>go('pension'))
 await expect(page.locator('#rankselect option:checked')).toContainText('Лейтенант')
 await expect(page.locator('#tariff')).toHaveValue('12897')
 await page.selectOption('#agency','ФСИН')
 await expect(page.locator('#rank')).toHaveValue('')
 await expect(page.locator('#post')).toHaveValue('')
 await page.selectOption('#tariff','12897')
 await expect(page.locator('#tariff option:checked')).toContainText('Младший инспектор')
 await page.selectOption('#agency','МЧС (ГПС)')
 await page.selectOption('#payType','fire')
 await page.selectOption('#tariff','12897')
 await expect(page.locator('#tariff option:checked')).toContainText('Пожарный')
 await page.fill('#post','16000')
 await expect(page.locator('#tariff')).toHaveValue('')
 await page.selectOption('#payType','mil')
 await expect(page.locator('#tariff')).toBeHidden()
 await expect(page.locator('#post')).toHaveValue('')
 await expect(page.locator('#rankselect')).toContainText('матрос')
})

test('Росгвардия разделяет виды службы, без оклада по аналогии',async({page})=>{
 await page.evaluate(()=>go('pension'))
 await page.selectOption('#agency','Росгвардия')
 await page.selectOption('#payType','mil')
 await page.selectOption('#rankselect','14331')
 await expect(page.locator('#rank')).toHaveValue('14331')
 await page.selectOption('#payType','police')
 await page.selectOption('#rankselect','manual0')
 await expect(page.locator('#rank')).toHaveValue('')
 await page.fill('#rank','17000')
 await expect(page.locator('#rankselect option:checked')).toContainText('Рядовой полиции')
 await page.selectOption('#agency','Минобороны')
 await expect(page.locator('#tariff option')).toHaveCount(51)
 await expect(page.locator('#rankselect option')).toHaveCount(21)
})

test('Пошаговый режим сверяет оклады ФПС до продолжения',async({page})=>{
 await page.evaluate(()=>{startWizard(false);jumpW(23)})
 await page.locator('#wiz [data-v="МЧС (ГПС)"]').click()
 await page.locator('#wiz [data-v="fire"]').click()
 await page.selectOption('#wa','14331')
 await page.evaluate(()=>nextW())
 await page.selectOption('#wa','12897')
 await page.evaluate(()=>nextW())
 await expect(page.locator('#wr')).toHaveValue('14331')
 await expect(page.locator('#wa')).toHaveValue('12897')
 await expect(page.locator('#wiz')).toContainText('01.10.2025')
})

test('ФСБ и ФСО используют отдельные должности и общие воинские звания',async({page})=>{
 await page.evaluate(()=>go('pension'))
 await page.selectOption('#agency','ФСБ')
 await page.selectOption('#rankselect','14331')
 await page.selectOption('#tariff','24359')
 await expect(page.locator('#tariff option:checked')).toHaveText('6 разряд - 24 359 ₽')
 await expect(page.locator('#post')).toHaveValue('24359')
 await page.selectOption('#tariff','25791')
 await expect(page.locator('#tariff option[value="25791"]')).toHaveCount(1)
 await expect(page.locator('#tariff option:checked')).toHaveText('7 разряд - 25 791 ₽')
 await expect(page.locator('#tariff')).not.toContainText('Радиотехник')
 await expect(page.locator('#post')).toHaveValue('25791')
 await page.selectOption('#agency','ФСО')
 await expect(page.locator('#post')).toHaveValue('')
 await expect(page.locator('#tariff')).not.toContainText('Радиотехник')
 await page.selectOption('#tariff','45562')
 await expect(page.locator('#tariff option:checked')).toContainText('Офицер охраны')
 await expect(page.locator('#post')).toHaveValue('45562')
 await page.evaluate(()=>{startWizard(true);editW(0);jumpW(20)})
 await expect(page.locator('#wiz [data-v="ФСО"]')).toBeVisible()
})

test('ФССП не применяет повторно повышения 2018 и 2019 годов',async({page})=>{
 await page.evaluate(()=>go('pension'))
 await page.selectOption('#agency','ФССП')
 await expect(page.locator('#rankselect option')).toHaveCount(18)
 await expect(page.locator('#rankselect')).not.toContainText('Рядовой')
 await page.selectOption('#rankselect','14331')
 await expect(page.locator('#rankselect option:checked')).toContainText('Лейтенант внутренней службы')
 await expect(page.locator('#rank')).toHaveValue('14331')
 await page.selectOption('#tariff','manualPost0')
 await expect(page.locator('#post')).toHaveValue('')
 await page.fill('#post','28000')
 await page.reload()
 await page.evaluate(()=>go('pension'))
 await expect(page.locator('#post')).toHaveValue('28000')
 await expect(page.locator('#tariff option:checked')).toContainText('Судебный пристав-исполнитель')
})

test('Пошаговый расчёт ФССП переносит название должности и ручную сумму',async({page})=>{
 await page.evaluate(()=>{startWizard(false);jumpW(23)})
 await page.locator('#wiz [data-v="ФССП"]').click()
 await page.selectOption('#wa','8601')
 await page.evaluate(()=>nextW())
 await page.selectOption('#wa','manualPost2')
 await page.evaluate(()=>nextW())
 await expect(page.locator('#wr')).toHaveValue('8601')
 await expect(page.locator('#wa')).toHaveValue('')
 await page.fill('#wa','27000')
 await page.evaluate(()=>{nextW();wp=[{agency:'ФССП',kind:'Служба в ведомстве',start:'2020-01-01',end:'2021-01-01',factor:'1',allowfactor:'',ongoing:false}];commitW()})
 await expect(page.locator('#tariff option:checked')).toContainText('Дознаватель')
 await expect(page.locator('#post')).toHaveValue('27000')
})

test('Северный порог по календарным месяцам без округления вверх',async({page})=>{
 expect(await page.evaluate(()=>[[179,0],[180,0],[0,239],[0,240],[144,47],[144,48]].map(pair=>northThreshold(...pair)))).toEqual([false,true,false,true,false,true])
})

test('Переезд разделяет сохранение и предел 1,5, не меняя профиль',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-12T05:00:00Z'))
 await calculate(page)
 await page.evaluate(()=>{
  $('region').value='1,8'
  $('periods').replaceChildren()
  addPeriod({start:'2006-01-01',ongoing:true,factor:'1',allowfactor:'1',agency:'Минобороны'})
  go('home')
 })
 await page.click('nav [data-page="forecast"]')
 await page.getByText('Что изменится при переезде?',{exact:true}).click()
 await page.fill('#movePlace','Москва')
 await page.locator('#movePlaces button').first().click()
 await expect(page.locator('#moveRate')).toHaveValue('1')
 const out=page.locator('#moveEstimate')
 await expect(out).toContainText(/24\s*333,40/)
 await page.selectOption('#moveMode','last')
 await page.fill('#farYears','12')
 await page.fill('#equalYears','4')
 await page.fill('#lastNorthRate','1,8')
 await expect(out).toContainText('×1,5')
 await expect(out).toContainText(/36\s*500,10/)
 await page.fill('#moveRate','1,7')
 await expect(out).toContainText('×1,7')
 await page.fill('#moveRate','1')
 await page.selectOption('#moveMode','keep')
 await expect(out).toContainText('×1')
 await page.check('#keepConfirmed')
 await expect(out).toContainText('без изменений')
 await page.fill('#equalYears','3')
 await expect(out).not.toContainText('без изменений')
 await page.fill('#equalYears','10')
 await expect(out).toBeEmpty()
 await expect(page.locator('#northCheck')).toContainText('превышает')
 await page.selectOption('#moveMode','local')
 await page.fill('#movePlace','Другой')
 await expect(out).toBeEmpty()
 await expect(page.locator('#moveRate')).toHaveValue('')
 await expect(page.locator('#region')).toHaveValue('1,8')
})

test('Уссурийск: пенсионная льгота не определяет надбавку к окладам',async({page})=>{
 await page.evaluate(()=>{
  startWizard(false)
  answers.agency='Минобороны'
  draft={agency:'Минобороны',kind:'Служба по контракту',start:'2010-01-01',end:'2010-12-31',ongoing:false,servicePlace:'Уссурийск · Приморский край',factor:'1.5'}
  jumpW(7)
 })
 const wiz=page.locator('#wiz')
 await expect(wiz).toContainText('18 месяцев для пенсии и 12 месяцев для надбавки')
 await expect(wiz.locator('[data-v="1.5"]')).toBeHidden()
 await wiz.getByText('Не знаю - укажу процент позже').click()
 expect(await page.evaluate(()=>[wp[0].factor,wp[0].allowfactor])).toEqual(['1.5',''])
 await page.evaluate(()=>afterRegion())
 await expect(wiz).toContainText('Если указано 20%, введите 20')
 await page.fill('#wa','20')
 await page.evaluate(()=>nextW())
 expect(await page.evaluate(()=>answers.bonus)).toBe('20')
})

test('Уссурийск: сразу к периодам и автоматический процент по календарю',async({page})=>{
 await page.evaluate(()=>{
  startWizard(false)
  answers.agency='Минобороны'
  draft={agency:'Минобороны',kind:'Служба по контракту',start:'2001-01-01',end:'2014-12-31',ongoing:false}
  jumpW(25)
 })
 await page.fill('#wiz .placeQuery','Уссурийск')
 const place=page.locator('#wiz .placeResults button').filter({hasText:'Приморский край'}).first()
 await expect(place).toBeEnabled({timeout:15000})
 await place.click()
 expect(await page.evaluate(()=>[wz,wp[0].factor,wp[0].allowfactor])).toEqual([1,'1.5','1'])
 await page.evaluate(()=>afterRegion())
 await expect(page.locator('#wiz')).toContainText('Надбавка за выслугу по периодам20%')
 await page.evaluate(()=>{backW();adjustAllowance(0)})
 await page.locator('#wiz summary').click()
 await page.locator('#wiz [data-v="1.5"]').click()
 await page.evaluate(()=>{editW(0);jumpW(6);chooseW('normal')})
 expect(await page.evaluate(()=>[wp[0].factor,wp[0].allowfactor])).toEqual(['1','1.5'])
})

test('История службы на узком экране скрывает действия до нажатия',async({page})=>{
 await page.setViewportSize({width:320,height:740})
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2011-05-30',end:'2017-05-30',factor:'1.5',allowfactor:'1',servicePlace:'Уссурийск · Приморский край'}]
  jumpW(1)
 })
 const card=page.locator('.wperiod')
 await expect(card).toContainText('Выслуга ×1,5')
 await expect(card.locator('button').first()).toBeHidden()
 await card.getByLabel('Действия с периодом 1').click()
 await expect(card.getByText('Изменить период')).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await card.getByText('Удалить период').click()
 await expect(card).toHaveCount(0)
})

test('Срочная служба в Минобороны и два контракта ФСБ с перерывом',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.clock.setFixedTime(new Date('2026-12-14T05:00:00Z'))
 await page.evaluate(()=>{
  const contract={agency:'ФСБ',kind:'Служба по контракту',factor:'1.5',servicePlace:'Уссурийск · Приморский край',allowfactor:''}
  store('vp_periods',[
   {agency:'Минобороны',kind:'Срочная служба',start:'2009-10-10',end:'2010-10-10',factor:'1',allowfactor:'1'},
   {...contract,start:'2011-05-30',end:'2017-05-30'},
   {...contract,start:'2020-04-20',ongoing:true,end:''}
  ])
 })
 await page.reload()
 await page.evaluate(()=>{startWizard(false);jumpW(1)})
 await expect(page.locator('.periodFacts').filter({hasText:'по календарю'})).toHaveCount(3)
 const back=await page.locator('.wtop button').boundingBox()
 const progress=await page.locator('.wprogress').boundingBox()
 expect(progress.y-back.y-back.height).toBeGreaterThanOrEqual(11)
 const go=page.locator('.historyActions button').last()
 const rect=await go.boundingBox()
 expect(rect.y+rect.height).toBeLessThanOrEqual((await page.locator('nav').boundingBox()).y)
 await go.click()
 await page.locator('#wiz [data-v="ФСБ"]').click()
 await page.evaluate(()=>afterRegion())
 await expect(page.locator('#wiz')).toContainText('Надбавка за выслугу по периодам20%')
 expect(await page.evaluate(()=>restoreAllowance({...wp[1],allowfactor:'',allowanceUnknown:true}).allowfactor)).toBe('')
})

test('Прогноз ФСБ в рублях сохраняется после перезапуска до 20 лет выслуги',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-14T05:00:00Z'))
 await page.evaluate(()=>{
  startWizard(false)
  const contract={agency:'ФСБ',kind:'Служба по контракту',factor:'1.5',allowfactor:'1'}
  wp=[{agency:'Минобороны',kind:'Срочная служба',start:'2009-10-10',end:'2010-10-10',factor:'1',allowfactor:'1'},
   {...contract,start:'2011-05-30',end:'2017-05-30'},
   {...contract,start:'2020-04-20',ongoing:true,end:''}]
  answers={agency:'ФСБ',rank:'10000',post:'30000',coef:'100',region:'1'}
  commitW()
 })
 for(const reload of [false,true]){
  if(reload)await page.reload()
  await expect(page.locator('#eligible')).not.toBeChecked()
  await expect(page.locator('.profile')).toContainText('Предварительная оценка')
  await expect(page.locator('.profile-value')).toContainText('19 лет 11 месяцев 25 дней')
  await expect(page.locator('.scenario div:nth-child(2) b')).toHaveText(['До 20 лет','25 440,00 ₽','28 000,00 ₽','31 000,00 ₽','32 500,00 ₽','35 500,00 ₽'])
 }
 await page.click('nav [data-page="forecast"]')
 await expect(page.locator('#exitDate')).toHaveValue('2026-12-18')
 await expect(page.locator('#exitResult')).toContainText('24 000,00')
 await expect(page.locator('#dashboard')).toContainText('Перерыв с 11.10.2010')
 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844})
  const field=await page.locator('#exitDate').boundingBox()
  const buttons=await page.locator('.quickDates').boundingBox()
  const label=await page.locator('#exitResult small').boundingBox()
  expect(Math.abs(field.x-buttons.x)).toBeLessThan(2)
  expect(Math.abs(field.width-buttons.width)).toBeLessThan(2)
  expect(label.y-buttons.y-buttons.height).toBeGreaterThanOrEqual(10)
 }
 await page.locator('#exitDate').fill('2026-12-17')
 await expect(page.locator('#exitResult')).toContainText('Не хватает')
 await page.locator('#exitSlider').press('ArrowRight')
 await expect(page.locator('#exitDate')).toHaveValue('2026-12-18')
 await page.evaluate(()=>{$('bonus').value='';renderDashboard()})
 await expect(page.locator('.comparison progress')).toHaveCount(5)
 await page.evaluate(()=>{$('rank').value='';renderDashboard()})
 await expect(page.locator('.comparison progress')).toHaveCount(0)
 await expect(page.locator('#dashboard')).toContainText('Проверьте оклады')
})

test('Доля довольствия по дате и сохранение ручного выбора',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-14T05:00:00Z'))
 await page.reload()
 expect(await page.evaluate(()=>['2026-09-30','2026-10-01'].map(defaultShare))).toEqual(['93.59','97.34'])
 await expect(page.locator('#coef')).toHaveValue('97,34')
 await calculate(page)
 await page.reload()
 await expect(page.locator('#coef')).toHaveValue('93,59')
 await page.evaluate(()=>useCurrentShare())
 await page.reload()
 await expect(page.locator('#coef')).toHaveValue('97,34')
})

test('Отчёт о пенсии скачивается как PDF',async({page})=>{
 await calculate(page)
 const download=page.waitForEvent('download',{timeout:10000})
 await page.evaluate(()=>printResult('pension'))
 const data=await fs.readFile(await (await download).path())
 expect(data.subarray(0,5).toString()).toBe('%PDF-')
 expect(data.subarray(-20).toString()).toContain('%%EOF')
 // Встроенный шрифт и текст формулы должны содержать знак умножения U+00D7.
 const pdf=data.toString('latin1')
 expect(pdf).toContain('<00d7> <00d7>')
 expect(pdf).toContain('002000d70020')
})

test('После выгрузки копии напоминание скрывается на 30 дней',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-14T05:00:00Z'))
 const download=page.waitForEvent('download')
 await page.evaluate(()=>exportBackup())
 await download
 await page.reload()
 expect(await page.evaluate(()=>backupPrompt())).toBe('')
 await page.clock.setFixedTime(new Date('2027-01-13T05:00:00Z'))
 expect(await page.evaluate(()=>backupPrompt())).toContain('Скачать копию')
})

test('Оклад радиста, техника и инструктора в мастере ФСБ',async({page})=>{
 await page.evaluate(()=>{startWizard(false);answers.agency='ФСБ';jumpW(9)})
 await expect(page.locator('#wa option[value="24359"]')).toHaveText('6 разряд - 24 359 ₽')
 await page.selectOption('#wa','24359')
 await page.evaluate(()=>nextW())
 expect(await page.evaluate(()=>answers.post)).toBe('24359')
})

test('Сохранённое место проживания позволяет сразу продолжить расчёт',async({page})=>{
 const home='Покровка · Октябрьский · Приморский край'
 await page.evaluate(label=>{
  startWizard(false)
  answers.home=label
  answers.localPoint=localPoint(label)
  answers.region=''
  jumpW(11)
 },home)
 await page.reload()
 await page.evaluate(()=>{startWizard(false);jumpW(11)})
 const next=page.locator('#savedResidence button')
 await expect(page.locator('#wa')).toHaveValue(home)
 await next.click()
 expect(await page.evaluate(()=>wz)).toBe(12)
 await page.fill('#wa','1,3')
 await page.evaluate(()=>{nextW();backW();backW()})
 await expect(page.locator('#savedResidence')).toContainText('1,3')
 await next.click()
 expect(await page.evaluate(()=>[15,24].includes(wz))).toBe(true)
 await page.evaluate(()=>backW())
 await expect(next).toBeVisible()
 await page.fill('#wa','Владивосток')
 await expect(next).toHaveCount(0)
 await page.locator('#territoryResults button').first().click()
 expect(await page.evaluate(()=>answers.region)).toBe('1,2')
})

test('Разряд зависит от ведомства, оклад подставляется отдельно',async({page})=>{
 await page.evaluate(()=>go('pension'))
 for(const [agency,grade,pay] of [['Минобороны','6 разряд','22926'],['Минобороны','7 разряд','24359'],
  ['ФСБ','5 разряд','22926'],['ФСБ','6 разряд','24359'],['ФСБ','7 разряд','25791'],['ФСБ','8 разряд','27224']]){
  await page.selectOption('#agency',agency)
  await expect(page.locator('#postTitle')).toHaveText('Разряд')
  await page.selectOption('#tariff',pay)
  await expect(page.locator('#tariff option:checked')).toHaveText(grade+' - '+pay.slice(0,2)+' '+pay.slice(2)+' ₽')
  await expect(page.locator('#post')).toHaveValue(pay)
 }
})

test('Справочная дата не меняет выбранную долю',async({page})=>{
 const original=await page.inputValue('#coef')
 await page.locator('#basis summary').click()
 for(const [day,share,base] of [['2026-03-31','93,59%','Уточните'],['2026-04-01','93,59%','9 424,12'],['2026-10-01','97,34%','9 424,12'],['2027-04-01','97,34%','Уточните'],['2028-01-01','Уточните','Уточните']]){
  await page.fill('#basisDate',day)
  await expect(page.locator('#basisValues')).toContainText(share)
  await expect(page.locator('#basisValues')).toContainText(base)
 }
 await expect(page.locator('#coef')).toHaveValue(original)
})

test('Уход по ст. 45.1 учитывается один раз, с районным коэффициентом',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-14T05:00:00Z'))
 await page.reload()
 await calculate(page)
 await expect(page.locator('#careExtra')).toBeHidden()
 await page.check('#care')
 await page.fill('#careExtra','1400,50')
 await page.fill('#region','1,3')
 await page.click('#pf [type=submit]')
 expect(await page.evaluate(()=>last.value)).toBeCloseTo((24333.4+9424.12+1400.5)*1.3)
 await expect(page.locator('#pres')).toContainText('ст. 45.1')
 await page.reload()
 await page.evaluate(()=>{startWizard(false);jumpW(24)})
 await expect(page.locator('#wCareExtra')).toHaveValue('1400,50')
 await page.uncheck('#wcare')
 await expect(page.locator('#wCareExtra')).toHaveValue('')
 await page.evaluate(()=>nextW())
 expect(await page.evaluate(()=>extraTotal(1.3))).toBe(0)
})

test('Территориальные исключения и подтверждение для Приморья',async({page})=>{
 expect(await page.evaluate(()=>['Кангалассы · Якутск · Республика Саха (Якутия)','Гари · Гаринский · Свердловская область','Покровка · Октябрьский · Приморский край'].map(localPoint))).toEqual([5,9,null])
 await page.evaluate(()=>{startWizard(false);choosePlace('Покровка · Октябрьский · Приморский край',null)})
 await page.locator('#primoryeChoices summary').click()
 await page.locator('#primoryeChoices button').first().click()
 expect(await page.evaluate(()=>answers.region)).toBe('1,3')
})

test('Пороги выслуги и отдельные месяцы для надбавки',async({page})=>{
 expect(await page.evaluate(()=>[19,20,21,31,32].map(y=>{
  const day=date(y+2000+'-12-31')
  const s=servicePlan([{agency:'Минобороны',kind:'Служба по контракту',start:'2001-01-01',ongoing:true,factor:'1',allowfactor:'1'}],day).start
  return [s.pct,bonusRate(Math.floor(s.bonusDays/360))]
 }))).toEqual([[null,25],[50,30],[53,30],[83,40],[85,40]])
})

async function openEstimate(page){
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2001-01-01',end:'2020-12-31',factor:'1',allowfactor:'1',ongoing:false}]
  answers={agency:'Минобороны',post:'30000',rank:'10000',coef:'100',region:'1'}
  jumpW(14)
 })
 await expect(page.locator('#wiz .amount')).toContainText('26 000,00')
}
test('Из результата можно изменить оклады, доплаты и разряд без повторных вопросов',async({page})=>{
 await page.setViewportSize({width:320,height:740})
 await openEstimate(page)
 await page.click('[data-edit="10"]')
 await page.fill('#wa','40000')
 await page.click('#wiz [onclick="nextW()"]')
 await expect(page.locator('#wiz .amount')).toContainText('32 500,00')
 await page.click('[data-edit="24"]')
 await page.check('#wvet')
 await page.click('#wiz [onclick="nextW()"]')
 await expect(page.locator('#wiz .amount')).toContainText('35 515,72')
 await page.click('[data-edit="9"]')
 await page.selectOption('#wa','24359')
 await page.click('#wiz [onclick="nextW()"]')
 await expect(page.locator('#wiz .amount')).toContainText('25 349,07')
 await expect(page.locator('[data-edit="9"]')).toContainText('7 разряд · 24 359 ₽')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
})
test('Отмена смены ведомства и редактирования периодов восстанавливает расчёт',async({page})=>{
 await openEstimate(page)
 await page.click('[data-edit="23"]')
 await page.click('#wiz [data-v="ФСБ"]')
 await page.reload()
 await page.evaluate(()=>startWizard(false))
 await page.click('.cancelEdit')
 await expect(page.locator('[data-edit="23"]')).toContainText('Минобороны')
 await page.click('[data-edit="1"]')
 await page.evaluate(()=>removeW(0))
 await page.click('.cancelEdit')
 await expect(page.locator('#wiz .amount')).toContainText('26 000,00')
 await page.click('[data-edit="11"]')
 await page.fill('#wa','Владивосток')
 await page.locator('#territoryResults button').first().click()
 await expect(page.locator('#wiz .amount')).toContainText('31 200,00')
})
test('Повторный расчёт сохраняет ручные оклады',async({page})=>{
 await openEstimate(page)
 await page.evaluate(()=>{startWizard(false);jumpW(23)})
 await expect(page.locator('#keepPay')).toContainText('40 000,00')
 await page.click('#keepPay')
 expect(await page.evaluate(()=>wz)).toBe(11)
 await page.evaluate(()=>backW())
 await page.click('#wiz [data-v="Минобороны"]')
 await page.evaluate(()=>{nextW();nextW()})
 await expect(page.locator('#wr')).toHaveValue('10000')
 await expect(page.locator('#wa')).toHaveValue('30000')
})

async function openAlternative(page){
 await page.clock.setFixedTime(new Date('2026-12-31T05:00:00Z'))
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2007-01-01',ongoing:true,end:'',factor:'1',allowfactor:'1'}]
  answers={agency:'Минобороны',rank:'10000',post:'30000',coef:'100',region:'1'}
  commitW()
 })
 await page.click('nav [data-page="forecast"]')
 await page.click('#alternative summary')
 await expect(page.locator('#altDelta')).toHaveText('Суммы равны')
}
test('Сравнение дат и окладов без перезаписи профиля',async({page})=>{
 await openAlternative(page)
 const saved=await page.evaluate(()=>JSON.stringify(localStorage))
 await page.click('#altYear')
 await expect(page.locator('#altDate')).toHaveValue('2027-12-31')
 await expect(page.locator('#altDelta')).toHaveText('+1 560,00 ₽')
 await page.fill('#altPost','40000')
 await expect(page.locator('#altDelta')).toHaveText('+8 450,00 ₽')
 await expect(page.locator('#altResult')).toContainText('+6 890,00 ₽')
 await page.selectOption('#altPostChoice','24359')
 await page.selectOption('#altRankChoice','14331')
 await expect(page.locator('#altPost')).toHaveValue('24359')
 await expect(page.locator('#altRank')).toHaveValue('14331')
 await page.click('.altButtons button:first-child')
 await expect(page.locator('#altDelta')).toHaveText(/[-−]851,50\s*₽/)
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved)
 await page.click('#alternative button.full')
 await expect(page.locator('#altDelta')).toHaveText('Суммы равны')
 await expect(page.locator('#altPost')).toHaveValue('30000')
})
test('Сравнение на телефоне и неполные данные',async({page})=>{
 await page.setViewportSize({width:320,height:740})
 await openAlternative(page)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 await page.fill('#altPost','')
 await expect(page.locator('#altDelta')).toHaveCount(0)
 await page.fill('#altPost','31000,50')
 await expect(page.locator('#altDelta')).toHaveText('+650,33 ₽')
 await page.fill('#altDate','2026-12-30')
 await expect(page.locator('#altDelta')).toHaveCount(0)
 await page.fill('#altDate','2027-12-31')
 await page.fill('#exitDate','2027-12-31')
 await expect(page.locator('#altDelta')).toHaveText('+689,34 ₽')
})
test('Сравнение с льготной выслугой, районным коэффициентом и доплатами',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-14T05:00:00Z'))
 await page.reload()
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'ФСБ',kind:'Служба по контракту',start:'2014-01-01',ongoing:true,end:'',factor:'1.5',allowfactor:'1'}]
  answers={agency:'ФСБ',rank:'10000',post:'30000',coef:'100',region:'1,3'}
  $('veteran').checked=true
  commitW()
 })
 await page.click('nav [data-page="forecast"]')
 await page.click('#alternative summary')
 await expect(page.locator('#altPostChoice option[value="24359"]')).toHaveText('6 разряд - 24 359 ₽')
 await page.fill('#altDate','2026-12-14')
 await expect(page.locator('#altResult')).toContainText('20 лет')
 await page.fill('#altDate','2027-12-31')
 await expect(page.locator('.altRow b').last()).toHaveText('36 087,72 ₽')
 await page.fill('#exitDate','2026-12-14')
 await expect(page.locator('#altDelta')).toHaveCount(0)
})

test('Защищённая копия, неверный пароль и перенос на чистое устройство',async({page})=>{
 await calculate(page)
 await page.click('#pres button[onclick="saveResult()"]')
 await page.evaluate(()=>go('history'))
 const password='sample-secret-190'
 await page.click('#secureExport')
 await page.fill('#backupPassword',password)
 await page.fill('#repeatPassword','mistake')
 await page.click('#passwordSubmit')
 await expect(page.locator('#passwordError')).toContainText('не совпадают')
 await page.fill('#repeatPassword',password)
 const download=page.waitForEvent('download')
 await page.click('#passwordSubmit')
 const buffer=await fs.readFile(await (await download).path())
 const file=JSON.parse(buffer.toString())
 expect(file.format).toBe('voennaya-pensiya-encrypted')
 expect(file.data).toBeUndefined()
 expect(buffer.toString()).not.toContain('vp_history')
 expect(buffer.toString()).not.toContain(password)
 const input=page.locator('#backupFile')
 const copy={name:'locked.json',mimeType:'application/json',buffer}
 const saved=await page.evaluate(()=>localStorage.vp_history)
 await input.setInputFiles(copy)
 await page.fill('#backupPassword','wrong-password')
 const dialog=page.waitForEvent('dialog')
 await page.click('#passwordSubmit')
 expect((await dialog).message()).toContain('Неверный пароль')
 expect(await page.evaluate(()=>localStorage.vp_history)).toBe(saved)
 await page.evaluate(()=>localStorage.clear())
 await input.setInputFiles(copy)
 await page.fill('#backupPassword',password)
 const reload=page.waitForEvent('load')
 await page.click('#passwordSubmit')
 await reload
 expect(await page.evaluate(()=>localStorage.vp_history)).toBe(saved)
 await expect(page.locator('#post')).toHaveValue('30000')
})
test('Изменение шифротекста обнаруживается при открытии',async({page})=>{
 expect(await page.evaluate(async()=>{
  const bytes=new TextEncoder().encode('{"test":1}')
  const a=await lockBackup(bytes,'example-secret'),b=await lockBackup(bytes,'example-secret')
  const changed=decode64(a.ciphertext)
  changed[0]^=1
  a.ciphertext=encode64(changed)
  try{await unlockBackup(a,'example-secret');return false}
  catch{return a.iv!==b.iv&&a.salt!==b.salt}
 })).toBe(true)
})
test('Отмена удаления сохраняет порядок и новые расчёты',async({page})=>{
 await page.evaluate(()=>{
  store('vp_history',[{agency:'ФСБ',value:100,mode:'service',date:'01.01.2026'},{agency:'МВД',value:200,mode:'service',date:'02.01.2026'}])
  go('history')
 })
 await page.locator('#hist button').last().click()
 await page.click('#undoHistory button')
 await expect(page.locator('#hist h2').last()).toContainText('200,00')
 await page.getByText('Очистить историю',{exact:true}).click()
 await page.evaluate(()=>store('vp_history',[{agency:'ФСО',value:300,mode:'service',date:'03.01.2026'}]))
 await page.click('#undoHistory button')
 expect(await page.evaluate(()=>load('vp_history',[]).map(x=>x.value))).toEqual([100,200,300])
 await expect(page.locator('#undoHistory')).toBeHidden()
})
test('Отмена удаления периода в расширенном расчёте и мастере',async({page})=>{
 await page.evaluate(()=>{
  go('service')
  $('periods').replaceChildren()
  addPeriod({agency:'Минобороны',kind:'Служба по контракту',start:'2001-01-01',end:'2021-12-31',factor:'1.5',allowfactor:'1',ongoing:false})
  savePeriods()
 })
 const saved=await page.evaluate(()=>periods())
 await page.locator('.period h2 button').click()
 await page.click('#undoPeriod')
 expect(await page.evaluate(()=>periods())).toEqual(saved)
 await page.evaluate(()=>{startWizard(true);jumpW(1);removeW(0)})
 await page.getByText('Вернуть удалённый период',{exact:true}).filter({visible:true}).click()
 expect(await page.evaluate(()=>wp[0].start)).toBe('2001-01-01')
})
test('Справочник восстанавливается после очистки кэша',async({page})=>{
 await page.waitForFunction(()=>!!navigator.serviceWorker?.controller,null,{timeout:15000})
 await checkRefill(page)
})
async function checkRefill(page){
 expect(await page.evaluate(async()=>{
  const cache=await caches.open((await caches.keys()).find(k=>k.startsWith('vp-')))
  const url=new URL('territories.js',location.href)
  await cache.delete(url.href)
  const response=await fetch(url.href+'?refresh=1')
  return response.ok&&!!(await cache.match(url.href))
 })).toBe(true)
}
test('Совместимость с незашифрованной копией 1.8.0',async({page})=>{
 const old={format:'voennaya-pensiya-backup',schema:1,version:'1.8.0',data:{
  vp_theme:'dark',vp_wizard:null,vp_form11:{post:'24359',rank:'10000',care:false},
  vp_periods:[{agency:'ФСБ',kind:'Служба по контракту',start:'2010-01-01',end:'2021-12-31',ongoing:false,factor:'1.5',allowfactor:'1'}],
  vp_history:[{agency:'ФСБ',value:25800,mode:'service',date:'01.01.2026'}]
 }}
 const reload=page.waitForEvent('load')
 await page.locator('#backupFile').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))})
 await reload
 await expect(page.locator('#post')).toHaveValue('24359')
 expect(await page.evaluate(()=>[localStorage.vp_theme,periods()[0].agency,load('vp_history',[])[0].value])).toEqual(['dark','ФСБ',25800])
})

test('Сохранить данные добавляет именно показанный прогноз ФСБ без подтверждения права',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-14T05:00:00Z'))
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'ФСБ',kind:'Служба по контракту',start:'2014-01-01',ongoing:true,end:'',factor:'1.5',allowfactor:'1'}]
  answers={agency:'ФСБ',rank:'10000',post:'24359',coef:'97.34',region:'1,3'}
  jumpW(14)
 })
 const amount=await page.locator('#wiz .amount').innerText()
 await page.getByText('Сохранить данные',{exact:true}).click()
 await expect(page.locator('#eligible')).not.toBeChecked()
 await page.click('#savedNotice button')
 await expect(page.locator('#hist h2')).toHaveText(amount)
 await expect(page.locator('#hist')).toContainText('Прогноз · ФСБ')
 await page.reload()
 await page.evaluate(()=>go('history'))
 await expect(page.locator('#hist h2')).toHaveText(amount)
 await expect(page.locator('#hist details')).toContainText('Районный коэффициент: 1,3')
})
test('Сохранение выслуги без суммы и обычной пенсии без дублирования',async({page})=>{
 await openEstimate(page)
 await page.getByText('Сохранить данные',{exact:true}).click()
 await page.evaluate(()=>{startWizard(true);jumpW(14)})
 await page.getByText('Сохранить данные',{exact:true}).click()
 await page.click('#savedNotice button')
 await expect(page.locator('#hist h2')).toHaveText(['Выслуга · 20 лет','26 000,00 ₽'])
})

test('Прогноз и быстрый расчёт на узком экране',async({page})=>{
 await page.setViewportSize({width:320,height:780})
 await openAlternative(page)
 await page.locator('#trend button').first().click()
 await expect(page.locator('#trend .big')).toHaveText('27 560,00 ₽')
 await page.click('#themeToggle')
 for(const id of ['home','timeline','settings','forecast','quick']){
  await page.click('nav [data-page="'+id+'"]')
  await expect(page.locator('#'+id)).toBeVisible()
  expect(await page.evaluate(()=>document.body.scrollWidth)).toBe(320)
 }
 await page.locator('#quick .qrow').filter({hasText:'По должности'}).click()
 await page.fill('#quickInput','40000')
 await page.click('#quickApply')
 await expect(page.locator('#quick .exitTotal')).toHaveText('32 500,00 ₽')
})
test('История и копия только выбранного профиля',async({page})=>{
 await calculate(page)
 await page.click('#pres button[onclick="saveResult()"]')
 async function change(id){
  await page.click('nav [data-page="settings"]')
  await Promise.all([page.waitForEvent('load'),page.selectOption('#profileChoice',id)])
  await expect(page.locator('#profileChoice')).toHaveValue(id)
 }
 await change('1')
 expect(await page.evaluate(()=>load('vp_history',[]))).toEqual([])
 expect(await page.evaluate(()=>backupSnapshot().data.vp_history)).toEqual([])
 await change('0')
 expect(await page.evaluate(()=>load('vp_history',[])[0].value)).toBeCloseTo(24333.4)
})

test('Стеклянная панель, отключение прозрачности и уменьшение движения',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'})
 const nav=page.locator('nav')
 await page.click('nav [data-page="settings"]')
 await expect(nav.locator('[aria-current=page]')).toHaveAttribute('data-page','settings')
 expect(await nav.evaluate(el=>getComputedStyle(el,'::before').transitionDuration)).toBe('0s')
 const panel=page.locator('#settings .card').first()
 const transparent=()=>panel.evaluate(el=>getComputedStyle(el).backgroundColor.startsWith('rgba('))
 const supported=await page.evaluate(()=>(CSS.supports('backdrop-filter','blur(1px)')||CSS.supports('-webkit-backdrop-filter','blur(1px)'))&&!matchMedia('(prefers-reduced-transparency:reduce)').matches)
 expect(await transparent()).toBe(supported)
 await page.selectOption('#glassChoice','solid')
 await page.click('#themeToggle')
 expect(await transparent()).toBe(false)
 await page.reload()
 await page.click('nav [data-page="settings"]')
 await expect(page.locator('#glassChoice')).toHaveValue('solid')
 expect(await transparent()).toBe(false)
 await page.selectOption('#glassChoice','auto')
 expect(await transparent()).toBe(supported)
})

test('Командировка внутри контракта, даты включительно и возврат к основному зачёту',async({page})=>{
 await page.clock.setFixedTime(new Date('2025-01-01T10:00:00Z'))
 const p={agency:'Минобороны',kind:'Служба по контракту',start:'2024-01-01',end:'2024-12-31',ongoing:false,factor:'1.5',allowfactor:'1',servicePlace:'Уссурийск'}
 await page.evaluate(p=>{$('periods').replaceChildren();addPeriod(p);go('service')},p)
 await page.locator('.period').getByText('＋ Добавить командировку').click()
 await page.fill('.tripStart','2024-04-01')
 await page.fill('.tripEnd','2024-06-30')
 await page.selectOption('.tripRow select','3')
 await page.click('#tripSave')
 await page.evaluate(()=>calcService())
 expect(await page.evaluate(()=>[serviceDays,allowanceStats(),periods()[0].servicePlace])).toEqual([675,360,'Уссурийск'])
 await page.reload()
 await page.click('nav [data-page="timeline"]')
 await expect(page.locator('.periodLink')).toHaveCount(1)
 await expect(page.locator('.periodLink .tripLine')).toContainText('01.04.2024 - 30.06.2024 · ×3')
 await expect(page.locator('.gap')).toHaveCount(0)
 await page.click(".tripShortcut")
 await expect(page.locator(".tripStart")).toHaveValue("2024-04-01")
 await page.click("#tripCancel")
 await page.evaluate(()=>{startWizard(true);jumpW(1)})
 await page.click('.wperiod summary')
 await page.getByText('Изменить командировки',{exact:true}).filter({visible:true}).click()
 await page.click('#tripAdd')
 await page.locator('.tripStart').last().fill('2024-06-30')
 await page.locator('.tripEnd').last().fill('2024-07-01')
 await page.locator('.tripRow select').last().selectOption('2')
 await page.click('#tripSave')
 await expect(page.locator('#editSheet [role=alert]')).toContainText('пересекаются')
 await page.locator('.tripStart').last().fill('2024-07-01')
 await page.click('#tripSave')
 expect(await page.evaluate(()=>dashboardStats(wp,date(today())).w)).toBe(675)
 expect(await page.evaluate(()=>backupSnapshot().data.vp_periods[0].trips.length)).toBe(1)
})
test('Прогноз после командировки и границы периода',async({page})=>{
 const result=await page.evaluate(()=>{
  const p={agency:'Минобороны',start:'2024-01-01',ongoing:true,factor:'1.5',allowfactor:'1',trips:[{start:'2024-04-01',end:'2024-06-30',factor:'3'}]}
  const plan=servicePlan([p],date('2024-12-31'))
  const next=plan.at(date('2025-12-31'))
  const one=dashboardStats([{...p,trips:[{start:'2024-12-31',end:'2024-12-31',factor:'3'}]}],date('2024-12-31'))
  let error=''
  try{dashboardStats([p],date('2024-05-01'))}catch(e){error=e.message}
  return [plan.start.w,next.w,next.cal,next.bonusDays,one.w,error]
 })
 expect(result).toEqual([675,1215,720,720,541,'Командировка должна быть в пределах периода службы.'])
})

test('Контраст вариантов ответа и фон навигации в обеих темах',async({page})=>{
 await page.evaluate(()=>{setTheme('light');startWizard(false);jumpW(0)})
 await expect(page.locator("#wiz button[data-v]")).toHaveCount(2)
 for(const button of await page.locator('#wiz button[data-v]').all()){
  await expect(button).toBeVisible()
  expect(await button.evaluate(b=>getComputedStyle(b).boxShadow)).not.toBe('none')
 }
 const nav=page.locator('nav')
 const alpha=()=>nav.evaluate(el=>{
  const color=getComputedStyle(el).backgroundColor
  return color.startsWith('rgba(')?parseFloat(color.split(',').pop()):1
 })
 const glass=await page.evaluate(()=>(CSS.supports('backdrop-filter','blur(1px)')||CSS.supports('-webkit-backdrop-filter','blur(1px)'))&&!matchMedia('(prefers-reduced-transparency:reduce)').matches)
 for(const theme of ['light','dark']){
  await page.evaluate(t=>{setTheme(t);setGlass('auto')},theme)
  expect(await alpha()).toBeCloseTo(glass?(theme==='light'?0.41:0.48):1,2)
  await page.evaluate(()=>setGlass('solid'))
  expect(await alpha()).toBe(1)
 }
})

test('Установка на iPhone, скрытие предложения и повторный вызов',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'iPhone Safari'}))
 await page.setViewportSize({width:320,height:640})
 await page.reload()
 await page.click('#installOffer .installAction')
 await expect(page.locator('#installGuide li svg')).toHaveCount(3)
 await expect(page.locator('#installGuide')).toContainText('На экран Домой')
 expect(await page.locator('#installGuide').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
 await page.click('#installGuide button')
 await page.click('#hideOffer')
 await page.reload()
 await expect(page.locator('#installOffer')).toBeHidden()
 await page.click('nav [data-page=settings]')
 await page.click('#installMore button')
 await expect(page.locator('#installGuide')).toBeVisible()
})
test('Системное окно установки, отмена и повторная попытка',async({page})=>{
 const offer=outcome=>page.evaluate(outcome=>{
  window.calls=0
  const event=new Event('beforeinstallprompt',{cancelable:true})
  event.prompt=async()=>{window.calls++}
  event.userChoice=Promise.resolve({outcome})
  window.dispatchEvent(event)
  return event.defaultPrevented
 },outcome)
 expect(await offer('dismissed')).toBe(true)
 await page.click('#installOffer button.installAction')
 expect(await page.evaluate(()=>window.calls)).toBe(1)
 await expect(page.locator('#installOffer')).toBeVisible()
 await offer('accepted')
 await page.click('#installOffer button.installAction')
 await expect(page.locator('#installOffer')).toBeHidden()
 await page.click('nav [data-page=settings]')
 await expect(page.locator('#installMore')).toBeHidden()
})
test('Установка скрыта при запуске с экрана Домой',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}))
 await page.reload()
 await expect(page.locator('#installOffer')).toHaveAttribute('hidden','')
 await page.click('nav [data-page=settings]')
 await expect(page.locator('#installMore')).toBeHidden()
})
test('Android без системного запроса и завершение установки',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'Android Chrome'}))
 await page.reload()
 await page.click('#installOffer .installAction')
 await expect(page.locator('#installGuide')).toContainText('Добавить на главный экран')
 await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
 await expect(page.locator('#installGuide')).toBeHidden()
 await expect(page.locator('#installOffer')).toBeHidden()
})

test('Прогноз ×1,5 показывает четвёртый год, 59% между 56% и 62% и прибавку к предыдущей сумме',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T05:00:00Z'))
 await page.setViewportSize({width:320,height:780})
 await page.evaluate(()=>{
  startWizard(false)
  wp=[
   {agency:'Минобороны',kind:'Срочная служба',start:'2013-01-01',end:'2014-01-01',factor:'1',allowfactor:'1'},
   {agency:'ФСБ',kind:'Служба по контракту',start:'2014-04-21',ongoing:true,end:'',factor:'1.5',allowfactor:'1'}
  ]
  answers={agency:'ФСБ',post:'24359',rank:'11464',coef:'97.34',region:'1,3'}
  commitW()
 })
 await page.click('nav [data-page="forecast"]')
 await page.click('.comparison summary')
 await expect(page.locator('.scenario div:nth-child(2) b')).toHaveText([
  'До 20 лет','28 830,61 ₽','31 731,80 ₽','35 131,63 ₽','36 831,55 ₽','40 231,39 ₽'
 ])
 await expect(page.locator('[data-years="3"] .ratePath')).toHaveText('Пенсия 56% → 59% → 62%')
 await expect(page.locator('[data-years="4"]')).toContainText('16.12.2030')
 await page.click('#byRaise')
 await expect(page.locator('#annualView')).toBeHidden()
 await expect(page.locator('#byRaise')).toHaveAttribute('aria-pressed','true')
 await expect(page.locator('.raiseRow').first()).toContainText('27 198,68 ₽')
 await expect(page.locator('.raiseRow').first().locator('.badge')).toHaveCount(0)
 const bonus=page.locator('[data-day="2028-04-18"]')
 await expect(bonus).toContainText('Надбавка к окладам 20% → 25%')
 await expect(bonus.locator('.ratePath')).toHaveText('Пенсия 53%')
 await expect(bonus.locator('.badge')).toHaveText('+1 201,27 ₽')
 const step=page.locator('[data-day="2028-12-20"]')
 await expect(step).toContainText('Пенсия 56% → 59%')
 await expect(step.locator('.badge')).toHaveText('+1 699,92 ₽')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
 await step.click()
 await expect(page.locator('#exitDate')).toHaveValue('2028-12-20')
 await expect(page.locator('#exitResult')).toContainText('33 431,72 ₽')
 await page.click('#byYear')
 await page.click('[data-range="10"]')
 await expect(page.locator('.scenario')).toHaveCount(11)
 await page.click('#byRaise')
 await page.click('#byYear')
 await expect(page.locator('[data-range="10"]')).toHaveAttribute('aria-pressed','true')
 await expect(page.locator('#exitDate')).toHaveValue('2028-12-20')
})

test('Одна дата повышения пенсии и надбавки, предел 85%, ручной ввод и отсутствующие оклады',async({page})=>{
 const result=await page.evaluate(()=>{
  const ps=[{agency:'Минобороны',start:'2007-01-01',ongoing:true,factor:'1',allowfactor:'1'}]
  const plan=servicePlan(ps,date('2030-12-31'))
  const pay={p:30000,r:10000,b:30,c:100,k:1,auto:true}
  const auto=raiseSchedule(plan,pay)
  const manual=raiseSchedule(plan,{...pay,auto:false})
  const noPay=raiseSchedule(plan,null)
  const capped=servicePlan(ps,date('2038-12-31'))
  const closed=servicePlan([{...ps[0],ongoing:false,end:'2029-01-01'}],date('2030-01-01'))
  return [auto.length,auto[0].day.toISOString().slice(0,10),auto[0].pct,auto[0].bonus,auto[0].amount,auto[0].delta,
   auto.at(-1).previousPct,auto.at(-1).pct,auto.at(-1).delta,manual[0].bonus,manual[0].delta,
   noPay.every(row=>row.amount===null&&row.delta===null),raiseSchedule(capped,pay).length,raiseSchedule(closed,pay).length]
 })
 expect(result).toEqual([8,'2031-12-31',65,40,36400,4160,83,85,1120,30,1560,true,0,0])
})

test('Первый день каждого повышения, включая надбавку после 85% и командировку',async({page})=>{
 const result=await page.evaluate(()=>{
  const ps=[{agency:'ФСБ',kind:'Служба по контракту',start:'2020-02-29',ongoing:true,factor:'2',allowfactor:'1',
   trips:[{start:'2021-05-01',end:'2021-07-31',factor:'3'}]}]
  const plan=servicePlan(ps,date('2026-12-16'))
  const pay={p:30000,r:10000,b:10,c:100,k:1,auto:true}
  const rows=raiseSchedule(plan,pay)
  const valid=rows.every((row,i)=>{
   const prior=scenario(plan.at(new Date(+row.day-DAY)),pay)
   return (!i||row.day>rows[i-1].day)&&prior.pct===row.previousPct&&
    (!i||prior.bonus===row.previousBonus)&&prior.amount!==row.amount
  })
  const manual=raiseSchedule(plan,{...pay,auto:false})
  return [valid,rows[0].pct,rows[0].delta,rows.at(-1).previousPct,rows.at(-1).pct,rows.at(-1).bonus,
   manual.length,manual.at(-1).pct]
 })
 expect(result).toEqual([true,50,null,85,85,40,13,85])
})

test('Отступы и ширина полей переезда на телефоне',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T05:00:00Z'))
 await page.evaluate(()=>{
  $('periods').replaceChildren()
  addPeriod({agency:'Минобороны',start:'2006-01-01',ongoing:true,factor:'1',allowfactor:'1'})
  $('post').value='30000'
  $('rank').value='10000'
  $('region').value='1,3'
  $('coef').value='97.34'
  go('forecast')
 })
 await page.click('#movePanel summary')
 await page.selectOption('#moveMode','last')
 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844})
  const layout=await page.locator('#movePanel').evaluate(panel=>{
   const fields=panel.querySelectorAll('input:not([type=checkbox]),select')
   const gaps=Array.from(fields,field=>{
    const caption=document.createRange()
    caption.selectNodeContents(field.closest('label').firstChild)
    return field.getBoundingClientRect().top-caption.getBoundingClientRect().bottom
   })
   const select=panel.querySelector('select')
   const style=getComputedStyle(select)
   const context=document.createElement('canvas').getContext('2d')
   context.font=style.fontSize+' '+style.fontFamily
   const longest=Math.max(...Array.from(select.options,o=>context.measureText(o.text).width))
   return {gaps,overflow:panel.scrollWidth-panel.clientWidth,space:select.clientWidth-parseFloat(style.paddingLeft)-longest}
  })
  expect(layout.gaps).toHaveLength(8)
  expect(Math.min(...layout.gaps)).toBeGreaterThanOrEqual(7)
  expect(layout.overflow).toBeLessThanOrEqual(1)
  expect(layout.space).toBeGreaterThanOrEqual(32)
 }
})

test('Минимум по ст. 15 применяется до района и отдельно от повышения по ст. 45',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-17T05:00:00Z'))
 await page.reload()
 await calculate(page)
 await page.fill('#post','7500')
 await page.fill('#rank','2500')
 await page.fill('#bonusyears','0')
 await page.selectOption('#coefpreset','100')
 await page.fill('#region','1,3')
 await page.click('#pf [type=submit]')
 await expect(page.locator('#pres .amount')).toHaveText('12 251,36 ₽')
 await expect(page.locator('#pres')).toContainText('Применён минимум по ст. 15')
 await expect(page.locator('#pres')).toContainText('5 000,00 ₽')
 await expect(page.locator('#pres')).toContainText('24 года · 62%')
 await page.check('#veteran')
 await page.check('#notWorking')
 await page.selectOption('#dependents','1')
 await page.click('#pf [type=submit]')
 const report=await page.evaluate(()=>{
  const original=makeTextPDF
  let rows
  try{
   makeTextPDF=(data,name)=>{rows=data;return original(data,name)}
   printResult('pension')
  }finally{makeTextPDF=original}
  return {value:last.value,rows:rows.map(r=>r.t).join(' '),details:last.details}
 })
 expect(report.value).toBeCloseTo(9424.12*(1.32*1.3+0.32))
 expect(report.rows).toMatch(/Основная часть 12\s*251,36/)
 expect(report.details['Основная пенсия']).toMatch(/12\s*251,36/)
 await page.fill('#post','0')
 await page.fill('#rank','0')
 await page.click('#pf [type=submit]')
 await expect(page.locator('#pres .error')).toContainText('оклады')
})

test('Одна сумма на дату 20 лет в мастере, истории, профиле и обоих калькуляторах',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-31T05:00:00Z'))
 await page.reload()
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2009-01-01',end:'',ongoing:true,factor:'1',allowfactor:'1'}]
  answers={agency:'Минобороны',post:'30000',rank:'10000',coef:'100',region:'1'}
  jumpW(14)
 })
 await expect(page.locator('#wiz')).toContainText('31.12.2028')
 await expect(page.locator('#wiz .amount')).toHaveText('26 000,00 ₽')
 await page.getByText('Сохранить данные',{exact:true}).click()
 await expect(page.locator('#dashboard .big').first()).toHaveText('26 000,00 ₽')
 await expect(page.locator('#bonus')).toHaveValue('25')
 await expect(page.locator('#pres .amount')).toHaveText('26 000,00 ₽')
 const record=await page.evaluate(()=>load('vp_history',[])[0])
 expect(record.value).toBe(26000)
 expect(record.details['Надбавка за выслугу']).toBe('30%')
 expect(record.details['Выслуга для надбавки на эту дату']).toBe('20 лет')
 await page.evaluate(()=>go('quick'))
 await expect(page.locator('#quick .exitTotal')).toHaveText('26 000,00 ₽')
 await page.evaluate(()=>go('pension'))
 await page.check('#manualbonus')
 await page.fill('#bonus','20')
 await page.click('#pf [type=submit]')
 await expect(page.locator('#pres .amount')).toHaveText('24 000,00 ₽')
})

test('После увольнения с выслугой меньше 20 лет мастер сохраняет только стаж',async({page})=>{
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2006-01-01',end:'2025-12-29',ongoing:false,factor:'1',allowfactor:'1'}]
  answers={agency:'Минобороны',post:'30000',rank:'10000',coef:'100',region:'1'}
  jumpW(14)
 })
 await expect(page.locator('#wiz .amount')).toHaveCount(0)
 await expect(page.locator('#wiz')).toContainText('проверки смешанного стажа')
 await page.getByText('Сохранить данные',{exact:true}).click()
 expect(await page.evaluate(()=>load('vp_history',[])[0])).toMatchObject({kind:'serviceDays',value:null})
 await expect(page.locator('#pres .amount')).toHaveCount(0)
})

test('Срок действия ставок и ручная проверка минимума после индексации',async({page})=>{
 await page.clock.setFixedTime(new Date('2028-01-01T04:00:00Z'))
 // Переходим в чистый профиль. Первый сохраняет выбранную долю при уходе.
 await page.evaluate(()=>localStorage.setItem('vp_active','1'))
 await page.reload()
 await expect(page.locator('#coef')).toHaveValue('')
 await expect(page.locator('#socialBase')).toHaveValue('')
 const values=await page.evaluate(()=>{
  const parts=()=>pensionParts(8000,2000,0,50,100,1)
  const unknown=minimumNote(parts())
  $('socialBase').value='10000'
  const manual=parts()
  const above=pensionParts(13000,8000,0,50,100,1)
  return [unknown,manual.main,above.main,calculationNotes(above)['Применён минимум по ст. 15']??null,['2025-12-31','2026-01-01','2027-12-31','2028-01-01'].map(defaultShare)]
 })
 expect(values[0]).toContain('не проверен')
 expect(values.slice(1)).toEqual([10000,10500,null,['','93.59','97.34','']])
})

test('Командировка на 29 февраля меняет только пенсионную выслугу',async({page})=>{
 const result=await page.evaluate(()=>{
  const trip={start:'2024-02-29',end:'2024-02-29',factor:'3'}
  const period={agency:'Минобороны',kind:'Служба по контракту',start:'2024-02-01',end:'2024-02-29',ongoing:false,factor:'1.5',allowfactor:'1',trips:[trip]}
  const x=servicePlan([period],date('2024-03-01')).start
  return [x.cal,x.w,x.bonusDays]
 })
 expect(result).toEqual([30,46,30])
})

test('За пределами справочника мастер проверяет долю и принимает введённую базу',async({page})=>{
 await page.clock.setFixedTime(new Date('2028-05-01T04:00:00Z'))
 await page.evaluate(()=>localStorage.setItem('vp_active','1'))
 await page.reload()
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2001-01-01',end:'2020-12-31',ongoing:false,factor:'1',allowfactor:'1'}]
  answers={agency:'Минобороны',post:'7000',rank:'3000',region:'1'}
  jumpW(24)
 })
 await page.fill('#wshare','101')
 await page.click('#wiz [onclick="nextW()"]')
 await expect(page.locator('#we')).toContainText('долю')
 await page.fill('#wshare','96,5')
 await page.fill('#wsocial','12000')
 await page.click('#wiz [onclick="nextW()"]')
 await expect(page.locator('#wiz .amount')).toHaveText('12 000,00 ₽')
 await expect(page.locator('#wiz')).toContainText('Применён минимум по ст. 15')
 await expect(page.locator('#wiz')).toContainText('Проверьте указанную долю')
})

test.describe('Цели и изменения выслуги',()=>{
 async function localTime(page,iso){
  const instant=await page.evaluate(value=>new Date(value).getTime(),iso)
  await page.clock.setFixedTime(new Date(instant))
 }
 async function profile(page,day,period={}){
  await localTime(page,day+'T12:00:00')
  await page.evaluate(period=>{
   startWizard(false)
   wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2007-01-01',ongoing:true,end:'',factor:'1',allowfactor:'1',...period}]
   answers={agency:'Минобороны',post:'30000',rank:'10000',coef:'100',region:'1'}
   commitW()
  },period)
 }
 test('Обратный отсчёт по местному времени и переход на следующий рубеж в полночь',async({page})=>{
  await profile(page,'2026-12-30')
  await expect(page.locator('#goalClock')).toHaveAttribute('datetime','2026-12-31')
  await expect(page.locator('#goalClock')).toHaveText('12:00:00')
  await expect(page.locator('#nextGain')).toHaveCount(0)
  await expect(page.locator('#visitSummary')).toHaveCount(0)
  await localTime(page,'2026-12-30T23:59:58')
  await expect(page.locator('#goalClock')).toHaveText('00:00:02')
  await localTime(page,'2026-12-31T00:00:00')
  await expect(page.locator('.tenure')).toHaveText('20 лет')
  await expect(page.locator('#editGoal')).toContainText('21 год')
  await expect(page.locator('#visitSummary summary')).toContainText('20 лет')
  await expect(page.locator('#visitSummary summary')).not.toContainText('₽')
  await expect(page.locator('#nextGain')).toContainText('+1 560,00 ₽')
  await page.click('#nextGain')
  await expect(page.locator('#exitDate')).toHaveValue('2027-12-31')
  await expect(page.locator('#exitResult .exitTotal')).toContainText('27 560,00 ₽')
 })
 test('Личная цель сохраняется, редактируется и не меняет периоды или историю',async({page})=>{
  await page.setViewportSize({width:320,height:726})
  await profile(page,'2026-12-31')
  const snapshot=()=>page.evaluate(()=>[localStorage.vp_periods,localStorage.vp_history])
  const before=await snapshot()
  await page.click('#editGoal')
  await page.click('[data-goal="25"]')
  await expect(page.locator('#goalPreview')).toContainText('31.12.2031')
  await expect(page.locator('#goalPreview')).toContainText('36 400,00 ₽')
  await expect(page.locator('[data-goal="25"]')).toHaveAttribute('aria-pressed','true')
  await page.click('#goalApply')
  await page.reload()
  await expect(page.locator('#editGoal')).toContainText('25 лет')
  await expect(page.locator('.goalPay')).toContainText('36 400,00 ₽')
  await page.click('#editGoal')
  for(const value of ['0','123','2.5','-1','']){
   await page.fill('#goalYears',value)
   await expect(page.locator('#goalApply')).toBeDisabled()
  }
  await page.fill('#goalYears','23')
  await page.click('#goalApply')
  await expect(page.locator('#goalClock')).toHaveAttribute('datetime','2029-12-31')
  await page.click('#editGoal')
  await page.click('[data-goal="32"]')
  await page.click('.goalCancel')
  await expect(page.locator('#editGoal')).toContainText('23 года')
  await page.click('#editGoal')
  await page.click('#goalAuto')
  await expect(page.locator('#editGoal')).toContainText('21 год')
  expect(await snapshot()).toEqual(before)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 })
 test('Сравнение с последним посещённым днём сохраняется после перезагрузки и перехода по разделам',async({page})=>{
  await profile(page,'2026-12-31',{start:'2006-01-01'})
  await expect(page.locator('#visitSummary')).toHaveCount(0)
  await localTime(page,'2027-12-31T12:00:00')
  await page.reload()
  const summary=page.locator('#visitSummary summary')
  await expect(summary).toContainText('31.12.2026')
  await expect(summary).toContainText('+1 год выслуги')
  await expect(summary).toContainText('+1 560,00 ₽')
  await page.click('nav [data-page="forecast"]')
  await page.click('nav [data-page="home"]')
  await page.reload()
  await expect(summary).toContainText('31.12.2026')
  await summary.click()
  await expect(page.locator('#visitSummary')).toContainText('53% → 56%')
  await expect(page.locator('#visitSummary')).toContainText('27 560,00 ₽ → 29 120,00 ₽')
  await page.evaluate(()=>{$('post').value='20000';renderDashboard()})
  await expect(summary).toContainText('-5 720,00 ₽')
  await localTime(page,'2028-01-01T00:00:01')
  await page.evaluate(()=>refreshDay())
  await expect(summary).toContainText('31.12.2027')
  await expect(summary).toContainText('+1 день выслуги')
  await expect(summary).not.toContainText('₽')
 })
 test('Льготная служба и командировка влияют на цель, отсутствие оклада не создаёт сумму',async({page})=>{
  await profile(page,'2026-12-16',{start:'2014-01-01',factor:'1.5',trips:[{start:'2025-01-01',end:'2025-03-31',factor:'3'}]})
  const goal=await page.locator('#goalClock').getAttribute('datetime')
  expect(await page.evaluate(iso=>{
   const target=date(iso),plan=servicePlan(periods(),date(today()))
   return [plan.at(new Date(+target-DAY)).w<7200,plan.at(target).w>=7200,plan.at(target).bonusDays<7200]
  },goal)).toEqual([true,true,true])
  await page.evaluate(()=>{$('rank').value='';renderDashboard()})
  await expect(page.locator('#goalClock')).toHaveAttribute('datetime',goal)
  await expect(page.locator('#nextGain,.goalPay,.eventGain')).toHaveCount(0)
  await page.locator('#nextEvents button').first().click()
  await expect(page.locator('#exitDate')).toHaveValue(goal)
 })
 test('После 85% учитывается надбавка, при минимальной пенсии нет вымышленного роста',async({page})=>{
  await profile(page,'2026-12-31',{start:'2011-01-01',factor:'2'})
  await expect(page.locator('.goalDone')).toBeVisible()
  await expect(page.locator('#goalClock')).toHaveCount(0)
  await expect(page.locator('#nextGain')).toContainText('+1 700,00 ₽ с 31.12.2030')
  await expect(page.locator('#nextEvents button').first()).toContainText('Надбавка к окладам 30%')
  await page.evaluate(()=>{$('post').value='1000';$('rank').value='1000';renderDashboard()})
  await expect(page.locator('#nextGain,.eventGain')).toHaveCount(0)
  await expect(page.locator('.profile-value')).toContainText('9 424,12 ₽')
 })
 test('Зафиксированная цель не сдвигается, закрытая служба не продлевается',async({page})=>{
  await profile(page,'2026-12-30')
  await page.click('#editGoal')
  await page.click('[data-goal="20"]')
  await page.click('#goalApply')
  await localTime(page,'2026-12-31T12:00:00')
  await page.evaluate(()=>refreshDay())
  await expect(page.locator('#editGoal')).toContainText('20 лет')
  await expect(page.locator('.goalDone')).toBeVisible()
  await page.evaluate(()=>{
   $('periods').replaceChildren()
   addPeriod({agency:'Минобороны',start:'2010-01-01',end:'2019-12-31',ongoing:false,factor:'1',allowfactor:'1'})
   renderDashboard()
  })
  await expect(page.locator('.goalPanel')).toContainText('Не хватает 10 лет выслуги')
  await expect(page.locator('#goalClock,#nextGain,#nextEvents')).toHaveCount(0)
 })
 test('Профили и резервные копии изолируют цели и не переносят прошлые посещения',async({page})=>{
  await profile(page,'2026-12-31')
  const copy=await page.evaluate(()=>{
   store('vp_goal',25)
   return backupSnapshot().data
  })
  expect(copy.vp_goal).toBe(25)
  expect(copy.vp_visits).toBeUndefined()
  await page.evaluate(()=>localStorage.setItem('vp_active','1'))
  await page.reload()
  expect(await page.evaluate(()=>[personalGoal(),load('vp_visits',null)])).toEqual([null,null])
  await page.evaluate(data=>applyBackup(data),copy)
  await page.reload()
  await expect(page.locator('#editGoal')).toContainText('25 лет')
  await expect(page.locator('#visitSummary')).toHaveCount(0)
  expect(await page.evaluate(data=>{
   try{applyBackup({...data,vp_goal:-1});return false}catch{return personalGoal()===25}
  },copy)).toBe(true)
  delete copy.vp_goal
  await page.evaluate(data=>applyBackup(data),copy)
  expect(await page.evaluate(()=>[personalGoal(),load('vp_visits',null),JSON.parse(localStorage.vp_goal)])).toEqual([null,null,25])
 })
})

test('Возврат из фона обновляет цель и сохраняет сравнение с последним видимым днём',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-17T05:00:00Z'))
 await page.evaluate(()=>{
  startWizard(false)
  wp=[{agency:'Минобороны',kind:'Служба по контракту',start:'2005-01-01',ongoing:true,end:'',factor:'1',allowfactor:'1'}]
  answers={agency:'Минобороны',post:'30000',rank:'10000',coef:'100',region:'1'}
  commitW()
  Object.defineProperty(document,'hidden',{value:true,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
 })
 await page.clock.setFixedTime(new Date('2027-01-01T05:00:00Z'))
 await page.evaluate(()=>refreshDay())
 expect(await page.evaluate(()=>load('vp_visits',null).last.day)).toBe('2026-12-17')
 await page.clock.setFixedTime(new Date('2027-01-09T05:00:00Z'))
 await page.evaluate(()=>{
  delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
 })
 await expect(page.locator('#visitSummary summary')).toContainText('17.12.2026')
 await expect(page.locator('#editGoal')).toContainText('23 года')
 await expect(page.locator('#goalClock')).toHaveAttribute('datetime','2027-12-31')
})
