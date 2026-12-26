const {test,expect}=require('@playwright/test')

test.use({timezoneId:'Asia/Vladivostok'})

test('Значки по местным датам, включая полночь без сети',async({page})=>{
 await page.clock.install({time:new Date('2026-12-14T23:59:00+10:00')})
 // Stop a private origin. WebKit's offline emulation also blocks cached assets.
 const {spawn}=require('node:child_process')
 const {once}=require('node:events')
 const server=spawn('python3',['tests/server.py','0'],{stdio:['ignore','pipe','inherit']})
 let url
 try {
  const lines=require('node:readline').createInterface({input:server.stdout})
  const {value}=await lines[Symbol.asyncIterator]().next()
  url='https://127.0.0.1:'+Number(value)+'/'
  await page.goto(url)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:12000})
 } finally {
  if(server.exitCode===null){
   const stopped=once(server,'exit')
   server.kill()
   await stopped
  }
 }
 const check=async season=>{
  const src=season?'icon-'+season+'.webp':'icon-192.png?glass610'
  const img=page.locator('header img')
  await expect(img).toHaveAttribute('src',src)
  await img.evaluate(el=>el.decode())
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href',src)
  await expect(page.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href','icon-192.png?glass610')
 }
 await check()
 await page.clock.fastForward(61000)
 await check('winter')
 for(const [date,season] of [['01-08','winter'],['01-09'],['02-22'],['02-23','february'],['02-24'],
   ['03-07'],['03-08','march'],['03-09'],['05-08'],['05-09','may'],['05-10'],['12-14'],['12-15','winter']]){
  await page.clock.setFixedTime(new Date('2027-'+date+'T00:30:00+10:00'))
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
  await check(season)
 }
 await page.goto(url+'?offline=1')
 await check('winter')
})
