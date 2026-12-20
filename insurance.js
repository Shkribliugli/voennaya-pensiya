// Проверка общих условий страховой пенсии для получателей военной пенсии.
// Введённые здесь данные не записываются ни в журнал, ни в резервную копию.
const insurance=(()=>{
 const sources=[
  ['Совмещение пенсий · ст. 7 закона № 4468-1','4436/b009292459242be893ccd817e82027deedb4d96b'],
  ['Условия · ст. 8 закона № 400-ФЗ','156525/5dd27159773fa7fc92f129a4a779fecbdd0bafa5'],
  ['Переходный возраст · приложение 6','156525/cf910e14d4aaa0a72a80966dfc1ca31d7a7ce4d9'],
  ['Требования к стажу и баллам · ст. 35','156525/701e0bb2623613143c3553a0de76e7ebc0bc0bcd'],
  ['Какие периоды не входят · ч. 4 ст. 13','156525/e4754fa9b37f76d57bb7995337dc794cb151e3a1'],
  ['Формула страховой пенсии · ст. 15','156525/0bde0d25f313300ec49578103010780cd86a6ebc'],
  ['Исключение фиксированной выплаты · ст. 16','156525/457ffb46608e89e853cc77fa60fbaf1a581f61d9'],
  ['Переходные условия и стоимость балла · ст. 10 закона № 350-ФЗ','308156/b62da3aeb315547b6915beadea02920bd7dd4c41']
 ]
 const el=k=>$('ins-'+k)
 const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3})
 const unit=(n,a,b,c)=>n+' '+plural(n,a,b,c)
 const ageText=m=>[m>=12?unit(Math.floor(m/12),'год','года','лет'):'',m%12?unit(m%12,'месяц','месяца','месяцев'):''].filter(Boolean).join(' ')
 function threshold(sex,birth){
  const born=date(birth)
  const base=sex==='m'?60:55
  const year=born.getUTCFullYear()+base
  // В 2019 и 2020 годах учтена льгота в шесть месяцев (ч. 3 ст. 10 № 350-ФЗ).
  const shift=year<2019?0:year===2019?6:year===2020?18:year===2021?36:year===2022?48:60
  const months=base*12+shift
  const reached=addMonths(born,months)
  const y=reached.getUTCFullYear()
  if(y<2015)return {months,reached,legacy:true}
  return {months,reached,years:Math.min(15,6+y-2015),points:Math.min(30000,6600+(y-2015)*2400)}
 }
 function read(k,max,places,title){
  const t=el(k).value.trim().replace(',','.')
  const [whole,fraction='']=t.split('.')
  if(!/^\d+(\.\d+)?$/.test(t)||fraction.length>places||Number(t)>max)
   throw Error('Проверьте поле «'+title+'». Укажите число от 0 до '+max+(places?', знаков после запятой до '+places+'.':' без дробной части.'))
  return Number(whole)*10**places+Number(fraction.padEnd(places,'0'))
 }
 const rate=day=>day.slice(0,4)==='2026'?15676:null
 const byPoints=(milli,cents)=>Math.round(milli*cents/1000)
 function render(root){
  const previous=Array.from(root.querySelectorAll('input,select'),field=>[field.id,field.value])
  const day=today(),now=date(day)
  const price=rate(day)
  root.innerHTML=`
   <div class="card payBlock">
    <h2>Страховая пенсия по старости</h2>
    <p>Для тех, кто получает военную пенсию за выслугу лет или по инвалидности. Проверьте общие условия по данным Социального фонда России (СФР).</p>
    <label class="payField">Пол<select id="ins-sex"><option value="">Выберите</option><option value="m">Мужчина</option><option value="f">Женщина</option></select></label>
    <label for="ins-birth" class="payField">Дата рождения</label>
    <div class="insDate"><input type="date" autocomplete="off" lang="ru" min="1900-01-01" max="${day}" id="ins-birth"></div>
    <div id="ins-age" role="status"></div>
   </div>
   <div class="card payBlock">
    <h2>Гражданский стаж и баллы</h2>
    <small>Укажите страховой стаж для второй пенсии по выписке из индивидуального лицевого счёта СФР. Уточните исключаемые периоды, если в выписке есть служба.</small>
    <div class="insPair">
     <label class="payField">Полных лет<input id="ins-years" autocomplete="off" inputmode="numeric" placeholder="Лет" maxlength="2"></label>
     <label class="payField">Месяцев<input id="ins-months" autocomplete="off" inputmode="numeric" placeholder="0" maxlength="2"></label>
    </div>
    <label class="payField">Пенсионные баллы (ИПК)<input id="ins-points" inputmode="decimal" autocomplete="off" maxlength="10" placeholder="Например, 32,5"></label>
    <details class="payAdjust"><summary>Какие периоды исключить?</summary>
     <p>При пенсии за выслугу лет исключите все периоды, уже зачтённые в выслугу, даже если они не увеличили сумму военной пенсии. При пенсии по инвалидности исключите периоды службы до её назначения.</p>
     <p>Пенсионные периоды из приложения сюда автоматически не переносятся. Выписку можно запросить на Госуслугах или в СФР.</p>
    </details>
    ${price?'':`<label class="payField">Стоимость балла на сегодня, ₽<input id="ins-price" autocomplete="off" inputmode="decimal" autocomplete="off" placeholder="Уточните в СФР"></label>`}
   </div>
   <div class="card payBlock" id="ins-result" role="status"></div>
   <details class="card incGroup"><summary>Правила и источники</summary>
    <p>Проверяем общий возраст без досрочного назначения и специальных условий, включая госслужбу. Минимум стажа и баллов определяется на дату достижения общего возраста. Право, дату начала выплаты и учёт периодов подтверждает СФР.</p>
    <p>При получении военной пенсии за выслугу лет или по инвалидности вторая пенсия назначается без фиксированной выплаты. Повышение за отложенное обращение отдельно не моделируется.</p>
    ${sources.map(([name,path])=>`<a href="https://www.consultant.ru/document/cons_doc_LAW_${path}/" target="_blank" rel="noopener noreferrer">${name}</a>`).join('')}
   </details>
   <small>Дата рождения и данные из выписки используются только на этом экране. Они не сохраняются в истории и не прибавляются к военной пенсии.</small>`
  function update(){
   const out=el('result'),age=el('age')
   age.replaceChildren()
   let rules=null
   try{
    const birth=el('birth'),sex=el('sex').value
    if(!birth.validity.valid)throw Error('Проверьте дату рождения.')
    if(birth.value&&sex){
     rules=threshold(sex,birth.value)
     age.innerHTML=line('Общий возраст',ageText(rules.months))+line('Дата достижения',profileDate(rules.reached))+
      '<small>'+(rules.reached>now?'До этой даты '+countdown(now,rules.reached)+'.':'Общий возраст уже достигнут.')+'</small>'
    }
    const parts=[]
    if(rules?.legacy)parts.push('<p>Общий возраст достигнут до 2015 года. Уточните условия назначения в СФР.</p>')
    else if(!rules)parts.push('<p>Для проверки требований укажите пол и дату рождения.</p>')
    const years=el('years').value.trim()?read('years',99,0,'Полных лет'):null
    const months=el('months').value.trim()?read('months',11,0,'Месяцев'):0
    const points=el('points').value.trim()?read('points',9999,3,'Пенсионные баллы'):null
    if(rules&&!rules.legacy){
     const missing=years===null?null:rules.years*12-years*12-months
     const gap=points===null?null:rules.points-points
     parts.push(line('Стаж · минимум '+ageText(rules.years*12),missing===null?'Укажите стаж':missing>0?'Нужно ещё '+ageText(missing):'Достаточно'))
     parts.push(line('ИПК · минимум '+fmt(rules.points/1000),gap===null?'Укажите баллы':gap>0?'Нужно ещё '+fmt(gap/1000):'Достаточно'))
     if(missing!==null&&gap!==null&&missing<=0&&gap<=0&&rules.reached<=now)
      parts.push('<p>По вашим данным общие условия выполнены. Подтвердите право и порядок обращения в СФР.</p>')
     else parts.push('<small>Стаж и баллы сравниваются с минимумом на дату достижения общего возраста. Будущие начисления не включены.</small>')
    }
    const value=price??(el('price').value.trim()?read('price',99999,2,'Стоимость балла'):null)
    if(value===0)throw Error('Стоимость балла должна быть больше нуля.')
    if(value!=null&&points!==null){
     parts.push('<div class="insEstimate"><span>По баллам в ценах на '+profileDate(now)+'</span><strong id="ins-total">'+money(byPoints(points,value)/100)+'</strong><small>'+
      fmt(points/1000)+' × '+money(value/100)+(price?'':' по введённой стоимости')+'. Без фиксированной выплаты.</small></div>'+
      '<small>Это стоимость указанных баллов за месяц. Она не подтверждает право на пенсию или сумму будущего назначения.</small>')
    }else parts.push('<p>Для оценки в рублях введите '+(points===null?'ИПК':'стоимость балла из СФР')+'.</p>')
    out.innerHTML='<h2>Проверка условий</h2>'+parts.join('')
   }catch(error){out.textContent=error.message}
  }
  for(const [id,value] of previous)if(id!=='ins-price')$(id).value=value
  root.oninput=update
  root.onchange=update
  update()
 }
 return {render,threshold,rate,byPoints}
})()
