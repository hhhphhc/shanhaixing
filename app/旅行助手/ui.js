'use strict'
const icons={
 metro:'M6 18h12a2 2 0 002-2V6c0-4-16-4-16 0v10a2 2 0 002 2zM5 11h14M12 4v7M8 14.5h.2M16 14.5h.2M8 18l-3 3M16 18l3 3',
 train:'M3 18h17c2 0 1-3-1-5L12 6a7 7 0 00-4-1H3m0 4h11M3 13h15M3 21h18M7 5v4',
 bag:'M5 6h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2zM9 6V3h6v3M8 7v12M16 7v12',
 wallet:'M20 8V5L6 3a3 3 0 00-3 3v12a3 3 0 003 3h15V8H6a3 3 0 01-3-3M21 12h-5a2.5 2.5 0 000 5h5M16 14.5h.1',
 pin:'M19 10c0 4-7 11-7 11S5 14 5 10a7 7 0 1114 0zM14.6 10a2.6 2.6 0 11-5.2 0 2.6 2.6 0 115.2 0z',
 info:'M21 12a9 9 0 11-18 0 9 9 0 1118 0zM12 11v6M12 7.5h.01',
 route:'M5 7a2 2 0 110-4 2 2 0 010 4zM7 5h9a3.5 3.5 0 010 7H8a3.5 3.5 0 000 7h9M19 17a2 2 0 110 4 2 2 0 010-4',
 swap:'M7 20V4l-4 4M17 4v16l4-4',arr:'M5 12h14m-5-5 5 5-5 5',chev:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',
 time:'M21 12a9 9 0 11-18 0 9 9 0 1118 0zM12 6v6l4 2',
 moon:'M20 14A9 9 0 0110 3a9.3 9.3 0 1010 11zM18 3v5m-2.5-2.5h5',
 search:'M17.5 10.5a7 7 0 11-14 0 7 7 0 1114 0zM16 16l5 5',
 lines:'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M11 16v4',
 star:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z',
 history:'M3 5v5h5M3 10a9 9 0 119 11 9 9 0 01-8-5M12 7v5l4 2',
 link:'M13 4h7v7M20 4l-9 9M9 5H4v15h15v-5',plus:'M12 5v14M5 12h14',
 ring:'M21 12a9 9 0 11-18 0 9 9 0 1118 0zM16 12a4 4 0 11-8 0 4 4 0 118 0M5.5 5.5L9 9M15 15l3.5 3.5M5.5 18.5L9 15M15 9l3.5-3.5',
 budget:'M4 5h16v14H4zM8 5V3M16 5V3M8 10h8M8 14h5',check:'M4 12l5 5L20 6',
 book:'M5 3h14v18l-7-4-7 4z',map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',edit:'M4 20l4-1 12-12-3-3L5 16zM14 7l3 3',
 spark:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z'
}
const icon=k=>'<svg class="i" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
const btn=(action,text,cls='',v='',label='')=>'<button type="button" data-act="'+action+'" data-v="'+esc(v)+'" class="'+cls+'" '+(label?'aria-label="'+esc(label)+'"':'')+'>'+text+'</button>'
const field=(title,id,v='',type='text',attrs='')=>'<label>'+title+'<input id="'+id+'" type="'+type+'" value="'+esc(v)+'" '+attrs+'></label>'
const num=(title,id,v,attrs='')=>field(title,id,v,'number','inputmode="decimal" min="0" step="0.01" '+attrs)
const ck=(t,id,x)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(x?'checked':'')+'>'+t+'</label>'
const select=(title,id,opts,pick)=>'<label>'+title+'<select id="'+id+'">'+opts.map(([v,t])=>'<option value="'+esc(v)+'" '+(v===pick?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
const tabs=(act,opts,v)=>'<div class="tabs">'+opts.map(([id,s])=>btn(act,s,id===v?'on':'',id)).join('')+'</div>'
const card=(html,cls='')=>'<div class="card '+cls+'">'+html+'</div>'
const heading=(t,b='')=>'<div class="boxhead"><h2>'+t+'</h2>'+b+'</div>'
const columns=(a,b)=>'<div class="columns"><section>'+a+'</section><section>'+b+'</section></div>'
const empty=(k,t,s)=>'<div class="empty">'+icon(k)+'<h3>'+t+'</h3><p>'+s+'</p></div>'
const chip=(t,c='')=>'<span class="chip '+c+'">'+esc(t)+'</span>'
const tool=(act,k,txt,tip,v='')=>btn(act,'<span>'+icon(k)+txt+'</span><span class="more">'+tip+icon('chev')+'</span>','tool',v)
const actions={}
let page='metro',lastFocus=null,backAction=null
function closeSheet(){
 if($('overlay').hidden)return
 $('overlay').hidden=true;document.body.classList.remove('blocked');$('inner').innerHTML='';backAction=null
 if(lastFocus&&lastFocus.isConnected)lastFocus.focus({preventScroll:true})
 lastFocus=null
}
function modal(title,html,back){
 if($('overlay').hidden)lastFocus=document.activeElement
 $('sheetTitle').textContent=title;$('inner').innerHTML=html;$('overlay').hidden=false
 document.body.classList.add('blocked');$('inner').scrollTop=0;backAction=back||null
 $('close').focus({preventScroll:true})
}
function closeOne(){
 if(backAction){const callback=backAction;backAction=null;callback()}else closeSheet()
}
function mobileBack(){
 if(!$('overlay').hidden){closeOne();return true}
 if(page!=='metro'){navigate('metro');return true}
 if(window.scrollY>70){window.scrollTo(0,0);return true}
 return false
}
function showError(e){const el=$('err');if(el){el.textContent=e.message;el.scrollIntoView({block:'nearest'})}else toast(e.message)}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]')
 if(!b||b.disabled)return
 const fn=actions[b.dataset.act]
 if(fn)try{fn(b.dataset.v,b)}catch(err){console.error(err);toast(err.message)}
})
$('close').onclick=$('shade').onclick=closeOne
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('overlay').hidden){e.preventDefault();closeOne()}})
const cityCode={上海:'sh',北京:'bj',杭州:'hz'}
const cityMap={};cityNames.forEach(c=>{cityMap[c]={lines:cityLines(c),stops:cityStops(c)}})
const metroState=load('metro',{city:'上海',trips:{}})
if(!cityNames.includes(metroState.city)||!metroState.trips){metroState.city='上海';metroState.trips={}}
const ms=metroState
function pair(){
 const c=ms.city,ids=cityMap[c].stops
 if(!ms.trips[c]||!ms.trips[c].every(k=>ids.includes(k)))ms.trips[c]=hubExamples[c].map(n=>cityCode[c]+':'+n)
 return ms.trips[c]
}
let night=Object.assign({},defaultNight,{day:todayCN()}),choice=0,historyList=load('history',[]),faves=load('favorites',[])
const nameOf=id=>stationNames.get(id)||'待选站点'
function useMetro(a,b,time){
 ms.city=metroNames.get(a);ms.trips[ms.city]=[a,b];save('metro',ms)
 night=Object.assign({},defaultNight,{day:todayCN()},time||{})
 choice=0;closeSheet();navigate('metro')
}
const colors={
 sh:['','#ba2032','#4d8317','#8d7300','#604091','#8f438c','#b42c55','#b94f09','#147eaa','#337399','#795b9f','#8c3442','#08705b','#b64a87','#606523','#867342','#087c72','#a05843','#8c5c36'],
 bj:['','#ac3430','#315880','#b53231','#08766f','#9e2474','#986721','#b65818','#0d775c','#6b8228','#147eaa','#ac414e','#99572c','#907206','#9c5e5c','#6b4381','#477943','#048381','#236787','#876480'],
 hz:['','#c93554','#b95b05','#967200','#5a8626','#127397','#1679a6','#a84d24','#97314b','#a45c23','#945f48','','','','','','#b24f11','','','#068075']
}
function lineColor(line){
 const n=parseInt(line.slice(3));return (colors[line.slice(0,2)]||[])[n]||'#176b5d'
}
function lineBadge(line){return '<span class="line" style="--linecolor:'+lineColor(line)+'">'+esc(mp.labels.get(line))+'</span>'}
function setHead(title,sub,city){
 $('headline').textContent=title;$('subline').textContent=sub
 $('actions').innerHTML=(city?btn('city',icon('pin')+ms.city+icon('down'),'city'):'')+btn('about',icon('info'),'','','数据说明')
}
function saveHistory(){
 const [a,b]=pair()
 if(a===b||!a||!b)return
 historyList=uniq([a+'|'+b,...historyList]).slice(0,10);save('history',historyList)
}
function showRoute(){
 const [a,b]=pair(),rs=routes(a,b),key=a+'|'+b
 if(!rs.length)return card(empty('route','请选择不同的起点和终点','换个站点，就可以重新查路线。'))
 if(choice>=rs.length)choice=0
 const r=rs[choice],minsAll=rideMinutes(r,night)
 const fee=r.price.fare,star=faves.includes(key)
 const title=rs.length===1?'推荐路线':choice?'少站数':'少换乘'
 const time=night.time?nightCheck(r,night.day,mins(night.time),night.exit,night.change,night.wait):null
 let html=rs.length>1?tabs('routeOption',[['0','少换乘'],['1','少站数']],String(choice)):''
 html+='<div class="between"><div class="metric">'+r.count+' <small>站</small>　'+(r.legs.length===1?'直达':(r.legs.length-1)+' <small>次换乘</small>')+'</div><div class="right"><span class="price">'+(fee==null?'待核价':'约 ¥'+fee)+'</span></div></div>'
 html+='<div class="fine top">'+(Number.isFinite(minsAll)?'全程估计 '+duration(minsAll)+'（含候车）':'用时待核')+' · '+esc(r.price.items.join(' + '))+'</div>'
 if(time)html+='<details open class="notice '+(time.unknown||time.margin<10?'warn':'')+'"><summary>末班核对　'+esc(time.text)+'</summary><p>'+esc(night.day)+' '+night.time+' 抵达，预留出站 '+night.exit+' 分钟。</p>'+time.trace.map(t=>'<p>'+esc(t)+'</p>').join('')+'<small>按常规运营日判断。请再核对临时调整、实际末班终点和站台公告。</small></details>'
 html+='<div class="journey">'+r.legs.map((l,i)=>'<div class="node" style="--linecolor:'+lineColor(l.line)+'">'+esc(nameOf(l.from))+(i?'<span class="transfer">换乘 '+night.change+' 分</span>':'')+'</div><div class="ride" style="--linecolor:'+lineColor(l.line)+'"><div>'+lineBadge(l.line)+'往 '+esc(nameOf(l.toward))+' 方向</div><div class="between">'+btn('via',l.via.length+' 站 '+icon('down'),'more',i)+btn('timetable',icon('time')+'站点时刻','',l.from+'|'+l.line)+'</div><div id="via'+i+'" hidden class="stationRead">'+l.via.map(k=>'<span>'+esc(nameOf(k))+'</span>').join('')+'</div></div>').join('')+'<div class="node" style="--linecolor:#d88441">'+esc(nameOf(b))+'</div></div>'
 html+='<div class="hr"></div><div class="between">'+btn('fav',icon('star')+(star?'已收藏':'收藏路线'),star?'gold':'',key)+btn('fareToCost',icon('plus')+'计入预算','',fee==null?'':fee)+'</div>'
 return heading(title,btn('routeInfo','估算说明 '+icon('info'),'more'))+card(html)
}
function renderMetro(){
 const [a,b]=pair(),city=cityMap[ms.city]
 setHead('地铁换乘',city.lines.length+' 条线路  ·  '+city.stops.length+' 个站点',true)
 const stops='<div class="stops"><div>'+[a,b].map((id,i)=>btn('pick','<span></span><em>'+(i?'到达':'出发')+'</em>'+esc(nameOf(id)),'stoprow',i)).join('')+'</div>'+btn('swap',icon('swap'),'swap','','交换起点终点')+'</div>'
 const form=card(stops+tool('night','moon','末班核对',night.time?esc(night.day.slice(5))+' '+night.time:'设置到站时间')+btn('find',icon('search')+'查询路线','primary big wide'),'entry')
 const short='<div class="quick">'+btn('timetable',icon('time')+'站点时刻','',a)+btn('lines',icon('map')+'线路站序')+btn('saved',icon('star')+'常用路线')+'</div>'
 $('main').innerHTML=columns(form+short,'<div id="results">'+showRoute()+'</div>')+'<div class="endnote">三城地铁 · '+esc(dbData.updated)+' 快照<br>© OpenStreetMap contributors · ODbL 1.0</div>'
}
actions.city=()=>modal('切换城市',cityNames.map(c=>btn('changeCity','<span>'+c+'<small>'+cityMap[c].lines.length+' 条线路 · '+cityMap[c].stops.length+' 个站点</small></span>'+icon(c===ms.city?'check':'chev'),'listbtn',c)).join(''))
actions.changeCity=c=>{ms.city=c;choice=0;pair();save('metro',ms);closeSheet();renderMetro();window.scrollTo(0,0)}
const aliases={上海:'sh:上海火车站',上海站:'sh:上海火车站',虹桥:'sh:虹桥火车站',杭州站:'hz:城站',杭州东站:'hz:火车东站',杭州南站:'hz:火车南站',杭州西站:'hz:火车西站',北京北站:'bj:西直门',北京丰台站:'bj:丰台站',北京朝阳站:'bj:朝阳站'}
const aliasPairs=Object.entries(Object.assign({},railwayMetro,aliases))
let picker
function openPicker(i,callback,city=ms.city){
 const ids=cityMap[city].stops,lines=cityMap[city].lines
 picker={i,callback,city}
 modal(city+' · '+(i===2?'查站点时刻':i?'选择到达站':'选择出发站'),'<div class="pin"><input id="qMetro" type="search" autocomplete="off" aria-label="站名" placeholder="输入站名或火车站名"><div class="pills scroll top" id="pickFilters"></div></div><div id="stationChoices"></div>')
 let filter=''
 function update(){
   const q=val('qMetro').toLowerCase()
   $('pickFilters').innerHTML=[['','全部'],...lines.map(k=>[k,mp.labels.get(k)])].map(([k,t])=>btn('pickLine',esc(t),filter===k?'on':'',k)).join('')
   let hits=ids.filter(id=>(!filter||atStops(id).includes(filter))&&(!q||nameOf(id).toLowerCase().includes(q)||aliasPairs.some(([key,v])=>v===id&&key.toLowerCase().includes(q))))
   const railIds=Object.values(railwayMetro)
   function rank(id){return nameOf(id)===q?0:nameOf(id).startsWith(q)&&q?1:railIds.includes(id)?2:3}
   if(filter&&!q){const seq=[...mp.paths.values()].find(p=>p.line===filter).seq;hits.sort((a,b)=>(seq.includes(a)?seq.indexOf(a):9999)-(seq.includes(b)?seq.indexOf(b):9999))}
   else hits.sort((a,b)=>rank(a)-rank(b)||nameOf(a).localeCompare(nameOf(b),'zh-CN'))
   $('stationChoices').innerHTML=(hits.length?'<small>'+hits.length+' 个站点</small>':'<p class="empty">当前筛选下没有匹配的车站</p>')+hits.map(id=>btn('stationChosen','<span>'+esc(nameOf(id))+'<small>'+esc(atStops(id).map(x=>mp.labels.get(x)).join(' · '))+'</small></span>'+icon('chev'),'listbtn',id)).join('')
   $('inner').scrollTop=0
 }
 $('qMetro').oninput=update;actions.pickLine=k=>{filter=k;update()};update()
}
actions.pick=v=>openPicker(+v,id=>{pair()[+v]=id;choice=0;save('metro',ms);closeSheet();renderMetro()})
actions.stationChosen=id=>picker.callback(id)
actions.swap=()=>{pair().reverse();choice=0;save('metro',ms);renderMetro()}
actions.find=()=>{saveHistory();$('results').innerHTML=showRoute();if(innerWidth<900)$('results').scrollIntoView({block:'start'})}
actions.routeOption=i=>{choice=+i;$('results').innerHTML=showRoute()}
actions.via=i=>{$('via'+i).hidden=!$('via'+i).hidden}
actions.fav=key=>{const has=faves.includes(key);faves=has?faves.filter(k=>k!==key):[key,...faves];save('favorites',faves);$('results').innerHTML=showRoute();toast(has?'已取消收藏':'已加入常用路线')}
actions.saved=()=>{
 function list(rows){return rows.map(key=>{const [a,b]=key.split('|');return btn('restoreRoute','<span>'+esc(nameOf(a))+' → '+esc(nameOf(b))+'<small>'+esc(metroNames.get(a))+'</small></span>'+icon('chev'),'listbtn',key)}).join('')||'<p class="cap">暂无记录</p>'}
 modal('常用路线',heading('我的收藏')+list(faves)+heading('最近查询',historyList.length?btn('clearHistory','清空','more'):'')+list(historyList))
}
actions.clearHistory=()=>{historyList=[];save('history',[]);actions.saved()}
actions.restoreRoute=k=>useMetro(...k.split('|'))
actions.night=()=>{
 modal('核对地铁末班','<div class="notice">如果从火车换地铁，请填列车抵达时间。已在地铁站时，出站耗时可以填 0。均按北京时间。</div><div class="pair">'+field('到达日期','nday',night.day,'date')+field('到达时间','ntime',night.time||nowCN().slice(11,16),'time')+'</div><div class="trio top">'+num('出站 / 分','nexit',night.exit)+num('换乘 / 分','nchange',night.change)+num('候车 / 分','nwait',night.wait)+'</div><div id="err" class="error"></div><div class="actions">'+btn('clearNight','关闭核对','minor')+btn('applyNight','核对末班','primary')+'</div>')
}
actions.clearNight=()=>{night=Object.assign({},defaultNight,{day:todayCN()});closeSheet();renderMetro()}
actions.applyNight=()=>{try{
 if(!validDate(val('nday'))||!validTime(val('ntime')))throw Error('请填入有效日期和时间。')
 night={day:val('nday'),time:val('ntime'),exit:intRange(val('nexit'),0,240),change:intRange(val('nchange'),0,180),wait:intRange(val('nwait'),0,180)}
 closeSheet();renderMetro();actions.find()
}catch(e){showError(e)}}
actions.routeInfo=()=>modal('估算说明','<p>对比少换乘、少站数两种路线。普通线按最短计费里程估票价，机场线与西郊线另算，不含换乘出站重新购票或优惠。</p><div class="notice">按线路距离估时，杭州 19 号线按每分钟 1,000 米，其他线路约 550 米。每段候车 '+night.wait+' 分，换乘步行 '+night.change+' 分。路线用时不含进站和出站。</div><p>末班核对会额外计入到站后走到站台的时间。凌晨 3 点前归入上一运营日。北京按逐班参考，沪杭以首末班为主，不代表每一班都能直达。请以运营方当天信息为准。</p>')
function timeHTML(id,l){
 const rows=tickets.timetable.get(l+'|'+id)||[]
 return '<div class="top">'+lineBadge(l)+'</div>'+rows.map(([dir,days,f,e,ts])=>{
 const last=dir.endsWith('往'+nameOf(id))||dir.endsWith('往'+nameOf(id)+'方向')
 return '<div class="ttrow"><div class="between"><b>'+esc(dir)+'</b>'+chip(days+(last?' · 到站':''),'tag')+'</div><div class="grid"><div>首 '+ttClock(f)+'</div><div>末 '+ttClock(e)+'</div></div>'+(ts?'<details><summary>查看'+(l.startsWith('bj:')?'逐班时刻':'已收录班次')+'</summary><div class="times">'+ts.split(',').map(t=>'<span>'+ttClock(t)+'</span>').join('')+'</div></details>':'')+'</div>'
 }).join('')
}
actions.timetable=raw=>{
 const [id,line]=raw.split('|')
 modal(nameOf(id)+' · 时刻表',btn('anotherStation',icon('search')+'查其他车站','btn wide')+'<div class="notice">次日表示跨过午夜。节假日、区间车和临时调整请按车站公告核对。</div>'+(line?[line]:atStops(id)).map(l=>timeHTML(id,l)).join(''))
}
actions.anotherStation=()=>openPicker(2,k=>actions.timetable(k))
actions.lines=k=>{
 let lines=cityMap[ms.city].lines,l=k||lines[0]
 modal(ms.city+' · 线路站序','<div class="pin">'+select('选择线路','linePick',lines.map(id=>[id,mp.labels.get(id)]),l)+'</div>'+[...mp.paths.values()].filter(p=>p.line===l).map((p,i)=>'<details '+(!i?'open':'')+'><summary>'+esc(nameOf(p.seq[0]))+' → '+esc(nameOf(p.loop?p.seq[0]:p.seq.at(-1)))+' · '+p.seq.length+' 站</summary>'+p.seq.map((id,j)=>btn('lineTime','<span>'+String(j+1).padStart(2,'0')+'　'+esc(nameOf(id))+'</span>'+icon('time'),'listbtn',id+'|'+l)).join('')+'</details>').join(''))
 $('linePick').onchange=()=>actions.lines(val('linePick'))
}
actions.lineTime=k=>{actions.timetable(k);backAction=()=>actions.lines(k.split('|')[1])}

