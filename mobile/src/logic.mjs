const stride=100000000
const base=slot=>(Number(slot)+1)*stride
export function ownNotifications(pending,slot){
 return pending.filter(({id})=>id>=base(slot)&&id<base(slot)+stride)
}

// На дату с несколькими рубежами нужен один сигнал. Суммы и стаж на экране блокировки не показываем.
export function signals(events,slot,alarmTime,now){
 const list=[]
 for(const event of events){
  if(event.lead===null)continue
  let at=alarmTime(event,event.lead)
  if(at<=now)at=alarmTime(event,0)
  if(at<=now)continue
  const id=base(slot)+Number(event.iso.replaceAll('-',''))
  list.push({
   id,title:'Военная пенсия',body:'Откройте приложение, чтобы проверить важную дату.',
   schedule:{at},isExactNotification:false,extra:{at:at.getTime(),slot}
  })
 }
 return list
}

export function newerRelease(release,current,pilot=false){
 const match=/^v(\d+)\.(\d+)\.(\d+)$/.exec(release.tag_name)
 if(!match||release.draft||release.prerelease)return null
 const candidate=match[0].slice(1)
 if(!release.assets?.some(a=>a.name==='voennaya-pensiya-'+candidate+'.apk'))return null
 const installed=current.split('.').map(Number)
 for(let i=0;i<3;i++){
  const n=Number(match[i+1])
  if(n!==installed[i])return n>installed[i]?candidate:null
 }
 return pilot?candidate:null
}
