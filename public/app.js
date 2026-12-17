const $=s=>document.querySelector(s)
const main=$('main'),nav=$('nav'),dialog=$('dialog'),notice=$('#notice')
const {state:s,places,events,questions,credits}=await fetch('/api').then(r=>r.json()).catch(()=>{
  main.innerHTML='<p>Нет связи с сервером. <a href="/">Повторить</a></p>'
  throw Error('Нет соединения')
})
const all=[...places,...events], item=id=>all.find(x=>x.id===id)
const museum=x=>item(x.parent)||x
const children=m=>events.filter(e=>e.parent===m.id)
const matches=m=>s.chosen.filter(c=>m.access.includes(c))
const count=m=>s.chosen.length?`${matches(m).length}/${s.chosen.length} доступно`:'Все условия'
const label=m=>s.chosen.length?count(m):'Доступность'
let queue=Promise.resolve(),timer
function toast(t){
  notice.textContent=t
  clearTimeout(timer)
  timer=setTimeout(()=>notice.textContent='',2600)
}
function save(){
  const body=JSON.stringify(s)
  queue=queue.then(async()=>{
    const r=await fetch('/api',{method:'PUT',headers:{'Content-Type':'application/json'},body})
    if(!r.ok)throw Error()
  }).catch(()=>{notice.innerHTML='Не удалось сохранить. <button data-a="retry">Повторить</button>'})
}
function toggle(list,v){
  if(list.includes(v))list.splice(list.indexOf(v),1)
  else list.push(v)
}
const icons={arrow:'2ba15dd0eecfda81',prev:'205f74503cda301f',back:'e2778f1760e193a1',pin:'e9206dc88e94ff14',heart:'3424bfa71c7fa1ab',like:'d9f68ef4a4583168',help:'ad5301315f82356a',search:'ef83daf905cf5581',right:'782aeed6529f2b7b',fav:'a45209128c7f2834',gear:'d12b22aa9d93c8e3',list:'c5eaf9e2d4a18c04',active:'017a89170d437e2e',audio:'e4f7afcdc5f5569b',guide:'1f1f2fe407348303',mapfav:'7e5d05789eadc70f',gearActive:'bb2d9047cf16e03d',small:'3948b216dc83c71c',return:'7976c5e08a10b48a',location:'56a28ccf9a1c1e3a',next:'dd3c4ba01e362670'}
const img=(file,alt='')=>`<img draggable="false" alt="${alt}" src="/assets/${file}">`
const icon=k=>k?img(icons[k]+'.svg'):''
const btn=(a,t,k='',cls='',aria=t,attr='')=>`<button data-a="${a}" class="${cls}" aria-label="${aria}" ${attr}>${icon(k)}${t}</button>`
const chip=(a,t,on=false)=>btn(a,t,'','chip',t,`aria-pressed="${on}"`)
const bar=(white=false)=>`<div class="status ${white?'white':''}" aria-hidden="true">9:41<span></span>${(white?['c405257b64ab4982','fafe7cad2bb955eb','4f1cc6d4abdd3dfe']:['f7bd26791d1efb6b','35f344310e3998ca','9cba1ce8d8c3ede0']).map(f=>img(f+'.svg')).join('')}</div>`
let page=s.done?'home':'q0',draft,tab=0,query='',city='',kind='',full=false,selected='',slides={}
const stack=[]
const filtered=()=>places.filter(m=>(!city||m.city===city)&&(!full||matches(m).length===s.chosen.length)&&(!kind||children(m).some(e=>[e.type,...e.tags].includes(kind)))&&[m.city,m.name,m.address,m.about,...children(m).flatMap(e=>[e.name,...e.tags])].join(' ').toLowerCase().replaceAll('ё','е').includes(query.toLowerCase().replaceAll('ё','е').replace(/^(питер|спб)$/,'санкт-петербург')))
function go(p,replace=false){
  if(!replace)stack.push([page,main.scrollTop,selected])
  page=p
  render()
}
function back(){
  const [p,y,id]=stack.pop()||[s.done?'home':'q0',0,'']
  page=p;selected=id;render(y)
}
const requiredIndex=questions.length-1
function choiceOptions(index,state){
  const options=questions[index].slice(2)
  return index===requiredIndex?[...new Set([...options,...state.chosen])]:options
}
function choices(index,state){
  const required=index===requiredIndex
  const options=choiceOptions(index,state)
  const active=required?state.required:state.chosen
  return options.map((c,i)=>chip('choose:'+index+','+i,c,active.includes(c))).join('')||
    '<p>Условия не выбраны. Покажем все музеи.</p>'
}
function questionnaire(n){
  if(!n)return `<div class="welcome"><figure>${img('5224bfa44a8065d0.png','Посетительница на кресле-коляске в галерее')}</figure><div><h1>Найдём музей, в котором вам будет комфортно</h1><p>Выберите важные для вас условия, а мы поможем найти подходящие музеи и выставки</p></div></div>`
  if(!draft)draft=structuredClone(s)
  const [title,hint]=questions[n-1]
  return `<div class="steps" aria-label="Шаг ${n} из 6">${questions.map((_,i)=>`<i class="${i===n-1?'current':''}"></i>`).join('')}</div>
  <div class="question"><h1>${title}</h1><p>${hint}</p><div class="choices">${choices(n-1,draft)}</div></div>`
}
const saved=x=>s.favorites.includes(x.id)
function heart(x,small){
  return btn('love:'+x.id,'',saved(x)?'like':small?'small':'heart','love',(saved(x)?'Убрать из избранного':'В избранное')+' — '+x.name,`aria-pressed="${saved(x)}"`)
}
function photo(x,mode=''){
  const m=museum(x),mini=mode==='mini',hero=mode==='hero'
  const idx=slides[x.id]??0
  const total=x.photos.length
  const dots=Array.from({length:total},(_,i)=>`<i class="${i===idx?'current':''}"></i>`).join('')
  const image=`<img draggable="false" loading="${hero||mode==='preview'?'eager':'lazy'}" alt="${x.name}, фото ${idx+1}" src="/assets/${x.photos[idx]}">`
  return `<div class="photo ${mode}" data-id="${x.id}">
    ${hero&&total===1?'<div class="picture">'+image+'</div>':`<button class="picture" data-a="${hero?'slide':'open'}:${x.id}" aria-label="${hero?'Следующее фото':'Открыть'} — ${x.name}">${image}</button>`}
    ${!mode||mode==='preview'?btn('access:'+m.id,label(m),'','badge'):''}
    ${mini||total<2?'':btn('slide:'+x.id,dots,'','dots',`Фото ${idx+1} из ${total}. Следующий`)}
    ${heart(x,mode==='preview'||(hero&&x.parent))}
  </div>`
}
function card(x,mode=''){
  const m=museum(x)
  return `<article class="${mode}">${photo(x,mode)}
    <button class="info" data-a="open:${x.id}"><strong>${x.name}</strong><small>${mode==='mini'?label(x):x.parent?schedule(x):m.city+', '+m.address}</small>${mode?'':`<span>${m.about}</span>`}</button></article>`
}
const empty=(msg,action,title)=>`<div class="empty"><p>${msg}</p>${btn(action,title,'','chip')}</div>`
function home(){
  const results=filtered().sort((a,b)=>matches(b).length-matches(a).length)
  return `<header>${btn('help','','help','round','Как это работает')}${btn('search','','search','round','Поиск')}</header>
  <h1 class="title">Музеи для вас</h1>
  <div class="row">${btn('edit','Мои условия <small>'+s.chosen.length+'</small>','','chip blue','Мои условия')}
  ${[['kind',kind||'Тип выставки'],['city',city||'Город'],['filters','Фильтры']].map(([a,t])=>btn(a,t+icon('right'),'', 'chip',t)).join('')}${query||full||kind||city?btn('clear','Сбросить','','chip'):''}</div>
  ${query?btn('resetQuery',escapeText(query)+' ×','','chip query','Очистить поиск'):''}
  <div class="catalog">${results.map(m=>card(m)).join('')||(full?empty('Нет музеев с полным совпадением','partial','Показать частичные совпадения'):empty('Нет музеев по вашему запросу','filters','Изменить фильтры'))}</div>
  <p class="note">Перед визитом уточните расписание и доступность нужных залов.</p>`
}
function schedule(x){
  const date=d=>d.split('-').reverse().join('.')
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'})
  if(!x.end)return 'Постоянная экспозиция'
  if(x.end<today)return 'Завершилась '+date(x.end)
  if(x.start>today)return 'С '+date(x.start)+' до '+date(x.end)
  return 'До '+date(x.end)
}
function admission(x){
  const [low,high]=x.price||[]
  const price=low==null?'Цены на сайте':low===high?low?low+' ₽':'Бесплатно':low+'–'+high+' ₽'
  return [price,x.age==null?'':x.age+'+'].filter(Boolean).join(' · ')
}
const external=(url,title,cls='')=>`<a class="${cls}" href="${url}" target="_blank" rel="noopener noreferrer">${title}</a>`
function detail(x){
  const m=museum(x),ev=!!x.parent, options=s.chosen.length?matches(x):x.access
  const section=(title,body)=>`<section><h2>${title}</h2>${body}</section>`
  const row=body=>`<div class="row">${body}</div>`
  const where=x.city+', '+x.address
  const venueNote=x.venueOnly?'Условия указаны для музея. Уточните доступность зала перед визитом.':x.areaNote||''
  const features=ev?section('Условия посещения',`<div class="features">
    <div>${icon('guide')}<strong>${admission(x)}</strong><small>Проверьте льготы и цены перед визитом</small></div>
    <div>${icon('right')}<strong>${schedule(x)}</strong><small>По данным афиши</small></div></div>`):''
  return `<div class="detail">${photo(x,'hero')}<div class="summary"><h1>${x.name}</h1>
  ${ev?btn('open:'+m.id,m.name,'','sub'):''}<small>${where}</small>
  <p>${ev?x.description:m.about}</p>
  <div class="references">${external(x.site,ev?'О выставке':m.id==='m18'?'Музей во ВКонтакте':'Сайт музея')}${btn('sources:'+x.id,'Об источниках')}</div></div>
  ${ev?section('Категории',row(x.tags.map(t=>btn('tag:'+t,t,'','chip')).join(''))):''}
  ${section('Доступность для вас',row(btn('access:'+x.id,count(x),'','chip blue')+options.map(t=>btn('access:'+x.id,t,'','chip')).join(''))+(venueNote?'<p class="note">'+venueNote+'</p>':''))}
  ${ev?features:section('Выставки',children(m).map(e=>card(e,'exhibit')).join(''))}</div>`
}
function sources(x){
  const m=museum(x)
  const images=x.photos.map((f,i)=>{
    const [url,author]=credits[f]||[]
    const title='Фото '+(i+1)
    return url?external(url,title+' · '+escapeText(author||x.name)):'<p>'+title+' · Из макета ПоМузеям</p>'
  }).join('')
  sheet('Об источниках',external(m.source,'Культура.РФ')+(m.accessLink?external(m.accessLink,'Доступность музея'):'')+external(x.site,x.parent?'Выставка':'Музей')+images)
}
function favorites(){
  const lists=[places.filter(saved),events.filter(saved)]
  return `<h1 class="favtitle">Ваши избранные<br>места</h1><div class="tabs">${lists.map((a,i)=>btn('tab:'+i,`<small>${i?'Экскурсии и выставки':'Музеи'}</small><strong>${a.length}</strong>`,'','chip',(i?'Экскурсии и выставки':'Музеи')+' '+a.length,'aria-pressed="'+(tab===i)+'"')).join('')}</div>
  <div class="grid">${lists[tab].map(x=>card(x,'mini')).join('')||empty('Здесь появятся места, которые вы отметите сердцем','home','К музеям')}</div>`
}
let map, mapViewBeforeSelection
const markers=new Map()
function mapView(){
  return `<div class="map"><div class="canvas" aria-label="Карта музеев"></div>
    <div class="map-error" role="status" hidden>Карта не загрузилась. ${btn('retryMap','Повторить')}</div>
    <div class="map-card"></div>
    ${filtered().length?'':empty('Нет музеев по вашему запросу','filters','Изменить фильтры')}</div>`
}
function showPlace(id,animate=true){
  const m=item(id)
  const motion=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  if(!selected && m)mapViewBeforeSelection=[map.getCenter(),map.getZoom()]
  selected=id
  $('.map-card').innerHTML=m?card(m,'preview'):''
  for(const [key,marker] of markers){
    marker.setZIndexOffset(key===id?1000:0)
    if(!key.includes('|'))marker.getElement().setAttribute('aria-pressed',String(key===id))
  }
  if(m){
    const zoom=Math.max(15,map.getZoom())
    const freeHeight=$('.preview').offsetTop
    const offset=(map.getSize().y-freeHeight)/2
    const center=map.unproject(map.project(m.coords,zoom).add([0,offset]),zoom)
    if(motion)map.flyTo(center,zoom,{duration:0.48})
    else map.setView(center,zoom,{animate:false})
  }else if(mapViewBeforeSelection){
    map.setView(...mapViewBeforeSelection,{animate:motion})
    mapViewBeforeSelection=null
  }
}
// Distances in projected CSS pixels stay constant while panning.
function groupPins(pins,zoom){
  const groups=[]
  for(const pin of pins){
    const group={members:[pin],point:map.project(pin.coords,zoom)}
    // A stack is 24px wider than a single circle. Check again after each merge.
    for(let i=0;i<groups.length;){
      const other=groups[i]
      const extra=(group.members.length>1?12:0)+(other.members.length>1?12:0)
      const dx=Math.max(0,Math.abs(group.point.x-other.point.x)-extra)
      if(Math.hypot(dx,group.point.y-other.point.y)>56){i++;continue}
      const a=group.members.length,b=other.members.length
      group.point=group.point.multiplyBy(a).add(other.point.multiplyBy(b)).divideBy(a+b)
      group.members.unshift(...other.members)
      groups.splice(i,1)
      i=0
    }
    groups.push(group)
  }
  return groups
}
function expandGroup(members){
  let zoom=map.getZoom()
  while(zoom<map.getMaxZoom()){
    zoom++
    if(groupPins(members,zoom).length>1)break
  }
  if(groupPins(members,zoom).length===1){
    sheet('Музеи рядом',tags(members.map(m=>btn('pickPin:'+m.id,m.name,'','chip')).join('')))
    return
  }
  selected=''
  mapViewBeforeSelection=null
  $('.map-card').replaceChildren()
  const bounds=L.latLngBounds(members.map(m=>m.coords))
  const target=Math.max(zoom,Math.min(16,map.getBoundsZoom(bounds,false,[88,200])))
  const center=map.unproject(map.project(bounds.getCenter(),target).add([0,40]),target)
  map.flyTo(center,target,{duration:.45,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches})
}
function clusterIcon(members){
  const thumbs={m1:'3c641d6bbc226e8a',m2:'88a39941ca4478f3'}
  const photos=members.slice(0,2).map(m=>img(thumbs[m.id]?thumbs[m.id]+'.png':m.photos[0])).join('')
  return L.divIcon({className:'museum-group',iconSize:[72,48],
    html:`<div class="pin-stack"><b>${members.length}</b>${photos}</div>`})
}
function drawPins(pins){
  const groups=groupPins(pins,map.getZoom())
  const remaining=new Map(markers)
  for(const {members,point} of groups){
    const m=members[0],grouped=members.length>1
    const key=members.map(x=>x.id).join('|')
    if(remaining.delete(key))continue
    const title=grouped?'Музеи рядом ('+members.length+'). Раскрыть группу. '+members.map(x=>x.name).join(', '):m.name
    const marker=L.marker(grouped?map.unproject(point):m.coords,{
      icon:grouped?clusterIcon(members):L.divIcon({className:'museum-pin',iconSize:[48,48],html:img(m.photos[0])}),
      title,autoPanOnFocus:false,zIndexOffset:key===selected?1000:0
    }).addTo(map)
    const el=marker.getElement()
    el.setAttribute('aria-label',title)
    if(!grouped){
      el.dataset.a='select:'+m.id
      el.setAttribute('aria-pressed',String(key===selected))
    }
    const activate=()=>grouped?expandGroup(members):showPlace(selected===m.id?'':m.id)
    el.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();activate()}
    })
    marker.on('click',activate)
    markers.set(key,marker)
  }
  for(const [key,marker] of remaining){
    marker.remove()
    markers.delete(key)
  }
}
function mountMap(){
  const pins=filtered()
  map=L.map($('.canvas'),{zoomControl:false,attributionControl:false,minZoom:3,maxZoom:19})
  L.control.attribution({position:'topright',prefix:false}).addTo(map)
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    maxZoom:19,updateWhenIdle:true
  })
  tiles.on('tileerror',()=>$('.map-error').hidden=false)
  tiles.on('load',()=>$('.map-error').hidden=!$('.leaflet-tile:not(.leaflet-tile-loaded)'))
  tiles.addTo(map)
  if(pins.length)map.fitBounds(pins.map(m=>m.coords),{paddingTopLeft:[36,70],paddingBottomRight:[36,150],maxZoom:15})
  else map.setView((places.find(m=>m.city===city)||places[0]).coords,11)
  drawPins(pins)
  map.on('zoomend',()=>drawPins(pins))
  map.on('click',()=>{if(selected)showPlace('')})
  if(selected)showPlace(selected,false)
}
function settings(){
  const groups=questions.map(([title,hint],index)=>`
    <section aria-labelledby="question-${index}">
      <h2 id="question-${index}">${title}</h2>
      <p>${hint}</p>
      <div class="choices" data-group="${index}">${choices(index,s)}</div>
    </section>`).join('')
  return `<div class="settings"><h1>Параметры</h1>${groups}</div>`
}
const address=m=>encodeURIComponent(m.city+', '+m.address)
function mapLink(m,k){
  if(/Android/i.test(navigator.userAgent)){
    return `<a class="circle" data-a="locate" aria-label="Открыть в картах" href="geo:0,0?q=${address(m)}">${icon(k)}</a>`
  }
  return btn('locate','',k,'circle','Открыть в картах')
}
function mapOptions(m){
  const q=address(m)
  sheet('Открыть в картах',`<p>${m.city}, ${m.address}</p>`+tags(`
    <a class="chip" href="https://maps.apple.com/?q=${q}">Карты Apple</a>
    <a class="chip" href="https://yandex.ru/maps/?text=${q}">Яндекс Карты</a>
    <a class="chip" href="https://www.google.com/maps/search/?api=1&query=${q}">Google Maps</a>`),'maps')
}
function navigation(){
  const b=(a,k,title)=>btn(a,'',k,'circle',title)
  if(page.startsWith('q'))return (page==='q0'?'':btn('back','','prev','circle gray','Назад'))+btn('advance',page==='q0'?'Выбрать условия':page==='q6'?'Завершить':'Дальше','arrow','grow')
  if(item(page)){
    const ev=item(page).parent
    return b('back',ev?'return':'back','Назад')+'<span></span>'+mapLink(item(page),ev?'location':'pin')+external(item(page).site,icon(ev?'next':'arrow')+'Посетить','visit')
  }
  const f=page==='favorites',h=page==='home',prefs=page==='settings'
  return (h?btn('map','На карте','pin','grow'):f||prefs?b('home','list','Списком'):btn('home','Списком','list','grow'))+
  (f?btn('favorites','Избранное','active','grow'):b('favorites',h?'fav':'mapfav','Избранное'))+
  (prefs?btn('settings','Параметры','gearActive','grow','Параметры','aria-current="page"'):b('settings','gear','Параметры'))
}
function render(y=0,animate=true){
  if(animate&&!notice.querySelector('button'))notice.textContent=''
  dialog.close()
  if(map){map.remove();map=null;markers.clear()}
  document.body.classList.toggle('contrast',matchMedia('(prefers-contrast: more)').matches)
  const q=page.startsWith('q'),detailPage=item(page)
  main.className=q?'onboard':page==='map'?'mapping':''
  main.innerHTML=bar(!!detailPage)+(q?questionnaire(+page[1]):detailPage?detail(detailPage):({home,favorites,map:mapView,settings})[page]())
  if(page==='map')mountMap()
  nav.innerHTML=['light','medium','heavy'].map(level=>`<div aria-hidden="true" class="blur ${level}"></div>`).join('')+navigation()
  main.scrollTop=y
  if(animate){
    main.focus({preventScroll:true})
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      main.animate([{opacity:.55,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:270,easing:'ease-out'})
  }
  document.title=($('h1')?.textContent||'Карта')+' — ПоМузеям'
  document.querySelectorAll('.row').forEach(el=>el.onwheel=e=>{
    if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&el.scrollWidth>el.clientWidth){
      const before=el.scrollLeft;el.scrollLeft+=e.deltaY
      if(before!==el.scrollLeft)e.preventDefault()
    }
  })
}
function escapeText(t){const el=document.createElement('span');el.textContent=t;return el.innerHTML}
// The iOS keyboard can shrink and pan the visible area without resizing the page.
function fitSearch(){
  if(!dialog.open || !dialog.classList.contains('search'))return
  const viewport=window.visualViewport
  const height=viewport?.height ?? window.innerHeight
  const bottom=height+(viewport?.offsetTop ?? 0)
  dialog.style.setProperty('--visible-bottom',bottom+'px')
  dialog.style.setProperty('--visible-height',height+'px')
  dialog.classList.toggle('compact',height<340)
}
window.visualViewport?.addEventListener('resize',fitSearch)
window.visualViewport?.addEventListener('scroll',fitSearch)
window.addEventListener('resize',fitSearch)
document.addEventListener('touchmove',e=>{
  if(!dialog.open || !dialog.classList.contains('search') || e.touches.length!==1)return
  if(e.target===dialog || !dialog.contains(e.target) || dialog.scrollHeight<=dialog.clientHeight){
    if(e.cancelable)e.preventDefault()
  }
},{passive:false})

const tags=body=>`<div class="choices">${body}</div>`
function sheet(title,body,mode=''){
  dialog.className=mode
  dialog.innerHTML=`<header><h2 id="modal">${title}</h2>${btn('close','','','round','Закрыть')}</header>${body}`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
function filters(){
  sheet('Фильтры',tags(btn('edit','Мои условия · '+s.chosen.length,'','chip')+btn('kind',kind||'Тип выставки','','chip')+btn('city',city||'Город','','chip')+chip('full','Все условия совпадают',full)+btn('clear','Сбросить фильтры','','chip'))+btn('apply','Показать · '+filtered().length,'','primary'))
}
function contact(x){
  const m={...museum(x),...x}
  return (m.phone?`<a href="tel:+${m.phone}">Позвонить +${m.phone}</a>`:'')+(m.email?`<a href="mailto:${m.email}">${m.email}</a>`:'')
}
function access(x){
  const m=museum(x)
  const unconfirmed=s.required.filter(c=>!x.access.includes(c))
  const missing=s.chosen.filter(c=>!x.access.includes(c)&&!s.required.includes(c))
  const list=a=>a.length?'<ul>'+a.map(c=>'<li>'+c+'</li>').join('')+'</ul>':''
  sheet('Доступность для вас',`<p>${x.venueOnly?'Сведения относятся к зданию музея. ':''}Перед визитом уточните доступность маршрута до нужного зала.</p>
    <strong>${count(x)}</strong>${list(s.chosen.length?matches(x):x.access)}
    ${unconfirmed.length?'<strong>Обязательные условия без подтверждения</strong>'+list(unconfirmed):''}
    ${missing.length?'<strong>Нет подтверждения</strong>'+list(missing):''}
    ${x.facilities.length?'<strong>Подробности</strong>'+list(x.facilities):''}
    ${m.audio?external(m.audio,'Аудиогид музея'):''}
    ${m.story?external(m.story,'Социальная история'):''}
    ${m.walk?external(m.walk,'Тифломаршрут от метро'):''}
    ${external(x.accessSource||m.accessLink||m.source,'Сведения о площадке')}${contact(x)}
    ${btn('edit','Изменить условия','','primary')}`)
}
function advance(){
  if(page!=='q6')return go('q'+(+page[1]+1))
  s.done=true;s.chosen=draft.chosen;s.required=draft.required;draft=null
  save();stack.length=0;selected='';go('home',true)
}
function choose(value,button){
  const [index,i]=value.split(',').map(Number)
  const editing=page==='settings'
  const state=editing?s:draft
  const required=index===requiredIndex
  const condition=choiceOptions(index,state)[i]
  const active=required?state.required:state.chosen
  toggle(active,condition)
  button.setAttribute('aria-pressed',String(active.includes(condition)))
  if(required&&!state.chosen.includes(condition)){
    state.chosen.push(condition)
    if(editing){
      const group=questions.findIndex(q=>q.slice(2).includes(condition))
      $(`[data-group="${group}"]`).innerHTML=choices(group,state)
    }
  }
  if(!required){
    state.required=state.required.filter(c=>state.chosen.includes(c))
    if(editing)$(`[data-group="${requiredIndex}"]`).innerHTML=choices(requiredIndex,state)
  }
  if(editing)save()
}
const requests=new WeakMap()
async function slide(id,dir=1){
  const x=item(id),total=x.photos.length
  const el=$(`.photo[data-id="${id}"]`)
  if(total<2||!el)return
  const index=((requests.get(el)?.index??slides[id]??0)+dir+total)%total
  const request={index}
  requests.set(el,request)
  const frame=new Image()
  frame.draggable=false
  frame.alt=`${x.name}, фото ${index+1}`
  frame.src='/assets/'+x.photos[index]
  let ready=true
  try{await frame.decode()}catch{ready=frame.complete&&frame.naturalWidth>0}
  if(!el.isConnected||requests.get(el)!==request)return
  requests.delete(el)
  if(!ready)return
  slides[id]=index
  const picture=el.querySelector('.picture')
  const previous=[...picture.children]
  picture.append(frame)
  const dots=el.querySelector('.dots')
  if(dots){
    dots.setAttribute('aria-label',`Фото ${index+1} из ${total}. Следующий`)
    Array.from(dots.children).forEach((dot,i)=>dot.classList.toggle('current',i===index))
  }
  // Keep the entire old stack opaque underneath until the new frame covers it.
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    await frame.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'}).finished
  previous.forEach(img=>img.remove())
}
function apply(){
  selected=''
  render()
}
function route(a,v,b){
  const x=item(v)
  switch(a){
    case 'retry':notice.textContent='';return save()
    case 'close':return dialog.close()
    case 'advance':return advance()
    case 'choose':return choose(v,b)
    case 'edit':return go('settings')
    case 'back':return back()
    case 'open':return go(v)
    case 'slide':return slide(v)
    case 'love':
      toggle(s.favorites,v);save()
      if(page==='favorites')return render(main.scrollTop,false)
      b.outerHTML=heart(x,!!b.closest('.preview')||!!(x.parent&&b.closest('.hero')))
      return $(`[data-a="love:${v}"]`).focus({preventScroll:true})
    case 'tab':tab=+v;return render(0,false)
    case 'home':case 'favorites':case 'settings':case 'map':
      stack.length=0;selected='';return go(a,true)
    case 'locate':{
      const current=page, m=item(page)
      if(!b.href)return mapOptions(m)
      // Give Android's geo handler priority. Offer links if the browser stays here.
      const fallback=setTimeout(()=>{
        if(document.hasFocus()&&!document.hidden&&page===current&&!dialog.open)mapOptions(m)
      },1400)
      document.addEventListener('visibilitychange',()=>clearTimeout(fallback),{once:true})
      return
    }
    case 'pickPin':dialog.close();return showPlace(v)
    case 'retryMap':return render(0,false)
    case 'sources':return sources(x)
    case 'access':return access(x)
    case 'help':return sheet('Как это работает','<p>Отметьте важные условия. В последней группе выберите обязательные условия. Изменения в параметрах сохраняются автоматически. Сначала показываем музеи с наибольшим числом совпадений. В списке остаются и те, где часть обязательных условий не подтверждена.</p><p>Число на фото показывает, сколько условий совпало. Нажмите на него для подробностей. Сердце сохраняет место в избранное.</p><p>Данные взяты с Культура.РФ и сайтов музеев. Если условие не подтверждено, оно не учитывается как совпадение.</p>'+btn('edit','Мои условия','','primary'))
    case 'search':
      sheet('Поиск','<form><div class="search-field"><input type="search" enterkeyhint="search" autocomplete="off" maxlength="80" placeholder="Музей, выставка или адрес" aria-label="Поиск"><button type="button" class="round clear-field" data-a="clearField" aria-label="Очистить поиск"></button></div><button class="primary">Найти</button></form>','search')
      fitSearch()
      $('input').value=query
      $('input').focus({preventScroll:true})
      return
    case 'clearField':
      $('input').value=''
      $('input').focus({preventScroll:true})
      return
    case 'resetQuery':query='';return apply()
    case 'filters':return filters()
    case 'partial':full=false;return apply()
    case 'full':full=!full;apply();return filters()
    case 'apply':return apply()
    case 'clear':full=false;kind=city=query='';return apply()
    case 'city':return sheet('Город',tags(chip('setCity','Все города',!city)+[...new Set(places.map(m=>m.city))].map(t=>chip('setCity:'+t,t,city===t)).join('')))
    case 'setCity':city=v||'';return apply()
    case 'kind':return sheet('Тип выставки',tags(['',...new Set(events.flatMap(e=>e.tags))].map(t=>chip('setKind:'+t,t||'Все типы',t===kind)).join('')))
    case 'tag':kind=v;query='';return go('home')
    case 'setKind':kind=v;return apply()
  }
}
document.onsubmit=e=>{if(!e.target.matches('dialog.search form'))return;e.preventDefault();query=$('input').value.trim();apply()}
let start,ignore=false
document.oncontextmenu=e=>{if(e.target.closest('.photo'))e.preventDefault()}
document.onpointerdown=e=>{
  if(e.target.closest('.clear-field'))e.preventDefault()
  document.documentElement.classList.remove('keyboard')
  ignore=false
  const el=e.target.closest('.picture')
  if(el)start={el,x:e.clientX}
}
document.onpointercancel=()=>start=null
document.onpointerup=e=>{
  if(start?.el.matches('.picture')&&Math.abs(start.x-e.clientX)>38){
    ignore=true;slide(start.el.parentElement.dataset.id,start.x>e.clientX?1:-1)
  }
  start=null
}
document.onclick=e=>{
  if(ignore&&e.detail){ignore=false;return}
  if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top)return dialog.close()
  const b=e.target.closest('[data-a]')
  if(b){const [a,v]=b.dataset.a.split(':');route(a,v,b)}

}
document.onkeydown=e=>{
  if(e.key==='Tab')document.documentElement.classList.add('keyboard')
  if(e.key==='Escape'&&!dialog.open){
    if(page==='map'&&selected)showPlace('')
    else if(stack.length)back()
  }
}
render()
