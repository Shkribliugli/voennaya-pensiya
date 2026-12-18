// Добровольная статистика браузера, общая для его профилей.
// Один снимок счётчиков за день. Код создаётся заново каждый день (МСК).
window.vpUsage=(()=>{
 const key='vp_usage_v1'
 const endpoint='https://vp-ingest.lightcob32.chatgpt.site/v1/count'
 const counters=['opens','standalone','telegram','pension','service','home','timeline','quick','forecast','settings','history']
 const flags=['fresh','monthFirst','d7','d30']
 const day=()=>Math.floor((Date.now()+10800000)/86400000)
 const month=d=>new Date(d*86400000).toISOString().slice(0,7)
 const toggle=document.getElementById('usageConsent')
 const status=document.getElementById('usageStatus')
 let timer,hiddenAt,stopped=false,entry=true
 const pending=new Set()
 function valid(v){
  return v&&Number.isInteger(v.day)&&v.day>=0&&typeof v.id==='string'&&/^[0-9a-f]{32}$/.test(v.id)&&
   flags.every(k=>[0,1].includes(v[k]))&&counters.every(k=>Number.isInteger(v[k])&&v[k]>=0&&v[k]<=500)
 }
 function read(){
  try{
   if(stopped)return null
   const s=JSON.parse(localStorage.getItem(key))
   if(s?.consent!==1||!Number.isInteger(s.first)||s.first<0||!Number.isInteger(s.last)||s.last<s.first||
    !Array.isArray(s.rows)||s.rows.length>3||!s.rows.every(valid))return null
   return s
  }catch{return null}
 }
 function stop(){
  clearTimeout(timer)
  pending.forEach(ctrl=>ctrl.abort())
  pending.clear()
 }
 function sync(){
  toggle.checked=!!read()
  if(!toggle.checked)stop()
 }
 function exportRow(row){
  // Даже при повреждении localStorage не копируем произвольные поля.
  const value={day:row.day,id:row.id}
  for(const name of [...flags,...counters])value[name]=row[name]
  return JSON.stringify(value)
 }
 async function deliver(row){
  const ctrl=new AbortController()
  pending.add(ctrl)
  const timeout=setTimeout(()=>ctrl.abort(),10000)
  try{
   const body=exportRow(row)
   const result=await fetch(endpoint,{method:'POST',body,credentials:'omit',referrerPolicy:'no-referrer',
    redirect:'error',keepalive:true,signal:ctrl.signal})
   if(result.status!==204)return
   const s=read(),now=s?.rows.find(r=>r.id===row.id)
   if(now&&exportRow(now)===body){
    now.sent=true
    localStorage.setItem(key,JSON.stringify(s))
   }
  }catch{}finally{clearTimeout(timeout);pending.delete(ctrl)}
 }
 function flush(){
  clearTimeout(timer)
  if(navigator.onLine===false)return
  const s=read(),d=day()
  if(!s)return
  for(const r of s.rows)if(!r.sent&&r.day>=d-2&&r.day<=d)deliver(r)
 }
 function fromTelegram(){
  try{
   if(performance.getEntriesByType('navigation')[0]?.type==='reload')return false
   if(new URLSearchParams(location.search).get('utm_source')==='telegram')return true
   return /^(t\.me|telegram\.me|web\.telegram\.org)$/.test(new URL(document.referrer).hostname)
  }catch{return false}
 }
 function hit(name,initial=false,start=false){
  try{
   const d=day()
   const s=start?{consent:1,first:d,last:d,rows:[]}:read()
   if(!s||s.last>d)return false
   s.rows=s.rows.filter(r=>r.day>=d-2&&r.day<=d)
   let r=s.rows.find(r=>r.day===d)
   const firstToday=!r
   if(!r){
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
    r={day:d,id,fresh:+(d===s.first),monthFirst:+(d===s.first||month(d)!==month(s.last)),d7:+(d-s.first===7),d30:+(d-s.first===30)}
    for(const k of counters)r[k]=0
    s.rows.push(r)
   }
   function bump(k){r[k]=Math.min(500,r[k]+1)}
   if(firstToday||initial){
    bump('opens')
    if(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches)bump('standalone')
    if(initial&&entry&&fromTelegram())bump('telegram')
    entry=false
   }
   if(counters.includes(name))bump(name)
   r.sent=false
   s.last=d
   localStorage.setItem(key,JSON.stringify(s))
   clearTimeout(timer)
   timer=setTimeout(flush,1800)
   return true
  }catch{return false}
 }
 toggle.onchange=()=>{
  status.textContent=''
  if(toggle.checked){
   stopped=false
   if(!hit('settings',true,true)){
    stopped=true
    status.textContent='Не удалось сохранить выбор. Отправка отключена.'
   }
  }else{
   stopped=true
   stop()
   try{localStorage.removeItem(key)}catch{status.textContent='Не удалось удалить настройки. Очистите данные сайта, чтобы отключить участие при следующем запуске.'}
  }
  sync()
 }
 window.addEventListener('storage',e=>{if(e.key===key||!e.key){stop();stopped=false;sync();if(toggle.checked)timer=setTimeout(flush,1800)}})
 window.addEventListener('online',flush)
 window.addEventListener('pagehide',flush)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenAt=Date.now();flush();return}
  sync()
  const s=read()
  if(s&&(s.last<day()||hiddenAt&&Date.now()-hiddenAt>=1800000))hit(null,true)
  else if(s)flush()
  hiddenAt=null
 })
 sync()
 return {hit}
})()
