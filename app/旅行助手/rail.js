'use strict'
const info=window.RailInfo||{days:{},stations:[],stamp:''}
const railDays=Object.keys(info.days).sort()
const stationMap=new Map(info.stations.map(x=>[x[1],x]))
const railMemo=load('rail',{day:'',query:'',from:'',to:''})
const defaultDay=()=>info.days[todayCN()]?todayCN():(railDays[0]||todayCN())
if(!info.days[railMemo.day])railMemo.day=defaultDay()
let railDB={day:'',rows:[],stops:{}},railRows=[],railIdx=0,listToken=0
const starredTrains=load('starTrains',[])
const railUrl='https://kyfw.12306.cn/otn/queryTrainInfo/init'
function officialLink(a,b,d,label='去 12306 查票'){
 const u=x=>encodeURIComponent(x)+','+stationMap.get(x)[0]
 const link=a&&b&&stationMap.has(a)&&stationMap.has(b)&&validDate(d)&&a!==b?'https://kyfw.12306.cn/otn/leftTicket/init?linktypeid=dc&fs='+u(a)+'&ts='+u(b)+'&date='+d+'&flag=N,N,Y':'https://www.12306.cn/'
 return '<a class="minor" href="'+esc(link)+'" rel="noreferrer">'+label+icon('link')+'</a>'
}
function readDay(d,fn){
 const req=++listToken
 const fresh=window.scheduleDay?.(d)
 if(fresh){railDB=fresh;fn(true);return}
 if(railDB.day===d){fn(true);return}
 if(!railDays.includes(d)||!validDate(d)){fn(false);return}
 const script=document.createElement('script')
 const done=success=>{script.remove();if(req===listToken)fn(success)}
 window.RailData=(day,rows,stops)=>{if(req===listToken&&day===d&&document.currentScript===script)railDB={day,rows,stops}}
 script.onload=()=>done(railDB.day===d);script.onerror=()=>done(false)
 script.src='rail/'+d+'.js';document.head.appendChild(script)
}
function railStationList(callback,initial){
 modal('选择铁路车站','<div class="pin"><input id="qRailStation" type="search" placeholder="输入站名、城市、拼音或电报码" aria-label="搜索铁路车站" autocomplete="off"></div><div id="railChoices"></div>')
 function update(){
  const q=val('qRailStation').toLowerCase()
  const frequent=['济南','济南西','北京','北京南','上海','上海虹桥','杭州','杭州东','青岛','南京南','广州南','深圳北']
  const items=info.stations.filter(x=>x.some(t=>t.toLowerCase().includes(q)))
  const rank=x=>!q?(frequent.includes(x[1])?frequent.indexOf(x[1]):80):x[1]===q?-3:x[1].startsWith(q)?-2:x[0].toLowerCase()===q?-1:x[2]===q?0:1
  items.sort((a,b)=>rank(a)-rank(b)||a[1].localeCompare(b[1],'zh-CN'))
  let size=0
  function more(){
   size+=80
   $('railChoices').innerHTML='<small>'+items.length+' 座车站 · 按铁路站名匹配</small>'+items.slice(0,size).map(([k,n,c])=>btn('railChosen','<span>'+esc(n)+'<small>'+esc(c)+' · '+k+'</small></span>'+icon('chev'),'listbtn',n)).join('')+(size<items.length?btn('railMoreStations','显示更多','btn wide'):'')
  }
  actions.railMoreStations=more;more();$('inner').scrollTop=0
 }
 actions.railChosen=callback;$('qRailStation').value=initial||'';$('qRailStation').oninput=update;update()
}
function searchRail(rows,stops,q,from,to){
 const upper=q.replace(/\s/g,'').toUpperCase()
 const found=[]
 for(const x of rows){
  const [n,a,b,no]=x
  const path=stops[no]
  if(railMemo.timed&&!path)continue
  if(upper&&!n.split('/').some(name=>name.startsWith(upper))&&!a.includes(upper)&&!b.includes(upper)&&!(path&&path.some(z=>z[0].includes(upper))))continue
  if(from||to){
   if(path){
    const i=from?path.findIndex(z=>z[0]===from):0
    if(i<0||i===path.length-1||to&&!path.slice(i+1).some(z=>z[0]===to))continue
   }else if((from&&from!==a)||(to&&to!==b))continue
  }
  found.push(x)
 }
 function rank(x){return (x[0]===upper?-10:0)+(stops[x[3]]?-2:0)+(starredTrains.includes(x[0])?-1:0)}
 found.sort((a,b)=>rank(a)-rank(b)||a[0].length-b[0].length||((a[0]<b[0])?-1:a[0]>b[0]?1:0))
 return found
}
function rideRange(row,stops){
 const [n,a,b]=row,from=railMemo.from||a,to=railMemo.to||b
 const i=stops?stops.findIndex(s=>s[0]===from):-1
 const j=stops?stops.findIndex((s,k)=>k>i&&s[0]===to):-1
 const dep=i<0?null:stops[i][2],arr=j<0?null:stops[j][1]
 return {from,to,dep,arr,i,j,day:dep!=null?dateAt(railDB.day,dep):railDB.day}
}
function rideLine(row,stops){
 const t=rideRange(row,stops)
 if(t.arr==null||t.dep==null||t.arr<=t.dep)return ''
 const cost=t.arr-t.dep
 return '<div class="notice"><b>'+esc(t.from)+' '+timeMark(t.dep)+' → '+esc(t.to)+' '+timeMark(t.arr)+'</b><br>乘车日 '+t.day+' · '+Math.floor(cost/60)+' 小时 '+cost%60+' 分 · 中途 '+(t.j-t.i-1)+' 站</div>'
}
function railResult(){
 if(page!=='rail'||!$('railResult'))return
 const o=railMemo
 if(railDB.day!==o.day){$('railResult').innerHTML=card(empty('train','没有读到该日目录','请换一个日期，或重新打开。'));return}
 railRows=searchRail(railDB.rows,railDB.stops,o.query,o.from,o.to)
 railIdx=0
 $('railResult').innerHTML=heading('车次目录','<span class="cap">匹配 '+railRows.length+' 条</span>')+card('<div class="cap">'+((o.from||o.to)?'未收录经停的列车只匹配始发、终到站。':info.gtfs?'中途变号列车合并显示，具体变号站请核对官网。':'同一列车中途变号会有多条记录。')+' 目录不代表有票。</div><div id="trainList"></div><div id="trainMore"></div>')
 actions.moreTrains()
}
actions.moreTrains=()=>{
 if(!railRows.length){
  $('trainList').innerHTML=empty('search','目录里未找到匹配项','可放宽起讫站筛选，或在 12306 查完整线路。')
  return
 }
 let html=''
 for(const x of railRows.slice(railIdx,railIdx+30)){
  const [n,a,b,no]=x,stops=railDB.stops[no],seg=rideRange(x,stops)
  html+=btn('trainCard','<span><b class="accent">'+esc(n)+'</b>　'+esc(a)+' → '+esc(b)+'<small>'+(stops?(seg.dep!=null?esc(seg.from)+' '+timeMark(seg.dep)+' 发 · ':'')+stops.length+' 站时刻':'始发终到 · 时刻待补')+(starredTrains.includes(n)?' · 已收藏':'')+'</small></span>'+icon('chev'),'listbtn',railIdx++)
 }
 $('trainList').insertAdjacentHTML('beforeend',html)
 $('trainMore').innerHTML=railIdx<railRows.length?btn('moreTrains','继续查看','btn top wide'):''
}
function railButton(id,t,s){return '<label>'+t+btn('railPlace',esc(s)||'<span class="muted">不限</span>','railTap',id)+'</label>'}
function railForm(){
 const o=railMemo
 return '<div class="grid">'+select('始发日期','railDate',railDays.map(d=>[d,d]),o.day)+field('车次或站名','railQ',o.query,'search','placeholder="如 G1、济南" maxlength="30"')+'</div><div class="fit top">'+railButton('from','出发站',o.from)+btn('railSwap',icon('swap'),'swap','','交换铁路起点终点')+railButton('to','到达站',o.to)+'</div><div class="actions">'+btn('railReset','清除筛选','minor')+btn('railSearch',icon('search')+'查本机目录','primary')+'</div>'
}
function grabRail(){
 if(!$('railDate'))return
 railMemo.day=val('railDate');railMemo.query=val('railQ');save('rail',railMemo)
}
function renderRail(){
 setHead('铁路查询',info.stations.length.toLocaleString('en-US')+' 个站点 · '+railDays.length+' 天车次目录'+(info.gtfs?' · '+info.stamp+' 参考时刻':'') )
 const d=railMemo.day,m=info.days[d]||[0,0,0,0]
 if(!railDays.length){$('main').innerHTML=card('铁路资料暂不可用。请用桌面版打开铁路目录，在顶部时刻表同步中检查更新，或导入可信的 output_gtfs.zip。'+officialLink());return}
 let form=card(railForm())
 let favs=starredTrains.length?card('<h3>收藏车次</h3><div class="pills top">'+starredTrains.map(n=>btn('starSearch',esc(n),'',n)).join('')+'</div>'):''
 let more=card('<div class="between"><h3>官网核对</h3>'+chip('外部浏览器','tag')+'</div><p class="cap top">本机保存的是车次目录，无实时余票和票价。当天 '+m[1].toLocaleString('en-US')+' 个内部编号，已收录 '+m[3]+' 个编号的经停时刻。</p><div class="actions">'+officialLink(railMemo.from,railMemo.to,d)+'<a class="minor" href="'+railUrl+'">官方时刻表'+icon('link')+'</a></div>')
 $('main').innerHTML=columns(form+favs+more,'<div id="railResult">'+card('正在读取 '+d+' 的车次…')+'</div>')
 $('railDate').closest('label').parentElement.insertAdjacentHTML('afterend','<div class="pills top">'+btn('timedFilter',railMemo.timed?'✓ 只看有时刻':'只看有时刻',railMemo.timed?'on':'')+'<small>按始发站日期查，跨日上车请留意乘车日。</small></div>')
 $('railDate').onchange=()=>{grabRail();renderRail()}
 $('railQ').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();actions.railSearch()}}
 readDay(d,railResult)
}
actions.railPlace=k=>{grabRail();railStationList(name=>{railMemo[k]=name;save('rail',railMemo);closeSheet();renderRail()})}
actions.railSwap=()=>{grabRail();[railMemo.from,railMemo.to]=[railMemo.to,railMemo.from];save('rail',railMemo);renderRail()}
actions.railSearch=()=>{grabRail();if(railMemo.from&&railMemo.from===railMemo.to)return toast('请选择不同的起点和终点');renderRail();if(innerWidth<900)$('railResult').scrollIntoView({block:'start'})}
actions.timedFilter=()=>{grabRail();railMemo.timed=!railMemo.timed;save('rail',railMemo);renderRail()}
actions.railReset=()=>{railMemo.timed=false;railMemo.from=railMemo.to=railMemo.query='';save('rail',railMemo);renderRail()}
actions.starSearch=n=>{railMemo.timed=false;railMemo.from=railMemo.to='';railMemo.query=n;save('rail',railMemo);renderRail()}
actions.trainCard=i=>{
 const [n,a,b,no]=railRows[i],stops=railDB.stops[no],d=railDB.day
 const star=starredTrains.includes(n),seg=rideRange(railRows[i],stops)
 let body='<div class="between"><div><b>'+esc(a)+' → '+esc(b)+'</b><small>'+d+' 始发 · 北京时间</small></div>'+btn('toggleTrain',icon('star')+(star?'已收藏':'收藏'),star?'gold':'',i)+'</div>'
 if(stops)body+=rideLine(railRows[i],stops)+'<div class="dataRow muted"><span>车站</span><span>到达</span><span>出发</span></div>'+stops.map(([name,arr,dep,code],j)=>'<div class="dataRow"><b>'+esc(name)+(code!==n?'<small>'+esc(code)+'</small>':'')+'</b><span>'+(arr==null?'始发':timeMark(arr))+'</span><span>'+(dep==null||j===stops.length-1?'终到':timeMark(dep))+'</span></div>').join('')
 else body+='<div class="notice">只收录了车次和起讫站。请在 12306 核对停站、开行和价格后填写行程。</div>'
 body+='<div class="actions">'+officialLink(seg.from,seg.to,seg.day)+btn('useTrain',icon('plus')+'加入比价','primary',i)+'</div>'
 if(railwayMetro[seg.to])body+=btn('railConnect','抵达 '+esc(seg.to)+' 后查地铁 '+icon('arr'),'wide',i)
 modal(n+' · 车次详情',body)
}
actions.toggleTrain=i=>{
 const n=railRows[i][0],idx=starredTrains.indexOf(n)
 if(idx>=0)starredTrains.splice(idx,1);else starredTrains.push(n)
 save('starTrains',starredTrains);actions.trainCard(i)
}
actions.railConnect=i=>{
 const row=railRows[i],seg=rideRange(row,railDB.stops[row[3]]),a=railwayMetro[seg.to],city=metroNames.get(a)
 const t=seg.arr
 openPicker(1,b=>{if(b===a)return toast('请选另一个地铁站');useMetro(a,b,t!=null?{day:dateAt(railDB.day,t),time:fmtClock(t)}:{})},city)
}
actions.useTrain=i=>{
 const [n,a,b,no]=railRows[i],ss=railDB.stops[no],d=railDB.day
 const {from,to,dep,arr}=rideRange(railRows[i],ss)
 const delta=dep!=null?Math.floor(dep/1440):0
 editLeg(-1,{n,a:from,b:to,d:date(d,delta),t:dep!=null?dep-delta*1440:null,u:arr!=null?arr-delta*1440:null,seat:'待核',p:null},()=>actions.trainCard(i))
}


window.updateRailView=(added,range)=>{
 for(const row of added)stationMap.set(row[1],row)
 railDays.splice(0,railDays.length,...range)
 listToken++
 if(page==='rail'&&$('railDate'))grabRail()
 if(!info.days[railMemo.day]||railMemo.day<todayCN()&&!railMemo.query&&!railMemo.from&&!railMemo.to)railMemo.day=defaultDay()
 reportGuide('GTFS '+info.stamp+' · '+info.start+' 至 '+info.end+' · 远期仅供参考')
 if(page==='rail'&&!$('overlay').hidden){const ob=new MutationObserver(()=>{if($('overlay').hidden){ob.disconnect();if(page==='rail')renderRail()}});ob.observe($('overlay'),{attributes:true});return}
 if(page==='rail')renderRail()
}

