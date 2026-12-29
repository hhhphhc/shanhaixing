'use strict'
const interchange=(()=>{
const groups=new Map(),cache=new Map()
for(const [,name,city] of window.RailInfo.stations){
 if(!city)continue
 cityMap[name]=city
 if(!groups.has(city))groups.set(city,new Set())
 groups.get(city).add(name)
}
const hubs={郑州:['郑州','郑州东','郑州西','郑州航空港'],济南:['济南','济南西','济南东','大明湖'],上海:['上海','上海虹桥','上海南','上海西','上海松江'],武汉:['武汉','汉口','武昌'],徐州:['徐州','徐州东']}
const priority=(n,c)=>{
 const i=hubs[c]?.indexOf(n)??-1
 if(n===c)return 0
 if(i>=0)return 1+i
 if(c&&n.startsWith(c))return 10
 return railwayMetro[n]?15:20
}
const names=a=>[...groups.get(cityOf(a))||[a]].sort((x,y)=>priority(x,cityOf(a))-priority(y,cityOf(a)))
const tags={上海:'中心城区 · 地铁多线',上海虹桥:'虹桥枢纽 · 地铁多线',上海南:'地铁多线',上海西:'地铁接驳',上海松江:'松江区 · 距中心较远',金山北:'金山区 · 距中心较远',练塘:'青浦区 · 距中心较远',安亭北:'嘉定区 · 距中心较远',安亭西:'嘉定区 · 距中心较远',徐州东:'地铁1号线 · 向西进城',徐州:'中心城区 · 地铁1号线',济南西:'地铁1、6号线',济南:'中心城区 · 地铁6号线',武昌:'地铁多线',汉口:'地铁接驳',武汉:'地铁接驳',广州南:'番禺区 · 地铁多线',深圳北:'地铁多线',黄山北:'距老城区较远',阳朔:'距县城较远'}
const area={长清:'长清区 · 距中心较远',常庄:'距中心较远',钢城:'钢城区 · 距中心较远',章丘:'章丘区 · 距中心较远',章丘北:'章丘区 · 距中心较远',章丘南:'章丘区 · 距中心较远',莱芜东:'莱芜区 · 距中心较远',莱芜北:'莱芜区 · 距中心较远',商河北:'商河县 · 距中心较远',雪野:'距中心较远',蔺家楼:'距中心较远',历城:'城区东部',上海虹桥:'距市中心较远',上海南:'中心城区西南',上海西:'中心城区西北',徐州东:'距市中心较远',济南西:'距市中心较远',济南东:'距市中心较远',大明湖:'中心城区',安亭北:'远郊',安亭西:'远郊',南翔北:'嘉定区',海湾:'奉贤区 · 距中心较远',松江北:'距中心较远',芦潮港:'距中心较远',北京:'中心城区',北京南:'中心城区',北京西:'中心城区',北京北:'中心城区',杭州:'中心城区',杭州西:'距市中心较远',杭州东:'城区东部',汉口:'中心城区',武昌:'中心城区',广州南:'距市中心较远',清河:'城区北部',深圳北:'龙华区'}
const radius=window.StationRadius||{centers:{},stations:{}}
const referenceCity=c=>radius.parent?.[c]||c
function km(n){
 const rec=radius.stations[n]
 return rec&&rec[0]===cityOf(n)?rec[1]:null
}
function label(k){return k===0?'不足 0.1 km':k.toFixed(1)+' km'}
function band(k){return ['5 km 内','5–10 km','10–20 km','20–40 km','40–60 km','60 km 外'][[5,10,20,40,60].filter(t=>k>t).length]}
function tag(n){
 const k=km(n)
 if(k==null)return radius.centers[cityOf(n)]?'距中心待核':regional(n)
 const transit=(tags[n]||'').split(' · ').filter(t=>t.includes('地铁'))
 return ['距'+(radius.parent?.[cityOf(n)]||'')+'中心直线约 '+label(k),...transit].join(' · ')
}
const regional=a=>[area[a],tags[a]||(railwayMetro[a]?'地铁接驳':'')].filter(Boolean).join(' · ')||'进城距离及公交待核'
const all='（全市）'
const resolve=a=>{
 if(!a)return ''
 if(a.endsWith(all)||a.endsWith('市')&&!codes[a]){
 const city=a.endsWith(all)?a.slice(0,-4):a.slice(0,-1)
 return codes[city]?city:[...groups.get(city)||[]][0]||a
 }
 if(codes[a])return a
 const n=a.replace(/站$/,'').toLowerCase()
 if(codes[n])return n
 if(groups.has(n))return [...groups.get(n)][0];const hits=window.RailInfo.stations.filter(x=>x[1].includes(n)||x[3]===n||x[4]===n)
 return hits.length===1?hits[0][1]:groups.has(n)?[...groups.get(n)][0]:a
}
function showRadius(box,ids){
 const cities=[...new Set(ids.map(id=>referenceCity(cityOf(resolve(v(id))))).filter(c=>radius.centers[c]))]
 if(box.dataset.cities===cities.join('|'))return
 box.dataset.cities=cities.join('|')
 box.innerHTML=cities.map(c=>{
  const [ref,id,x,y]=radius.centers[c]
  const list=[...groups].filter(([g])=>referenceCity(g)===c).flatMap(([,set])=>[...set]).sort((a,b)=>(km(a)??Infinity)-(km(b)??Infinity))
  const count=list.filter(n=>km(n)!=null).length
  return '<details class="radii"><summary>'+esc(c)+' · 距中心由近到远（'+count+'/'+list.length+' 站）</summary><small>以 '+esc(ref)+' 城市参考点为中心（东经 '+x.toFixed(4)+'°，北纬 '+y.toFixed(4)+'°）。直线距离不等于进城路程。'+(c==='重庆'||c==='银川'?'含区县单列站，购票按铁路分组查询。':'')+'</small><div class="rings">'+list.map(n=>{
   const k=km(n)
   return '<div><b>'+esc(n)+'</b>'+(k==null?'坐标待核':'<small>'+band(k)+'</small><span class="'+(k>20?'far':'')+'">'+label(k)+'</span>')+'</div>'
  }).join('')+'</div><small>© OpenStreetMap 贡献者 · ODbL / chinese-railway-gtfs、GeoNames #'+id+' · CC BY 4.0</small></details>'
 }).join('')
}
function radiusRefresh(){
 showRadius($('chRadius'),['chFrom','chTo'])
 showRadius($('netRadius'),['nf','nt','atHub','outHub','addHub'])
}
const match=(name,input)=>input.endsWith(all)?cityOf(name)===input.slice(0,-4):!codes[input]&&groups.has(input)?cityOf(name)===input:name===resolve(input)
const tip=(n,city,py,short,typed='')=>{
 const hint=tag(n)
 return [city,hint==='进城距离及公交待核'?'':hint,typed&&/^[a-z]+$/.test(typed)?(short?.startsWith(typed)?short:py):''].filter(Boolean).join(' · ')
}
const options=new Map([...$('stations').options].map(o=>[o.value,o]))
for(const [,n,city,py,short] of window.RailInfo.stations){
 let o=options.get(n)
 if(!o){o=new Option(n,n);$('stations').append(o)}
 o.label=tip(n,city,py,short)
}
for(const id of ['nf','nt','atHub','outHub','addHub','chTo','chFrom']){
 const el=$(id),dl=document.createElement('datalist')
 dl.id=id+'Matches';document.body.append(dl);el.setAttribute('list',dl.id)
 function suggest(){
 const s=el.value.trim().toLowerCase().replace(/（全市）$/,'')
 const key=s.replace(/站$/,'').replace(/市$/,'')
 const exact=groups.get(key)
 const items=[]
 for(const row of window.RailInfo.stations){
  const [,n,city,py,short]=row
  if(!key)continue
  const rank=city===key&&hubs[city]?.includes(n)?0:n===key||py===key||short===key?0:n.startsWith(key)||py?.startsWith(key)||short?.startsWith(key)?1:n.includes(key)?2:city===key?3:city?.includes(key)?4:5
  if(rank<5)items.push({row,score:rank*100+priority(n,city)})
 }
 items.sort((a,b)=>a.score-b.score)
 const opts=items.slice(0,70).map(({row:[,n,city,py,short]})=>new Option(tip(n,city,py,short,key),n))
 if(exact?.size>1)opts.unshift(new Option(exact.size+' 站 · 不限具体站',key+all))
 dl.replaceChildren(...opts)
 }
 el.addEventListener('change',radiusRefresh);el.addEventListener('input',radiusRefresh);el.addEventListener('focus',suggest);el.addEventListener('input',suggest)
}
function chips(){
 const a=document.activeElement===$('addHub')&&v('addHub')?v('addHub').replace(/市$/,''):v('atHub')||v('addHub').replace(/市$/,'')
 $('stationChips').innerHTML=a?names(resolve(a)).map(n=>'<button type="button" data-st="'+esc(n)+'" aria-pressed="'+(v('outHub')===n)+'">'+esc(n)+'<small>'+esc(tag(n))+'</small></button>').join(''):''
}
$('stationChips').onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 if(v('atHub')&&cityOf(resolve(v('atHub')))!==cityOf(b.dataset.st))set('atHub','');set('outHub',v('outHub')===b.dataset.st?'':b.dataset.st);$('netFilters').oninput()
}
$('atHub').addEventListener('input',()=>set('outHub',''))
$('addHub').addEventListener('input',()=>{chips()})
function refresh(){
 radiusRefresh()
 chips()
 for(const b of $('quickSort').children)b.setAttribute('aria-pressed',+b.dataset.order===$('norder').selectedIndex)
}
$('quickSort').onclick=e=>{if(e.target.dataset.order){$('norder').selectedIndex=+e.target.dataset.order;$('netFilters').oninput()}}
refresh()
function route(a,b){
 if(a===b)return null
 if(a==='济南'&&b==='济南西')return {mins:33,fare:3,route:'异站接驳估算，请自行核对地铁线路、步行和运营时间'}
 if(a==='徐州东'&&b==='徐州')return {mins:30,fare:3,route:'异站接驳估算，请自行核对地铁线路、步行和运营时间'}
 if(a==='徐州'&&b==='徐州东')return {mins:34,fare:3,route:'按地铁标识步行至'+(a==='徐州东'?'徐州东站，乘1号线往路窝，8站到徐州火车站':'徐州火车站，乘1号线往徐州东站，8站到徐州东站')+'（乘车约20分），步行至铁路进站口 · 含候车及步行约14分，票价估算'}
 const x=railwayMetro[a],y=railwayMetro[b]
 if(!x||!y||!mp||x.slice(0,3)!==y.slice(0,3))return null
 const key=x+'|'+y
 if(cache.has(key))return cache.get(key)
 const r=metroSolve(mp,x,y,true)
 if(!r)return null
 const fare=Number(fareLabel(r).match(/¥(\d+)/)?.[1])
 if(!fare)return null
 let mins=12
 const steps=r.legs.map((l,i)=>{
 let prev=l.from,m=0
 for(const stop of l.via){m+=nightMeters.get([prev,stop].sort().join('|'))||0;prev=stop}
 const time=Math.ceil(m?m/(l.line==='hz:19'?1000:550):l.via.length*3)
 mins+=time+(i?12:0)
 return (i?'换乘步行及候车约12分，在':'步行至')+stationNames.get(l.from)+'乘'+mp.labels.get(l.line)+'往'+stationNames.get(l.toward)+'，'+l.via.length+'站约'+time+'分至'+stationNames.get(l.id)
 })
 const obj={mins,fare,route:steps.join('；')+'，按铁路标识步行进站（首段候车及末段步行共约12分）'}
 cache.set(key,obj);return obj
}
function ride(a,b,t,opt,d){
 const m=route(a,b);if(!m)return null
 const start=t+opt.exit,tm=start%1440
 if(tm<360||tm+m.mins>1320||opt.peak&&m.route.includes('9号线')&&tm<540&&tm+m.mins>420)return null
 const last=forRail(railwayMetro[a],railwayMetro[b],t,opt.exit,d)
 if(last?.miss)return null
 return {name:'地铁估算',kind:'metro',via:m.route,start,end:start+m.mins+opt.delay,ride:m.mins+opt.delay,cost:m.fare*10}
}
function guide(o,dep,cut,entry,format=clock){
 const left=dep-o.end
 return '<div class="sxGuide">'+esc(o.via)+'<br>接驳约 '+o.ride+' 分 · '+(o.cost==null?'费用待核':'约 ¥'+o.cost/10)+' · 预计 '+format(o.end)+' 抵达<br>距发车 '+left+' 分 · 按提前 '+cut+' 分停检估算，<b>进站安检可用 '+(left-cut)+' 分</b> · 扣除进站预留 '+entry+' 分后'+(left-cut-entry<0?'还差 '+(entry+cut-left):'余 '+(left-cut-entry))+' 分</div>'
}
function wait(r,o){return r.y&&r.x.b!==r.y.a?o?Math.max(0,r.gap-o.ride):Infinity:r.gap||0}
function plan(r,d){
 if(!r.y||r.x.b===r.y.a)return null
 const opt=preferences(),options=[]
 if(q?.d===d)applyMap(r,opt,o=>{if(o.slack>=0)options.push(o)},[])
 const o=options.sort((a,b)=>opt.mode==='time'?a.end-b.end:(a.cost??Infinity)-(b.cost??Infinity))[0]||ride(r.x.b,r.y.a,r.x.end,opt,d)
 return o&&r.y.start-o.end>=opt.enter?o:null
}
return {resolve,match,names,route,ride,guide,wait,plan,refresh,tag}
})()

window.interchangeReady=true
