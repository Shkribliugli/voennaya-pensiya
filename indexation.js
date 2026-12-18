// Показываем эффект одной нормы при неизменных параметрах выбранного расчёта.
const indexRules=[
 {id:'share',day:'2026-10-01',title:'Доля',sources:[
  ['Ст. 43 закона № 4468-1','https://www.consultant.ru/document/cons_doc_LAW_4436/c253b230820591b16e65ae16f1a1f668ddd7255c/'],
  ['Ст. 1 закона № 433-ФЗ','https://www.consultant.ru/document/cons_doc_LAW_550251/3d0cac60971a511280cbba229d9b6329c07731f7/'],
  ['Ст. 40 закона № 357-ФЗ','https://www.consultant.ru/document/cons_doc_LAW_550042/82cbdb7729d7e6235be3fe2f137a350994f90172/']
 ]},
 {id:'base',day:'2026-04-01',title:'Доплаты',sources:[
  ['СФР · Размер социальной пенсии','https://sfr.gov.ru/grazhdanam/pensionnoe_obespechenie/socialnaya_pensiya/razmer/'],
  ['Постановление № 197','https://www.consultant.ru/document/cons_doc_LAW_527736/'],
  ['Ст. 46 закона № 4468-1','https://www.consultant.ru/document/cons_doc_LAW_4436/a0148d0112089852ead3870222788bee8fa3f360/'],
  ['Ст. 49 закона № 4468-1','https://www.consultant.ru/document/cons_doc_LAW_4436/8ac41a79a51c7c0c4f8d675b82b4cb7de2332d2d/']
 ]}
]
function indexationButton(place){
 return `<button type="button" class="indexLink" id="${place}Index" aria-haspopup="dialog" onclick="openIndexation(this)">${icon('chart',20)}<span>Индексации и оклады</span>${icon('arrow',16)}</button>`
}
function indexProfile(direct){
 if(direct)return last?.formula?{...last.formula,label:last.forecast?'Прогноз для 20 лет выслуги':last.mode}:null
 const plan=servicePlan(periods(),date(today())),pay=profilePay(plan.start)
 if(!pay||(!plan.start.pct&&!plan.threshold))return null
 const future=!plan.start.pct
 const row=scenario(future?plan.at(plan.threshold):plan.start,pay)
 return {...pay,b:row.bonus,pct:row.pct,label:future?'Прогноз на '+profileDate(plan.threshold)+' при 20 годах выслуги':'По текущей выслуге'}
}
// Это же округление использует money() при показе обеих сумм.
const indexNumber=new Intl.NumberFormat('en-US',{useGrouping:false,minimumFractionDigits:2,maximumFractionDigits:2})
const indexCents=value=>Number(indexNumber.format(value).replace('.',''))
function indexDelta(a,b){
 const cents=indexCents(b)-indexCents(a)
 return (cents>0?'+':'')+money(cents/100)
}
function indexCompare(person,kind,post,rank){
 const {p,r,b,pct,c,k}=person
 const calculate=(share,minimum,job=p,title=r)=>pensionParts(job,title,b,pct,share,k,minimum)
 const general=c===93.59||c===97.34
 const beforeShare=Number(defaultShare('2026-09-30')),afterShare=Number(defaultShare('2026-10-01'))
 const april=num(verifiedBase('2026-04-01'))
 if(kind==='share'){
  if(!general)return null
  return {before:calculate(beforeShare,april),after:calculate(afterShare,april)}
 }
 if(kind==='base'){
  // СФР указывает 9 424,12 после повышения в 1,068 раза. Обратный расчёт до копейки.
  const prior=indexCents(april/1.068)/100
  const share=general?beforeShare:c
  return {before:calculate(share,prior),after:calculate(share,april),share}
 }
 if(kind!=='salary')throw Error('Выберите изменение.')
 const minimum=num($('socialBase').value.trim()||'0')
 if(!minimum)throw Error('Укажите расчётный размер пенсии в разделе «Расчёт», чтобы проверить минимум.')
 return {before:calculate(c,minimum),after:calculate(c,minimum,post,rank)}
}
function indexAmounts(result){
 const {before,after}=result
 const delta=indexCents(after.total)-indexCents(before.total)
 const minApplied=[before,after].some(x=>x.raw<x.minimum)
 const note=!delta?(minApplied?'Сумма сохранилась благодаря минимальному размеру пенсии.':'При ваших данных это изменение не влияет на сумму.'):''
 return `<div class="indexResult">
   <small>Разница за месяц</small>
   <strong id="indexDelta">${indexDelta(before.total,after.total)}</strong>
   <div class="indexPair"><div><small>До</small><b id="indexBefore">${money(before.total)}</b></div>
   <div><small>После</small><b id="indexAfter">${money(after.total)}</b></div></div>
  </div>
  ${note?'<p>'+note+'</p>':''}
  <details class="indexBreakdown"><summary>Из чего сложилась разница</summary>
   ${line('Основная пенсия',indexDelta(before.main,after.main))}
   ${line('Доплаты',indexDelta(before.extra,after.extra))}
   ${minApplied?'<small>Минимум учтён до применения районного коэффициента.</small>':''}
   <small>Разница рассчитана по итоговым суммам. При округлении частей возможна разница в копейку.</small>
  </details>`
}
function indexSalary(person){
 const read=(id,old)=>{
  const raw=$(id).value.trim().replace(/\s/g,'')
  if(!raw)return old
  if(!/^\d{1,9}([,.]\d{1,2})?$/.test(raw))throw Error('Укажите оклад в рублях, не более двух знаков после запятой.')
  return num(raw)
 }
 const show=()=>{
  const el=$('indexComparison')
  if(!$('indexPost').value.trim()&&!$('indexRank').value.trim()){
   el.textContent='Укажите хотя бы один новый оклад. Пустое поле оставит прежнюю сумму.'
   return
  }
  try{
   const p=read('indexPost',person.p),r=read('indexRank',person.r)
   if(p+r<=0)throw Error('Сумма окладов должна быть больше нуля.')
   el.innerHTML=indexAmounts(indexCompare(person,'salary',p,r))
  }catch(error){el.textContent=error.message}
 }
 for(const id of ['indexPost','indexRank'])$(id).oninput=show
 show()
}
function openIndexation(opener){
 const direct=opener.id==='resultIndex'
 let person=null
 try{person=indexProfile(direct)}catch{}
 const events=indexRules.filter(rule=>rule.day<=today())
 const dialog=document.createElement('dialog')
 dialog.id='indexDialog'
 dialog.setAttribute('aria-labelledby','indexTitle')
 dialog.innerHTML=`
 <div class="spread"><h2 id="indexTitle">Индексации и оклады</h2><button class="secondary" id="indexClose" aria-label="Закрыть">${icon('close',18)}</button></div>
 <label for="indexChoice">Что сравнить</label>
 <select id="indexChoice">${events.map(e=>`<option value="${e.id}">${profileDate(date(e.day))} · ${e.title}</option>`).join('')}
 <option value="salary">Оклады по документам</option></select>
 <div id="indexBody"></div>`
 document.body.append(dialog)
 const select=$('indexChoice'),body=$('indexBody')
 function draw(){
  const kind=select.value,rule=events.find(e=>e.id===kind)
  const general=person&&[93.59,97.34].includes(person.c)
  let info='',result=null,controls='',action=''
  if(rule){
   if(person)result=indexCompare(person,kind)
   if(kind==='share'){
    info='<b>Доля довольствия выросла с 93,59% до 97,34%.</b> Изменение действует с 01.10.2026. С 01.01.2027 доля остаётся 97,34%. Повторной прибавки в январе нет.'
    if(person&&!general)info+='<p>Вы указали '+person.c.toLocaleString('ru-RU')+'%. Общую ставку к вашей оценке автоматически не применяем. Проверьте право на особую долю.</p>'
    if(person?.c===97.34)info+='<p class="indexApplied">97,34% уже учтено в вашей оценке. Прибавлять разницу ещё раз не нужно.</p>'
    if(person?.c===93.59&&defaultShare()==='97.34'){
     info+='<p>В расчёте сохранено 93,59%. Если к вам применяется общая доля, можно обновить расчёт. История сохранится.</p>'
     action='<button class="full" id="indexApply">Пересчитать с 97,34%</button>'
    }
   }else{
    info='<b>С 01.04.2026 база выросла с 8 824,08 до 9 424,12 ₽.</b> На 6,8% выросли минимум и зависящие от базы выплаты. Когда пенсия выше минимума и таких доплат нет, сумма не меняется.'
    if(result)info+='<p>Для обеих оценок доля довольствия '+result.share.toLocaleString('ru-RU')+'%'+(general?' по состоянию на апрель 2026 года.':' по вашему вводу.')+'</p>'
    if($('care').checked)info+='<p>Отдельную сумму на уход по ст. 45.1 оставляем без изменений. Её индексацию проверьте по документам.</p>'
   }
   if(today()>='2027-04-01')info+='<p>Это сравнение по ставкам 2026 года. Текущую базу проверьте по документам.</p>'
  }else if(person){
   controls=`<label for="indexPost">Новый оклад по должности, ₽</label>
    <input id="indexPost" inputmode="decimal" placeholder="Сейчас ${money(person.p)}" autocomplete="off">
    <label for="indexRank">Новый оклад по званию, ₽</label>
    <input id="indexRank" inputmode="decimal" placeholder="Сейчас ${money(person.r)}" autocomplete="off">
    <div id="indexComparison" role="status"></div>`
   info='Сравнение по вашим суммам. Доля довольствия '+person.c.toLocaleString('ru-RU')+'% и доплаты остаются прежними. Изменения не сохраняются.'
  }
  const who=person?`<p class="indexProfile">${person.preview?'Предварительная оценка. Проверьте право на пенсию.<br>':''}${escW(person.label)} · пенсия ${person.pct}% · надбавка ${person.b}%</p>`:''
  const missing='<p>Для сравнения в рублях выполните расширенный расчёт пенсии или заполните оклады и периоды службы в профиле.</p><button class="full" id="indexEdit">К расчёту пенсии</button>'
  const refs=rule?`<details class="indexSources"><summary>Основания и источники</summary>${rule.sources.map(([label,url])=>`<a href="${url}" rel="noopener noreferrer" target="_blank">${label}</a>`).join('')}</details>`:''
  body.innerHTML=who+controls+(result?indexAmounts(result):'')+'<div class="indexInfo">'+info+'</div>'+action+
   (person?'':missing)+(result?'<small>Сравниваем только выбранное изменение. Оклады, выслуга, районный коэффициент и права на доплаты одинаковы. Доплату за прошедшие месяцы здесь не рассчитываем.</small>':'')+refs
  if(kind==='salary'&&person)indexSalary(person)
  if($('indexEdit'))$('indexEdit').onclick=()=>{dialog.close();go('pension')}
  if($('indexApply'))$('indexApply').onclick=()=>{
   dialog.close()
   useCurrentShare()
   if(direct)$('pf').requestSubmit()
  }
 }
 select.onchange=draw
 $('indexClose').onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 draw()
 dialog.showModal()
}
