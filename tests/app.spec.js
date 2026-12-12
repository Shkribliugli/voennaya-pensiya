const { test, expect } = require('@playwright/test')
const fs = require('node:fs/promises')

test.beforeEach(async ({page}) => {
  page.on('dialog', dialog => dialog.accept())
  await page.goto('/')
  await expect(page.locator('#home')).toBeVisible()
})

async function calculate(page) {
  await page.click('button[aria-label="Настройки"]')
  await page.getByText('Расширенный расчёт пенсии', {exact:true}).click()
  await page.check('#eligible')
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
  await page.click('button[aria-label="Настройки"]')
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
  await page.fill('#wa','ВЛАДИВОСТОК примор')
  await page.locator('#territoryResults button').filter({hasText:/Владивосток/i}).first().click()
  await expect(page.locator('#wiz')).toContainText('Подтвердите районный коэффициент')
})

test('Повторное открытие и расчёт без сети', async ({page}) => {
  // A separate origin lets us shut down the server without affecting parallel tests.
  const {spawn} = require('node:child_process')
  const {once} = require('node:events')
  const port = 9000 + test.info().workerIndex
  const server = spawn('python3',['tests/server.py',String(port)], {stdio:['ignore','pipe','inherit']})
  try {
    await once(server.stdout,'data')
    await page.goto('https://127.0.0.1:'+port+'/')
    await page.waitForFunction(() => !!navigator.serviceWorker?.controller,null,{timeout:12000})
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const stopped = once(server,'exit')
      server.kill()
      await stopped
    }
  }
  await page.goto('https://127.0.0.1:'+port+'/?offline=1')
  await calculate(page)
})
