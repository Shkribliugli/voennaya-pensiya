// Журнал назначенной военной пенсии. Все расчёты и хранение сумм в копейках.
const payouts=(()=>{
 const key='vp_payments'
 const names='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
 const current=()=>today().slice(0,7)
 const monthOK=m=>typeof m==='string'&&/^(199\d|20\d\d)-(0[1-9]|1[0-2])$/.test(m)
 const label=m=>names[Number(m.slice(5))-1]+' '+m.slice(0,4)
 const shift=(m,d)=>addMonths(date(m+'-01'),d).toISOString().slice(0,7)
 const el=k=>$('pay-'+k)
 const fmt=c=>money(c/100)
 const signed=c=>(c>0?'+':'')+fmt(c)
 const display=c=>c==null?'':String(c/100).replace('.',',')
 const cents=n=>Number.isSafeInteger(n)&&n>=0&&n<=99999999999
 const maxReceipts=32
 const fields=['month','regular','extra','withheld','receipts']
 function validRecord(row){
  return row&&typeof row==='object'&&Object.keys(row).length===fields.length&&Object.keys(row).every(k=>fields.includes(k))&&
   monthOK(row.month)&&cents(row.regular)&&row.regular>0&&cents(row.extra)&&cents(row.withheld)&&
   row.withheld<=row.regular+row.extra&&Array.isArray(row.receipts)&&row.receipts.length<=maxReceipts&&row.receipts.every(cents)
 }
 function valid(rows){
  return Array.isArray(rows)&&rows.length<=1320&&rows.every(validRecord)&&new Set(rows.map(r=>r.month)).size===rows.length
 }
 function read(){
  const raw=load(key,[])
  return valid(raw)?raw.slice().sort((a,b)=>b.month.localeCompare(a.month)):[]
 }
 function parse(raw,name,optional=false){
  const str=raw.trim().replace(/[ \u00a0\u202f]/g,'').replace(',','.')
  if(optional&&!str)return 0
  if(!/^\d{1,9}(\.\d{1,2})?$/.test(str))throw Error('Проверьте поле «'+name+'». Нужна сумма в рублях, до двух знаков после запятой.')
  const [whole,part='']=str.split('.')
  return Number(whole)*100+Number(part.padEnd(2,'0'))
 }
 function totals(row){
  const due=row.regular+row.extra-row.withheld
  const received=row.receipts.length?row.receipts.reduce((x,y)=>x+y,0):null
  return {due,received,difference:received==null?null:received-due}
 }
 function status({difference}){
  if(difference===null)return 'Поступления не указаны'
  if(!difference)return 'Суммы совпадают'
  return (difference<0?'Поступило меньше на ':'Поступило больше на ')+fmt(Math.abs(difference))
 }
 function check(row){
  return status(totals(row))
 }
 function summary(rows){
  let due=0,received=0,compared=0,missing=0
  for(const row of rows){
   const t=totals(row)
   due+=t.due
   if(t.received===null)missing++
   else {received+=t.received;compared+=t.due}
  }
  return {due,received,compared,difference:received-compared,missing}
 }
 function home(active){
  const rows=read(),now=current()
  const record=rows.find(r=>r.month===now)
  const last=rows.find(r=>r.month<now)
  const root=$('payDock')
  root.classList.toggle('hasPayments',!!rows.length)
  const headline=record?fmt(totals(record).due):last?'Сверить выплату':'Я уже получаю пенсию'
  const note=record?check(record):last?'Последняя запись · '+label(last.month):'Сверка выплат и вторая пенсия'
  root.innerHTML=`<button id="pay-home" onclick="go('payments')">
    <span class="payIcon">${icon('wallet',23)}</span>
    <span>${rows.length?`<small>${label(now)}${record?' · к выплате':''}</small>`:''}<b>${headline}</b><small>${note}</small></span>${icon('arrow',17)}
   </button>`
  // Для пенсионера журнал на первом месте, для служащего сохраняем приоритет прогноза.
  if(rows.length||!active)$('intro').before(root)
  else $('dashboard').after(root)
 }
 function shortcut(){
  return `<button id="pay-quick" class="indexLink" onclick="go('payments')">${icon('wallet',20)}<span>Выплаты и вторая пенсия</span>${icon('arrow',16)}</button>`
 }
 function history(){
  const rows=read()
  const div=$('payHistory')
  div.hidden=!rows.length
  if(!rows.length){div.replaceChildren();return}
  div.innerHTML=`<h2>Выплаты пенсии</h2><div class="card paySummary">
   ${rows.slice(0,3).map(monthRow).join('')}
   <button class="full secondary" id="pay-all">Весь журнал выплат</button></div>`
  div.onclick=e=>{
   const b=e.target.closest('button')
   if(b)go('payments',false,b.dataset.month||'list')
  }
 }
 function monthRow(r){
  const t=totals(r)
  return `<button class="payRow" data-month="${r.month}">
   <span><b>${label(r.month)}</b><small>${check(r)}</small></span>
   <span><small>К выплате</small><b>${fmt(t.due)}</b></span>${icon('arrow',15)}</button>`
 }
 function render(context){
  let now=current()
  const root=$('payments')
  const rows=read()
  let month=monthOK(context)&&context<=now?context:now
  let year=(rows[0]?.month||now).slice(0,4)
  const drafts=new Map()
  root.innerHTML=`<div class="payTitle"><button class="secondary" id="pay-back" aria-label="На главную">${icon('home',19)}</button>
   <h1>Пенсионеру</h1><button class="secondary" id="pay-archive" aria-label="История расчётов">${icon('clock',20)}</button></div>
   <div class="segments" role="group" aria-label="Раздел пенсионера">
    <button data-view="edit">Выплата</button>
    <button data-view="list">Журнал</button>
    <button data-view="second">Вторая пенсия</button>
   </div>
   <div id="pay-edit"></div><div id="pay-list" hidden></div><div id="pay-second" hidden></div>`
  el('back').onclick=()=>go('home')
  el('archive').onclick=()=>go('history')
  const tabs=Array.from(root.querySelectorAll('[data-view]'))
  function change(view){
   tabs.forEach(b=>{
    const yes=b.dataset.view===view
    b.setAttribute('aria-pressed',String(yes))
    el(b.dataset.view).hidden=!yes
   })
   if(view==='list')journal()
   if(view==='second'&&!el('second').childElementCount)insurance.render(el('second'))
   window.scrollTo(0,0)
  }
  for(const btn of tabs)btn.onclick=()=>change(btn.dataset.view)
  function journal(){
   const data=read()
   const root=el('list')
   if(!data.length){
    root.innerHTML='<div class="card"><h2>Здесь появятся выплаты</h2>Сохраните первый месяц, даже если деньги ещё не поступили.<button class="full" id="pay-first">Добавить месяц</button></div>'
    el('first').onclick=()=>change('edit')
    return
   }
   const years=[...new Set(data.map(r=>r.month.slice(0,4)))]
   if(!years.includes(year))year=years[0]
   const items=data.filter(r=>r.month.startsWith(year))
   const t=summary(items)
   const compared=items.length-t.missing
   root.innerHTML=`<div class="payYear"><h2>Итоги за год</h2>
    <select aria-label="Год журнала" id="pay-year">${years.map(y=>`<option>${y}</option>`).join('')}</select></div>
    <div class="card paySummary" id="pay-yearTotals">
     ${line('Месяцев сохранено',items.length)}
     ${line('К выплате за эти месяцы',fmt(t.due))}
     ${line('Поступило по записям',compared?fmt(t.received):'Нет данных')}
     ${compared&&t.missing?line('К выплате за сверенные месяцы',fmt(t.compared)):''}
     ${compared?line('Разница',signed(t.difference)):''}
     <small>${t.missing?'Месяцев без данных о поступлениях · '+t.missing+'. В разницу включены только месяцы, где вы указали поступления.':'Разница равна полученной сумме за вычетом ожидаемой.'}</small>
    </div>
    <div class="card paySummary">${items.map(monthRow).join('')}</div>
    <button class="secondary full" id="pay-now">Перейти к текущему месяцу</button>
    <small>Нажмите на месяц, чтобы проверить, исправить или удалить запись. Журнал входит в резервную копию профиля.</small>`
   el('year').value=year
   el('year').onchange=()=>{year=el('year').value;journal()}
   root.onclick=e=>{
    const btn=e.target.closest('button')
    if(!btn)return
    if(btn.dataset.month||btn===el('now')){
     openMonth(btn.dataset.month||now)
     change('edit')
    }
   }
  }
  const input=(k,name,hint='0')=>`<label class="payField">${name}<input id="pay-${k}" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="${hint}"></label>`
  function openMonth(next){
   month=next
   const data=read()
   let saved=data.find(r=>r.month===month)
   const previous=data.find(r=>r.month<month)
   const previousMonth=previous?.month===shift(month,-1)
   const draft=drafts.get(month)
   const val=k=>el(k).value
   const host=el('edit')
   host.innerHTML=`<div class="payMonth">
    <button class="secondary" aria-label="Предыдущий месяц" id="pay-prev">${icon('arrow',19)}</button>
    <select id="pay-month" aria-label="Месяц выплаты">${names.map((n,i)=>`<option value="${String(i+1).padStart(2,'0')}">${n}</option>`).join('')}</select>
    <select id="pay-editYear" aria-label="Год выплаты">${Array.from({length:Number(now.slice(0,4))-1989},(_,i)=>`<option>${Number(now.slice(0,4))-i}</option>`).join('')}</select>
    <button class="secondary" aria-label="Следующий месяц" id="pay-next">${icon('arrow',19)}</button>
   </div>
   <div class="payHero" id="pay-result" role="status"></div>
   <div class="card payBlock">
    ${input('regular','Назначенная пенсия за месяц, ₽','По уведомлению ведомства')}
    <small id="pay-note"></small>
    <details class="payAdjust" id="pay-adjust"><summary>Доплаты и удержания <small id="pay-adjustNote"></small></summary>
     ${input('extra','Разовые доплаты и перерасчёт в плюс, ₽')}
     ${input('withheld','Удержано, ₽')}
     <small>Введите только суммы из документов, ещё не учтённые в пенсии за месяц. Удержания вычитаются автоматически.</small>
    </details>
   </div>
   <div class="card payBlock">
    <h2>Сколько поступило</h2>
    <div id="pay-receipts"></div>
    <button class="secondary full" id="pay-match" hidden>Получено полностью</button>
    <button class="secondary full" id="pay-add">+ Ещё поступление</button>
    <small>Только военная пенсия за выбранный месяц. Пустое поле оставит месяц без сверки. Если проверили и ничего не получили, введите 0.</small>
   </div>
   <div id="pay-delta" class="card payBlock" hidden></div>
   <div id="pay-error" role="status"></div>
   <button class="full" id="pay-save" disabled>Сохранить месяц</button>
   <div id="pay-saved" role="status" hidden></div>
   <button class="secondary full" id="pay-delete" hidden>Удалить запись за месяц</button>
   <details class="card incGroup"><summary>Что делать, если суммы различаются?</summary>
    <p>Проверьте месяц назначения и все поступления по выписке. Перевод в конце месяца может относиться к следующему месяцу. Сверьте перерасчёты и удержания с уведомлением.</p>
    <p>Если причина неясна, запросите расшифровку в пенсионном органе своего ведомства. Разница сама по себе не подтверждает задолженность. Страховую пенсию от СФР проверяйте отдельно.</p>
    <a target="_blank" rel="noopener noreferrer" href="https://www.consultant.ru/document/cons_doc_LAW_4436/a487cb5300be07720898717bb87196b1922bc9a3/">Ст. 56 закона № 4468-1 · порядок выплаты</a>
    <a target="_blank" rel="noopener noreferrer" href="https://www.consultant.ru/document/cons_doc_LAW_4436/660afc4f9ede75a760e81eb4deebbc17c6860072/">Ст. 62 · удержания</a>
   </details>
   <small>Записи сохраняются только в этом профиле на устройстве. Включите их в резервную копию через «Историю».</small>`
   const [y,m]=month.split('-')
   el('editYear').value=y
   el('month').value=m
   for(const option of el('month').options)option.disabled=y+'-'+option.value>now
   el('prev').disabled=month==='1990-01'
   el('next').disabled=month===now
   el('prev').onclick=()=>openMonth(shift(month,-1))
   el('next').onclick=()=>openMonth(shift(month,1))
   el('month').onchange=el('editYear').onchange=()=>{
    const choice=val('editYear')+'-'+val('month')
    openMonth(choice>now?now:choice)
   }
   el('regular').value=draft?.regular??display(saved?.regular??previous?.regular)
   el('extra').value=draft?.extra??display(saved?.extra||null)
   el('withheld').value=draft?.withheld??display(saved?.withheld||null)
   el('adjust').open=!!(val('extra')||val('withheld'))
   const transfers=draft?.receipts.slice()||saved?.receipts.map(display)||[]
   if(!transfers.length)transfers.push('')
   function drawTransfers(){
    el('receipts').innerHTML=transfers.map((_,i)=>`<div class="payTransfer">
     ${input('received'+i,transfers.length>1?'Поступление '+(i+1)+', ₽':'Получено за месяц, ₽','По выписке')}
     ${transfers.length>1?`<button class="secondary" aria-label="Убрать поступление ${i+1}" data-remove="${i}">${icon('close',18)}</button>`:''}</div>`).join('')
    transfers.forEach((v,i)=>{el('received'+i).value=v})
    el('add').hidden=transfers.length>=maxReceipts
   }
   drawTransfers()
   const getForm=()=>({regular:val('regular'),extra:val('extra'),withheld:val('withheld'),receipts:transfers.map((_,i)=>val('received'+i))})
   function update(dirty=true){
    const fields=getForm()
    Object.assign(transfers,fields.receipts)
    if(dirty)drafts.set(month,fields)
    el('saved').hidden=true
    el('error').textContent=''
    el('match').hidden=true
    el('save').disabled=true
    el('save').textContent=saved?'Обновить запись':'Сохранить месяц'
    el('delete').hidden=!saved
    el('delta').hidden=true
    el('adjustNote').textContent=''
    const hint=!saved&&previous&&fields.regular===display(previous.regular)?'Сумма из записи «'+label(previous.month)+'». Проверьте её по уведомлению. ':''
    el('note').textContent=hint+'Включите постоянные надбавки. Разовые суммы укажите отдельно.'
    const hero=el('result')
    const title=`<span>${icon('wallet',20)} К выплате за месяц</span>`
    try{
     if(!fields.regular.trim()){
      hero.innerHTML=title+'<p>Укажите назначенную пенсию, чтобы сверить её с поступлениями.</p>'
      return
     }
     const regular=parse(fields.regular,'Пенсия за месяц')
     if(!regular)throw Error('Назначенная пенсия должна быть больше нуля.')
     const extra=parse(fields.extra,'Доплаты',true),withheld=parse(fields.withheld,'Удержано',true)
     if(withheld>regular+extra)throw Error('Удержания больше начисленной суммы. Проверьте данные.')
     if(extra||withheld)el('adjustNote').textContent=signed(extra-withheld)
     const receipts=fields.receipts.filter(v=>v.trim()).map(v=>parse(v,'Поступление'))
     const row={month,regular,extra,withheld,receipts}
     const t=totals(row)
     if(!receipts.length&&transfers.length===1&&t.due<=99999999999){
      el('match').hidden=false
      el('match').onclick=()=>{
       el('received0').value=display(t.due)
       update()
      }
     }
     hero.innerHTML=title+'<strong id="pay-due">'+fmt(t.due)+'</strong>'+
      '<div><span>Поступило</span><b id="pay-received">'+(t.received===null?'Нет данных':fmt(t.received))+'</b></div>'+
      '<p id="pay-difference">'+status(t)+'</p>'
     if(previous||t.difference){
      let html=''
      if(previous){
       const diff=t.due-totals(previous).due
       html='<h2>'+(previousMonth?'Что изменилось за месяц':'Сравнение с прошлой записью')+'</h2>'+
        line(label(previous.month),fmt(totals(previous).due))+
        line('Назначенная пенсия',signed(regular-previous.regular))+
        line('Разовые доплаты',signed(extra-previous.extra))+
        line('Влияние удержаний',signed(previous.withheld-withheld))+
        line('Изменение к выплате',signed(diff))
      }
      if(t.difference)html+='<p>Сверьте все поступления, перерасчёты и удержания за этот месяц. Разницу можно уточнить в пенсионном органе ведомства.</p>'
      el('delta').innerHTML=html
      el('delta').hidden=false
     }
     const same=saved&&JSON.stringify(row)===JSON.stringify(saved)
     el('save').disabled=!!same
     if(same)el('save').textContent='Месяц сохранён'
     return row
    }catch(error){
     hero.innerHTML=title+'<p>'+escW(error.message)+'</p>'
     el('error').textContent=error.message
    }
   }
   host.oninput=e=>{if(e.target.tagName==='INPUT')update()}
   el('receipts').onclick=e=>{
    const button=e.target.closest('button[data-remove]')
    if(!button)return
    transfers.splice(Number(button.dataset.remove),1)
    drawTransfers()
    update()
   }
   el('add').onclick=()=>{
    if(transfers.length>=maxReceipts)return
    transfers.push('')
    drawTransfers()
    update()
    el('received'+(transfers.length-1)).focus()
   }
   el('save').onclick=()=>{
    const row=update(false)
    if(!row||el('save').disabled)return
    const list=read()
    if(store(key,[row,...list.filter(r=>r.month!==month)])){
     saved=row
     year=month.slice(0,4)
     drafts.delete(month)
     update(false)
     el('saved').innerHTML='Запись сохранена. <button class="secondary" id="pay-view">Открыть журнал</button>'
     el('saved').hidden=false
     el('view').onclick=()=>change('list')
    }
   }
   el('delete').onclick=()=>{
    if(!saved||!confirm('Удалить выплату за месяц «'+label(month)+'»?'))return
    if(store(key,read().filter(r=>r.month!==month))){
     drafts.delete(month)
     openMonth(month)
     change('list')
    }
   }
   update(false)
  }
  el('edit').addEventListener('daychange',()=>{
   const before=now
   now=current()
   if(before!==now)openMonth(month===before&&!drafts.has(month)?now:month)
   const second=el('second')
   if(second.childElementCount)insurance.render(second)
  })
  openMonth(month)
  change(context==='list'||context==='second'?context:'edit')
 }
 return {render,valid,history,home,shortcut,totals,summary}
})()
