import {registerPlugin,SystemBars,SystemBarsStyle} from '@capacitor/core'
import {App} from '@capacitor/app'
import {LocalNotifications as notifications} from '@capacitor/local-notifications'
import {signals,ownNotifications,newerRelease} from './logic.mjs'
import {version} from '../package.json'

const documents=registerPlugin('PensionDocuments')
async function save(file){
 const bytes=new Uint8Array(await file.arrayBuffer())
 const result=await documents.save({name:file.name,data:encode64(bytes)})
 return result.saved
}

let events=[],sync=Promise.resolve(),hint=''
const optedIn=()=>load('vp_android_reminders',false)===true
function status(message){
 hint=message
 for(const el of document.querySelectorAll('[data-alert-hint]'))el.textContent=hint
 for(const el of document.querySelectorAll('[data-alert-toggle]'))el.checked=optedIn()
}
async function reconcile(){
 const enabled=optedIn()
 const allowed=enabled&&(await notifications.checkPermissions()).display==='granted'&&
  (await notifications.areEnabled()).value
 const desired=allowed?signals(events,profileSlot,alarmTime,new Date()):[]
 const pending=ownNotifications((await notifications.getPending()).notifications,profileSlot)
 const stale=pending.filter(p=>!desired.some(d=>d.id===p.id&&d.extra.at===p.extra?.at))
 const added=desired.filter(d=>!pending.some(p=>p.id===d.id&&d.extra.at===p.extra?.at))
 if(stale.length)await notifications.cancel({notifications:stale.map(({id})=>({id}))})
 if(added.length)await notifications.schedule({notifications:added})
 if(enabled&&!allowed)status('Разрешите уведомления в настройках Android.')
 else if(!enabled)status('Можно получать напоминания даже при закрытом приложении.')
 else if(!desired.length)status('Выберите будущую дату и включите «Показать на главной».')
 else status('Запланировано уведомлений в этом профиле · '+desired.length+'. Около 09:00 по местному времени. Android может задержать сигнал.')
}
function reminders(next){
 events=next
 sync=sync.then(reconcile).catch(()=>status('Не удалось обновить уведомления. Проверьте разрешения Android.'))
 return sync
}
function controls(){
 const block=document.createElement('div')
 block.innerHTML='<label class="checkrow"><input type="checkbox" role="switch" data-alert-toggle>Уведомления Android</label>'+
  '<small>Для всех дат этого профиля с отметкой «Показать на главной». В уведомлениях нет сумм и данных о службе.</small>'+
  '<p class="muted" role="status" data-alert-hint></p>'
 const toggle=block.querySelector('input')
 toggle.checked=optedIn()
 block.querySelector('[data-alert-hint]').textContent=hint
 toggle.onchange=async()=>{
  toggle.disabled=true
  try{
   if(toggle.checked&&(await notifications.requestPermissions()).display!=='granted'){
    status('Уведомления не разрешены. Их можно включить в настройках Android.')
    return
   }
   if(!store('vp_android_reminders',toggle.checked))return
   await reminders(events)
  }catch{status('Проверьте разрешения Android.')}
  finally{toggle.disabled=false;toggle.checked=optedIn()}
 }
 return block
}

function reminderControls(dialog){
 dialog.querySelector('#reminderHint').after(controls())
 dialog.querySelector('#exportCalendar').textContent='Сохранить для календаря'
}

async function checkUpdates(){
 const btn=$('androidCheck'),out=$('androidVersion')
 btn.disabled=true
 out.textContent='Проверяем доступные версии…'
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),12000)
 try{
  const res=await fetch('https://api.github.com/repos/Shkribliugli/voennaya-pensiya/releases/latest',{
   credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,cache:'no-store'
  })
  if(!res.ok)throw Error()
  const next=newerRelease(await res.json(),version)
  if(next)out.innerHTML='<a href="https://github.com/Shkribliugli/voennaya-pensiya/releases/tag/v'+next+'" rel="noreferrer">Доступна версия '+next+' · открыть выпуск</a>'
  else out.textContent='В последнем выпуске нет более новой стабильной версии для Android.'
 }catch{out.textContent='Не удалось проверить обновления. Проверьте интернет и повторите позже.'}
 finally{clearTimeout(timer);btn.disabled=false}
}

function back(){
 const modal=Array.from(document.querySelectorAll('dialog[open]')).pop()
 if(modal){modal.close();return}
 if(!$('wizard').hidden){
  const button=document.querySelector('#wizard .wtop button')
  if(button){button.click();return}
 }
 const current=document.querySelector('main section:not([hidden])')?.id
 if(current==='home'){App.minimizeApp();return}
 go(({history:'settings',laws:'settings',pension:'quick',housing:'quick',earnings:'quick',dismissal:'forecast',service:'timeline'})[current]||'home')
}

window.vpAndroid={save,reminders,reminderControls}
window.addEventListener('DOMContentLoaded',async()=>{
 const settings=$('androidSettings')
 settings.innerHTML='<h2>Android</h2><button class="secondary full" id="androidRestore">Перенести профиль из браузера</button>'+
  '<small>В браузере откройте «Историю», скачайте копию с паролем и выберите этот файл на телефоне. Перед восстановлением сохраните текущий профиль.</small>'+
  '<button class="secondary full" id="androidCheck">Проверить обновления</button>'+
  '<small id="androidVersion" role="status">При проверке телефон обращается к GitHub без передачи данных профиля.</small>'
 settings.querySelector('h2').after(controls())
 $('androidRestore').onclick=()=>$('backupFile').click()
 $('androidCheck').onclick=checkUpdates
 const bars=()=>SystemBars.setStyle({style:document.documentElement.dataset.theme==='dark'?SystemBarsStyle.Dark:SystemBarsStyle.Light})
 new MutationObserver(bars).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
 bars()
 App.addListener('backButton',back)
 App.addListener('appStateChange',({isActive})=>{
  if(isActive){refreshDay();reminders(events)}
  else saveForm()
 })
 notifications.addListener('localNotificationActionPerformed',({notification})=>{
  go('home')
  if(notification.extra?.slot===profileSlot&&$('homeReminders'))openReminders()
  else if(notification.extra?.slot!==profileSlot)go('settings')
 })
 const info=await App.getInfo()
 if(info.id.endsWith('.pilot')){
  settings.insertAdjacentHTML('afterbegin','<p class="muted">Тестовая сборка '+version+'. Сохраните резервную копию перед установкой другой сборки.</p>')
  document.querySelector('header b').textContent='Военная пенсия · Тест'
 }
})
