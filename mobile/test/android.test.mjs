import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {signals,ownNotifications,newerRelease} from '../src/logic.mjs'

test('Сигналы разделены по профилям и не содержат платёжных данных',()=>{
 const at=(e,n)=>new Date(e.day-n*86400000)
 const e={day:Date.UTC(2027,9,10,9),iso:'2027-10-10',lead:7,title:'30 лет',details:'Сумма'}
 const plan=slot=>signals([e,{...e,lead:null}],slot,at,Date.UTC(2027,9,1))
 const all=['0','1','2'].flatMap(plan)
 assert.equal(all.length,3)
 assert.deepEqual(ownNotifications(all,'1'),plan('1'))
 assert.doesNotMatch(JSON.stringify(all),/30 лет|Сумма/)
 assert.equal(all[0].schedule.at.toISOString(),'2027-10-03T09:00:00.000Z')
 assert.equal(all[0].isExactNotification,false)
 assert.equal(+signals([e],0,at,e.day-1)[0].schedule.at,e.day)
 assert.equal(signals([e],0,at,e.day).length,0)
})
test('Обновление только для стабильного релиза с подходящим APK',()=>{
 const release={tag_name:'v6.12.0',assets:[{name:'voennaya-pensiya-6.12.0.apk'}]}
 assert.equal(newerRelease(release,'6.9.0'),'6.12.0')
 assert.equal(newerRelease(release,'6.12.0'),null)
 assert.equal(newerRelease(release,'6.12.0',true),'6.12.0')
 assert.equal(newerRelease(release,'7.0.0'),null)
 for(const change of [{draft:true},{prerelease:true},{assets:[]},{tag_name:'v6.12.0-rc'},{tag_name:'v6.12.0/'}])
  assert.equal(newerRelease({...release,...change},'6.9.0'),null)
})
test('Встроены только ресурсы для автономного запуска',async()=>{
 const html=await readFile('www/index.html','utf8')
 const files=await readdir('www')
 assert.doesNotMatch(html,/usagePanel|src="https?:|src="usage.js"/)
 for(const [,name] of html.matchAll(/<script src="([^"]+)"/g))assert(files.includes(name),name)
 for(const name of ['territories.js','ui.css','android.js','icon-192.png'])assert(files.includes(name))
 for(const name of ['.github','sw.js','usage.js','tests','src','node_modules'])assert(!files.includes(name))
})
