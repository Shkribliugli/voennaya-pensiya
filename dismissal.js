// План увольнения. Денежные суммы внутри расчёта хранятся в копейках.
const dismissal=(()=>{
 const agencies=[
  ['Минобороны','','mil','Минобороны · контракт'],
  ['ФСБ','','mil','ФСБ · контракт'],
  ['ФСО','','mil','ФСО · контракт'],
  ['Росгвардия','mil','mil','Росгвардия · военнослужащий'],
  ['МЧС (ГПС)','mil','mil','МЧС · военнослужащий'],
  ['МВД','','police','МВД · сотрудник'],
  ['Росгвардия','police','police','Росгвардия · звание полиции'],
  ['МЧС (ГПС)','fire','staff','МЧС · сотрудник ФПС'],
  ['ФСИН','','staff','ФСИН · сотрудник'],
  ['ФССП','','staff','ФССП · сотрудник']
 ]
 const grounds={
  age:'Предельный возраст',
  health:'По состоянию здоровья',
  cuts:'Сокращение должности',
  illness:'По болезни',
  employer:'Контракт нарушил руководитель',
  disposal:'Истёк срок нахождения в распоряжении',
  transfer:'Перевод невозможен или отклонён',
  retirement:'По выслуге с правом на пенсию',
  eligible:'Иное с пособием',
  excluded:'Без права на пособие'
 }
 const rankGrounds={
  mil:['age','health','cuts'],
  police:['age','health','cuts','illness','employer','disposal','transfer'],
  staff:['age','health','cuts','illness','employer']
 }
 const laws={
  mil:['Ст. 3, ч. 3-5 закона № 306-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-07112011-n-306-fz-s/'],
  police:['Ст. 3, ч. 7-11 закона № 247-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-19072011-n-247-fz-o/'],
  staff:['Ст. 3, ч. 7-11 закона № 283-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-30122012-n-283-fz-o/']
 }
 const byId=k=>$('sep-'+k)
 const iso=d=>d.toISOString().slice(0,10)
 const rub=c=>money(c/100)
 const difference=c=>(c>0?'+':'')+rub(c)
 const link=([title,url])=>`<a href="${url}" rel="noopener noreferrer" target="_blank">${title}</a>`
 function pick(agency,type=''){
  return agencies.find(row=>row[0]===agency&&row[1]===type)
 }
 function agencyOf(period){
  if(!period||period.kind==='Срочная служба')return null
  const agency=agencyName(period.agency)
  if(agency==='Росгвардия'||agency==='МЧС (ГПС)'){
   if(period.kind==='Служба по контракту')return pick(agency,'mil')
   if(period.kind==='Служба в ведомстве')return pick(agency,agency==='Росгвардия'?'police':'fire')
   return null
  }
  return pick(agency)
 }
 function allowedDays(period,chosen){
  if(!chosen)return false
  if(chosen[2]==='mil')return period.kind==='Срочная служба'||
   (period.kind==='Служба по контракту'&&agencyOf(period)?.[2]==='mil')
  return period.kind==='Служба в ведомстве'&&agencyOf(period)===chosen
 }
 function timeline(ps,now){
  const active=ps.find(p=>p.ongoing)
  if(!active)return null
  try{
   const plan=servicePlan(ps,now)
   const plain=ps.map(p=>({...p,factor:'1',trips:[]}))
   const threshold=dashboardStats(plain,now).target
   return {plan,threshold,active,auto:chosen=>agencyOf(active)===chosen&&ps.every(p=>allowedDays(p,chosen))}
  }catch{return null}
 }
 function amount(value,label,optional=false){
  const digits=String(value??'').trim().replace(/\s/g,'').replace(',','.')
  if(optional&&!digits)return 0
  if(!/^\d{1,8}(\.\d{1,2})?$/.test(digits))throw Error('Проверьте поле «'+label+'». Укажите рубли и до двух знаков после запятой.')
  const [whole,cents='']=digits.split('.')
  return Number(whole)*100+Number(cents.padEnd(2,'0'))
 }
 function count(value,max,label){
  const n=String(value).trim()
  if(!/^\d{1,4}$/.test(n)||Number(n)>max)throw Error('Укажите '+label+' целым числом от 0 до '+max+'.')
  return Number(n)
 }
 function allowance(years,salary,award,ground){
  const units=ground==='excluded'?0:(years>=20?7:2)+(award?1:0)
  return {units,total:units*salary}
 }
 function leave(days,year,monthly){
  const length=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/DAY
  return {length,total:Math.round(monthly*12*days/length)}
 }
 function rankStatus(group,ground,years,hasPension,confirmed){
  if(!rankGrounds[group].includes(ground)||years>=20)return 'none'
  if(hasPension)return 'pension'
  return confirmed?'pay':'check'
 }
 function estimate(row,chosen,post,rank){
  if(!row?.pct||!chosen||chosen!==pick($('agency').value,$('payType').value)||!$('socialBase').value.trim())return null
  try{
   const pay=profilePay(row)
   if(!pay)return null
   const x=scenario(row,{...pay,p:post/100,r:rank/100})
   return {amount:Math.round(x.amount*100),bonus:x.bonus,preview:pay.preview}
  }catch{return null}
 }
 function button(place){
  const title=place==='date'?'Выплаты на эту дату':'План увольнения'
  return `<button id="leave-${place}" class="indexLink leaveLink" type="button" onclick="dismissal.open(${place==='date'})">${icon('work',20)}<span>${title}</span>${icon('arrow',16)}</button>`
 }
 function open(selected=false){
  const field=$('exitDate')
  const day=selected&&field?.value&&field.validity.valid?field.value:today()
  go('dismissal',false,day)
 }
 const field=(id,text,hint='0',mode='decimal')=>`<label class="sepField">${text}<input id="sep-${id}" inputmode="${mode}" maxlength="15" autocomplete="off" placeholder="${hint}"></label>`
 const toggle=(id,text)=>`<label class="checkrow">${text}<input type="checkbox" role="switch" id="sep-${id}"></label>`
 const dateField=(id,min,max)=>`<div class="dateField"><input type="date" id="sep-${id}" min="${min}" max="${max}"></div>`
 function render(day=today()){
  const root=$('dismissal')
  const min=today(),now=date(min),max=iso(addMonths(now,420))
  const ps=periods().filter(p=>p.start||p.end||p.ongoing)
  const project=timeline(ps,now)
  const profile=pick($('agency').value,$('payType').value)
  const person=ps.find(p=>p.ongoing)
  const initial=person?agencyOf(person):profile
  const options=agencies.map((a,i)=>`<option value="${i}">${a[3]}</option>`).join('')
  root.innerHTML=`
   <button class="secondary sepBack" id="sep-back">← Прогноз</button>
   <h1>План увольнения</h1>
   <div class="card sepWhen">
    <label for="sep-day">Последний день службы</label>
    ${dateField('day',min,max)}
    <div class="sepChips">
     <button class="secondary" data-when="${min}">Сегодня</button>
     ${project?.plan.threshold?`<button class="secondary" id="sep-pensionDate" data-when="${iso(project.plan.threshold)}">20 лет для пенсии</button>`:''}
     ${project?.threshold?`<button class="secondary" id="sep-calendarDate" data-when="${iso(project.threshold)}">20 календарных лет</button>`:''}
    </div>
    <div id="sep-years" aria-live="polite"></div>
    <small id="sep-changed" hidden>Дата изменилась. Уточните введённый вручную стаж, компенсации и право на выплаты заново.</small>
   </div>
   <div class="sepHero" id="sep-result" role="status"></div>
   <div class="card sepCard">
    <h2>Условия увольнения</h2>
    <label class="sepField">Где служите?<select id="sep-agency"><option value="">Выберите ведомство</option>${options}</select></label>
    <div id="sep-notice"></div>
    <div id="sep-config">
     <label class="sepField">Основание по приказу<select id="sep-reason"></select></label>
     <small id="sep-dayReset" hidden>Основание изменилось. Проверьте число дней отпуска по приказу и введите его заново.</small>
     <small id="sep-exclusions"></small>
     <small id="sep-transfer" hidden>Только при невозможности перевода или отказе по п. 7 или 8 ч. 10 ст. 3 закона № 247-ФЗ. Если отказались от понижения в порядке взыскания, выберите «Без права на пособие».</small>
     ${toggle('award','Есть государственная награда СССР или РФ за время службы?')}
     <small id="sep-awardHint">Включая почётное звание. За одну или несколько госнаград добавляется один оклад. Ведомственные награды не учитываются.</small>
     <div id="sep-manual">
      ${toggle('override','Указать стаж для пособия вручную')}
      <div id="sep-enterYears">${field('yearsInput','Полных лет для пособия на выбранную дату','По расчёту кадровой службы','numeric')}
       <small id="sep-whyManual"></small></div>
     </div>
     <details id="sep-salary">
      <summary>Оклады на день увольнения <small id="sep-salaryLabel"></small></summary>
      ${field('post','По должности, ₽','Введите оклад')}
      ${field('rank','По званию, ₽','Введите оклад')}
      <button class="full secondary" id="sep-payroll">Взять из довольствия</button>
      <small>Проверьте оба оклада по документам. Справочник на 01.10.2025. Для пособия используются оклады без надбавок, премий и районного коэффициента.</small>
     </details>
    </div>
   </div>
   <div id="sep-panels">
    <details class="card sepCard" id="sep-extra"><summary>Компенсации <small id="sep-extraLabel"></small></summary>
     <p>Добавьте только подтверждённые выплаты на выбранную дату. Не включайте одну сумму дважды.</p>
     <div id="sep-leave"></div>
     ${field('kit','За вещевое имущество, ₽')}
     ${field('move','Проезд и перевозка имущества, ₽')}
     <small>Укажите суммы, одобренные ведомством. Возмещение расходов может поступить позже.</small>
     ${field('more','Другие подтверждённые разовые выплаты, ₽')}
    </details>
    <div class="card sepCard" id="sep-rankPay" hidden>
     <h2>Оклад по званию после увольнения</h2>
     <div id="sep-checkRight">${toggle('noPension','Подтверждено, что права на пенсию нет')}</div>
     <div id="sep-rankResult"></div>
    </div>
    <div id="sep-breakdown" class="card sepCard"></div>
    <details id="sep-compare" class="card sepCard">
     <summary>Сравнить две даты</summary>
     <label for="sep-second">Вторая дата</label>
     ${dateField('second',min,max)}
     <div class="sepChips">
      <button class="secondary" id="sep-plusYear">+1 год</button>
      ${project?.threshold?`<button class="secondary" data-second="${iso(project.threshold)}">20 календарных лет</button>`:''}
     </div>
     <div id="sep-versus" role="status"></div>
     <small>Одинаковые оклады и основание. Сравнение без будущей индексации, дохода за время службы, компенсаций и выплат после увольнения.</small>
    </details>
    <div id="sep-error" role="status"></div>
    <button class="full" id="sep-save" disabled>Сохранить план в историю</button>
    <div id="sep-saved" role="status" hidden>План сохранён. <button class="secondary" onclick="go('history')">Открыть историю</button></div>
   </div>
   <details class="card sepCard" id="sep-sources">
    <summary>Что проверить перед увольнением</summary>
    <p>1. Сверьте основание увольнения и дату исключения из списков с кадровой службой. Выбранная дата нужна для прогноза и сама по себе не даёт права на увольнение.</p>
    <p>2. Запросите расчёт стажа отдельно для пособия и пенсии. Проверьте льготные периоды, справки о службе в других ведомствах и сведения о наградах.</p>
    <p>3. Проверьте оклады, остаток дней отдыха и положенные компенсации. Уточните сроки подачи рапортов и сохраните подтверждающие документы.</p>
    <p>4. Сверьте расчётный листок и документы для назначения пенсии. Приложение не определяет право на выплаты за травму, страховые выплаты или жилищное обеспечение.</p>
    <div id="sep-links"></div>
   </details>
   <small>Расчёт ориентировочный, до налогов и удержаний. В разовый итог не входят довольствие за последний месяц, ежемесячная пенсия и дальнейшие выплаты по званию. Изменения не затрагивают профиль.</small>`
  byId('day').value=day
  byId('agency').value=initial?String(agencies.indexOf(initial)):''
  const chosen=()=>agencies[byId('agency').value]
  const show=(id,visible)=>{byId(id).hidden=!visible}
  const value=id=>byId(id).value
  const checked=id=>byId(id).checked
  const manual=()=>!project?.auto(chosen())||checked('override')
  const validDate=id=>!!value(id)&&byId(id).validity.valid&&value(id)>=min&&value(id)<=max
  function selectSecond(){
   if(!validDate('day'))return
   const d=date(value('day'))
   const next=project?.threshold>d?project.threshold:addMonths(d,12)
   byId('second').value=next>date(max)?max:iso(next)
  }
  function applySalary(post,rank){
   byId('post').value=post||''
   byId('rank').value=rank||''
   byId('salary').open=!post||!rank
  }
  function setAgency(){
   const a=chosen()
   const group=a?.[2]
   const military=group==='mil'
   const same=a===profile
   show('config',!!a)
   show('panels',!!a)
   show('dayReset',false)
   show('changed',false)
   const notice=byId('notice')
   notice.innerHTML=!a?'<p>Выберите вид службы. Расчёт предназначен для увольнения с контракта или со службы со специальным званием. Для срочной службы действуют другие правила.</p>':
    military?'<small>По контракту. Для периода мобилизации действуют особые основания увольнения. Уточните их в кадровой службе.</small>':''
   byId('links').innerHTML=references(a)
   if(!a)return
   if(project&&!project.auto(a)){
    notice.innerHTML+='<small>В профиле есть периоды с другим порядком зачёта. Уточните стаж для пособия по документам.</small>'
   }
   const reasons=[...rankGrounds[group],...(military?[]:['retirement']),'eligible','excluded']
   byId('reason').replaceChildren(new Option('Пока не знаю',''),...reasons.map(id=>
    new Option(id==='cuts'&&military?'Организационно-штатные мероприятия':grounds[id],id)))
   byId('exclusions').textContent=military?
    'Например, при невыполнении условий контракта или утрате доверия пособие не положено. Сверьте полный перечень в ч. 4 ст. 3 закона № 306-ФЗ.':
    'Например, при нарушении условий контракта сотрудником или утрате доверия пособие не положено. Сверьте ч. 8 ст. 3 закона № '+(group==='police'?'247':'283')+'-ФЗ.'
   byId('override').checked=false
   byId('override').closest('label').hidden=!project?.auto(a)
   byId('whyManual').textContent='Укажите стаж именно для единовременного пособия, без округления вверх. Для автоматического сравнения нужны однозначно учитываемые периоды и продолжающаяся служба.'
   byId('award').checked=false
   byId('yearsInput').value=''
   applySalary(same?$('post').value:'',same?$('rank').value:'')
   const draft=load('vp_income',null)?.draft
   const other=draft&&!draft.linked&&draft.month===min.slice(0,7)&&pick(draft.agency,draft.type)===a&&draft.post&&draft.rank
   show('payroll',!!other)
   byId('payroll').onclick=()=>{
    if(!other)return
    applySalary(draft.post,draft.rank)
    byId('salary').open=true
    update()
   }
   if(other&&(!value('post')||!value('rank')))applySalary(draft.post,draft.rank)
   byId('leave').innerHTML=military?
    '<small>За дополнительные сутки отдыха при особых мероприятиях возможна компенсация по рапорту. Проверьте право и сумму в финансовой службе. Не переносите сюда остаток обычного отпуска.</small>'+
    field('days','Одобрено дополнительных суток отдыха','0','numeric')+field('rate','Сумма за сутки по документам, ₽'):
    '<small id="sep-leaveNote"></small>'+field('days','Дней неиспользованного отпуска по приказу','0','numeric')+
    (a[0]==='МВД'?field('extras','Ежемесячные выплаты сверх двух окладов, ₽','Введите сумму, в том числе 0')+
     '<small>На дату приказа. Если оклады отличаются или приказ издан в другом году, оставьте дни пустыми и внесите сумму из листка в другие разовые выплаты.</small>':
     field('rate','Сумма за день по документам, ₽'))
   resetProof()
   selectSecond()
  }
  function resetProof(){
   byId('noPension').checked=false
   for(const k of ['days','rate','extras','kit','move','more'])if(byId(k))byId(k).value=''
  }
  function compensation(a,salary,day){
   const days=count(value('days')||'0',999,'количество дней')
   let rest=0,formula=''
   if(days&&a[0]==='МВД'){
    const base=salary+amount(value('extras'),'Ежемесячные выплаты')
    const result=leave(days,day.getUTCFullYear(),base)
    rest=result.total
    formula=rub(base)+' × 12 / '+result.length+' × '+days+' дн.'
   }else if(days){
    const rate=amount(value('rate'),'Сумма за день')
    if(!rate)throw Error('Для указанных дней нужна подтверждённая сумма за день.')
    rest=days*rate
    formula=rub(rate)+' × '+days+' дн.'
   }
   const rows=[
    [a[2]==='mil'?'За дополнительные сутки отдыха':'За неиспользованный отпуск',rest],
    ['Вещевое имущество',amount(value('kit'),'Вещевое имущество',true)],
    ['Проезд и перевозка',amount(value('move'),'Проезд и перевозка',true)],
    ['Другие разовые выплаты',amount(value('more'),'Другие выплаты',true)]
   ].filter(([,n])=>n)
   return {rows,formula,total:rows.reduce((sum,[,n])=>sum+n,0)}
  }
  function describe(row,years){
   const pension=row?line('Для пенсии',displayDays(row.w)):''
   const text=manual()?'По данным кадровой службы':'Для пособия'
   const calendar=manual()?(years==null?'Укажите стаж':years+' '+plural(years,'год','года','лет')):displayDays(row.cal)
   byId('years').innerHTML=line(text,calendar)+pension+
    (row&&row.w>=7200&&years!=null&&years<20?'<small>20 лет для пенсии уже есть. Для семи окладов нужны 20 лет стажа для пособия без льготных множителей.</small>':'')+
    (!manual()&&project.threshold&&years!=null&&years<20?`<small>20 календарных лет ожидаются ${profileDate(project.threshold)} при продолжении службы.</small>`:'')
  }
  function comparison(first){
   const out=byId('versus')
   out.replaceChildren()
   if(!first||manual())return
   if(!validDate('second')){
    out.textContent='Выберите вторую дату в допустимом диапазоне.'
    return
   }
   const {row,benefit,pension,reason,salary,post,rank,award}=first
   const other=project.plan.at(date(value('second')))
   const grant=allowance(Math.floor(other.cal/360),salary,award,reason)
   const otherPension=estimate(other,chosen(),post,rank)
   const item=(d,b,p)=>`<div class="sepPair"><b>${profileDate(d.day)}</b>
    ${line('Календарная',displayDays(d.cal))}${line('Для пенсии',displayDays(d.w))}
    ${line('Пособие · '+b.units+' окл.',rub(b.total))}
    ${line('Пенсия в месяц',p?rub(p.amount):d.pct?d.pct+'%':'До 20 лет')}</div>`
   const change=grant.total-benefit.total
   out.innerHTML=(reason?'':'<p>Предварительно, если будет право на пособие.</p>')+
    item(row,benefit,pension)+item(other,grant,otherPension)+
    line('Разница пособий',difference(change))+
    (pension&&otherPension?line('Разница пенсий в месяц',difference(otherPension.amount-pension.amount)):'')+
    '<small>Из сумм на вторую дату вычтены суммы на первую.</small>'
  }
  let entry=null,first=null
  function update(){
   const a=chosen()
   entry=first=null
   show('saved',false)
   byId('save').disabled=true
   show('rankPay',false)
   show('breakdown',false)
   show('compare',false)
   byId('years').replaceChildren()
   byId('versus').replaceChildren()
   byId('extraLabel').textContent=''
   byId('salaryLabel').textContent='Укажите оба оклада'
   byId('error').textContent=''
   const out=byId('result')
   const matchingService=!!a&&a===agencyOf(project?.active)
   if(byId('calendarDate'))show('calendarDate',!!a&&!manual())
   if(byId('pensionDate'))show('pensionDate',matchingService)
   if(!a){out.textContent='Для оценки выберите ведомство и вид службы.';return}
   const group=a[2],reason=value('reason'),excluded=reason==='excluded'
   byId('award').closest('label').hidden=excluded
   show('awardHint',!excluded)
   const award=!excluded&&checked('award')
   show('enterYears',manual())
   if(byId('leaveNote')){
    const full=reason==='retirement'||rankGrounds[group].includes(reason)
    byId('leaveNote').textContent=(reason?(full?'Основной отпуск за год увольнения компенсируется полностью в части неиспользованных дней.':'По общему правилу основной отпуск за год увольнения компенсируется пропорционально периоду службы.'):'Объём компенсации зависит от основания увольнения.')+' Укажите дни по приказу с учётом уже использованного отпуска.'
   }
   show('transfer',reason==='transfer')
   try{
    if(!validDate('day'))throw Error('Выберите дату с '+profileDate(now)+' по '+profileDate(date(max))+'.')
    const day=date(value('day'))
    const row=matchingService?project.plan.at(day):null
    describe(row,null)
    const years=manual()?(excluded&&!value('yearsInput')?null:count(value('yearsInput'),99,'полные годы службы')):Math.floor(row.cal/360)
    describe(row,years)
    const post=amount(value('post'),'По должности'),rank=amount(value('rank'),'По званию')
    const salary=post+rank
    if(!post||!rank)throw Error('Каждый из двух окладов должен быть больше нуля.')
    byId('salaryLabel').textContent=rub(salary)
    const benefit=allowance(years,salary,award,reason)
    const pension=estimate(row,a,post,rank)
    const comp=compensation(a,salary,day)
    const total=benefit.total+comp.total
    const baseText=excluded?'По указанному основанию пособие не выплачивается.':
     (years>=20?'От 20 календарных лет · 7 окладов':'Менее 20 календарных лет · 2 оклада')+
     (award?' + 1 за госнаграду.':'.')
    byId('extraLabel').textContent=comp.total?rub(comp.total):'По документам, если положены'
    out.innerHTML=`<span>${icon('wallet',21)} ${reason?'Разовые выплаты до удержаний':'Пособие при наличии права'}</span>
     <strong id="sep-total">${rub(reason?total:benefit.total)}</strong>
     <p>${reason?baseText:'Уточните основание увольнения. Компенсации пока показаны отдельно.'}</p>
     ${row?`<div>${line('Пенсия в месяц',pension?rub(pension.amount):row.pct?row.pct+'% довольствия':'До 20 лет')}</div>`:''}`
    const equation=benefit.units+' × '+rub(salary)
    const details={'Дата увольнения':profileDate(day),'Основание':byId('reason').selectedOptions[0].textContent,
     'Стаж для пособия':years===null?'Не указан':manual()?years+' полных лет по документам':displayDays(row.cal),
     'Оклад по должности':rub(post),'Оклад по званию':rub(rank),
     'Порядок расчёта':baseText,'Пособие':excluded?rub(0):equation+' = '+rub(benefit.total)}
    if(row)details['Пенсионная выслуга']=displayDays(row.w)
    if(pension)details['Оценка пенсии в месяц']=rub(pension.amount)
    if(comp.formula)details['Расчёт за дни']=comp.formula
    for(const [name,n] of comp.rows)details[name]=rub(n)
    details['Итого разово до удержаний']=rub(total)
    byId('breakdown').innerHTML='<h2>Из чего сложилась сумма</h2>'+
     (excluded?'<small>'+baseText+'</small>':line('Два оклада вместе',rub(salary))+line('Пособие · '+equation,rub(benefit.total)))+
     (comp.formula?'<small>'+comp.formula+'</small>':'')+comp.rows.map(([name,n])=>line(name,rub(n))).join('')+
     (reason?line('Всего разово',rub(total)):'<small>Пока основание неизвестно, итог не определён.</small>')+
     (pension?`<small>Прогноз пенсии отдельно. Выслуга даёт ${row.pct}%, надбавка к окладам ${pension.bonus}%. Остальные условия из профиля, без будущей индексации. Проверьте право на пенсию.</small>`:
      row?'<small>Для оценки пенсии в рублях нужны 20 лет пенсионной выслуги и заполненный профиль того же ведомства. Смешанный стаж проверяется отдельно.</small>':'')
    show('breakdown',true)
    const status=rankStatus(group,reason,years,!!row?.pct,checked('noPension'))
    if(status!=='none'){
     show('rankPay',true)
     show('checkRight',status!=='pension')
     const note=status==='pension'?'По периодам уже набрано 20 лет для пенсии. Совмещение с выплатой по званию не предполагаем.':
      status==='check'?'Проверьте все пенсионные основания, включая смешанный стаж. Выплата возможна только без права на пенсию.'+(group==='mil'?' Для военнослужащих требуется гражданство РФ.':''):
      line('В месяц',rub(rank))+line('За 12 месяцев',rub(rank*12))+
      '<small>Отдельно от пособия. Срок начинается на следующий день после исключения из списков. Сумма за год при неизменном окладе и сохранении права. При возобновлении службы условия меняются.</small>'
     byId('rankResult').innerHTML=note
     details['После увольнения']=status==='pay'?rub(rank)+' в месяц, за 12 месяцев '+rub(rank*12):note
    }
    first={row,benefit,pension,reason,salary,post,rank,award}
    show('compare',!manual())
    if(byId('compare').open)comparison(first)
    if(reason){
     entry={kind:'dismissal',agency:a[3],mode:'План на '+profileDate(day),value:total/100,details}
     byId('save').disabled=false
    }else byId('error').textContent='Чтобы сохранить план, выберите основание увольнения.'
   }catch(error){
    out.textContent=error.message
    byId('error').textContent=error.message
   }
  }
  root.onclick=event=>{
   const target=event.target.closest('button')
   if(!target)return
   if(target.dataset.when){
    if(value('day')===target.dataset.when)return
    byId('day').value=target.dataset.when
    changeDay()
   }
   if(target.dataset.second){
    byId('second').value=target.dataset.second
    comparison(first)
   }
  }
  function changeDay(){
   if(validDate('day')){
    const reset=['days','rate','extras','kit','move','more','yearsInput'].some(k=>byId(k)&&value(k))||checked('noPension')
    if(reset)show('changed',true)
    resetProof()
    byId('yearsInput').value=''
    selectSecond()
   }
   update()
  }
  root.oninput=e=>{
   const input=e.target
   if(input.tagName!=='INPUT'||input.type==='checkbox')return
   if(input===byId('days'))show('dayReset',false)
   if(input===byId('day'))changeDay()
   else if(input===byId('second'))comparison(first)
   else update()
  }
  root.onchange=e=>{
   const input=e.target
   if(input.tagName!=='SELECT'&&input.type!=='checkbox')return
   if(input===byId('agency'))setAgency()
   if(input===byId('reason')||input===byId('override')){
    byId('noPension').checked=false
    if(value('reason')==='excluded')byId('award').checked=false
    if(input===byId('reason')&&byId('leaveNote')&&value('days')){
     byId('days').value=''
     show('dayReset',true)
    }
   }
   update()
  }
  byId('compare').ontoggle=e=>{if(e.target===byId('compare')&&e.target.open)comparison(first)}
  byId('plusYear').onclick=()=>{
   const next=addMonths(date(value('day')),12)
   byId('second').value=next>date(max)?max:iso(next)
   comparison(first)
  }
  byId('back').onclick=()=>{
   const selected=value('day')
   go('forecast')
   if($('exitDate')&&selected&&selected>=min&&selected<=max){
    $('exitDate').value=selected
    showExit(false)
    $('exitDate').scrollIntoView({block:'center'})
   }
  }
  byId('save').onclick=()=>{
   if(!entry)return
   const rows=load('vp_history',[])
   if(store('vp_history',[{...entry,date:new Date().toLocaleString('ru-RU')},...rows])){
    show('saved',true)
    byId('save').disabled=true
    entry=null
   }
  }
  setAgency()
  update()
 }
 function references(a){
  const rules=[]
  if(a){
   rules.push(laws[a[2]])
   if(a[2]==='mil'){
    rules.push(['Календарная продолжительность · ст. 3 Положения, указ № 1237','https://legalacts.ru/doc/ukaz-prezidenta-rf-ot-16091999-n-1237/'],
     ['Оклад по званию · п. 4 ст. 23 закона № 76-ФЗ','https://www.consultant.ru/document/cons_doc_LAW_18853/87bf665c6c1b8de1662a5d6a8c6ee86d9e1f3ec9/'],
     ['Дополнительные сутки отдыха · ст. 11 закона № 76-ФЗ','https://www.consultant.ru/document/cons_doc_LAW_18853/8d5c5c67b2afbb7cc8136b994a42aa5374a5b1ac/'],
     ['Особые основания увольнения · указ № 647','https://www.consultant.ru/document/cons_doc_LAW_426999/'])
    if(a[0]==='Минобороны')rules.push(['Пособие · п. 152-157 приказа Минобороны № 727','https://legalacts.ru/doc/prikaz-ministra-oborony-rf-ot-06122019-n-727-ob/'])
   }else if(a[2]==='police'){
    rules.push(['Стаж · ст. 38 закона № 342-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-30112011-n-342-fz-o/'])
    if(a[0]==='МВД')rules.push(['Отпуск · п. 85 и 102-104 приказа МВД № 181','https://legalacts.ru/doc/prikaz-mvd-rossii-ot-31032021-n-181-ob-utverzhdenii/'])
    else rules.push(['Росгвардия · ст. 44 закона № 227-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-03072016-n-227-fz-o/'])
   }else rules.push({
    'ФСИН':['Стаж · ст. 38 закона № 197-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-19072018-n-197-fz-o-sluzhbe-v/'],
    'ФССП':['Стаж · ст. 36 закона № 328-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-01102019-n-328-fz-o-sluzhbe-v/'],
    'МЧС (ГПС)':['Стаж · ст. 38 закона № 141-ФЗ','https://legalacts.ru/doc/federalnyi-zakon-ot-23052016-n-141-fz-o/']
   }[a[0]])
  }
  rules.push(['Выплата оклада по званию · п. 18 постановления № 941','https://legalacts.ru/doc/postanovlenie-pravitelstva-rf-ot-22091993-n-941/'])
  return rules.map(link).join('')
 }
 return {open,render,button,allowance,rankStatus,leave,timeline,pick}
})()
