import {build} from 'esbuild'
import {appendFile,mkdir,readFile,writeFile,copyFile,rm} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const {version}=JSON.parse(await readFile('package.json','utf8'))
const gradle=await readFile('android/app/build.gradle','utf8')
if(!gradle.includes('versionName "'+version+'"'))throw Error('Разные версии Android и приложения')
const folder='www'
// Сборка содержит только локальные ресурсы приложения. Не копируем репозиторий в WebView.
const scripts=['ui','calendar','indexation','income','dismissal','housing-rates','housing','insurance','payouts','territories']
await rm(folder,{recursive:true,force:true})
await mkdir(folder)
for(const name of [...scripts.map(s=>s+'.js'),'ui.css'])await copyFile('../'+name,folder+'/'+name)
await appendFile(folder+'/ui.css','\n'+await readFile('src/android.css','utf8'))
for(const size of [192,512])await copyFile('src/logo.png',folder+'/icon-'+size+'.png')
let html=await readFile('../index.html','utf8')
function replace(pattern,content){
 const next=html.replace(pattern,content)
 if(next===html)throw Error('Обновите сборку Android для '+pattern)
 html=next
}
replace('<link rel="manifest" href="manifest.webmanifest">','')
replace('<script src="ui.js">','<script src="android.js"></script><script src="ui.js">')
replace('<script src="usage.js"></script>','')
replace(/<div class="card" id="usagePanel">[\s\S]*?<div role="status" id="usageStatus"><\/div>\s*<\/div>/,'<div class="card" id="androidSettings"></div>')
replace(/<details class="card" id="releaseNotes">[\s\S]*?<\/details>/,
 '<details class="card" id="releaseNotes"><summary>Что нового в '+version+'</summary><p>Расчёты и справочники работают без интернета сразу после установки. Переносите профиль через «Историю» и включайте уведомления о выбранных датах в разделе «Напоминания».</p></details>')
const webVersion=html.match(/schema:1,version:'([\d.]+)'/)[1]
html=html.replaceAll(webVersion,version)
for(const src of html.matchAll(/<script src="([^"]+)"/g)){
 if(!['android.js',...scripts.map(s=>s+'.js')].includes(src[1]))throw Error('Неизвестный скрипт '+src[1])
}
if(!html.includes('vpAndroid')||html.includes('vp-ingest')||html.includes('usagePanel'))throw Error('Проверьте сборку')
await writeFile(folder+'/index.html',html)
await build({entryPoints:['src/android.js'],bundle:true,format:'iife',platform:'browser',target:'chrome95',outfile:folder+'/android.js'})
