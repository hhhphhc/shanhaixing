'use strict';
(()=>{
const info=window.RailInfo
const iso=x=>x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6)
const dayAt=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
let snapshot
window.quickRailIndex=()=>snapshot?.index
window.scheduleDay=d=>snapshot?.read(d)
window.scheduleRange=d=>d>=today()&&d<=dayAt(today(),14)
function apply(data){
 const stationByName=new Map(info.stations.map(row=>[row[1],row[0]]))
 const stationCodes=new Set(stationByName.values()),added=[]
 const freq=new Map()
 for(const [,name] of data.stations)freq.set(name,(freq.get(name)||0)+1)
 for(const [id,name] of data.stations){
  if(!/^[A-Z]{3}$/.test(id)||stationByName.has(name)||stationCodes.has(id)||freq.get(name)>1)continue
  const row=[id,name,'','','']
  added.push(row);stationByName.set(name,id);stationCodes.add(id)
 }
 const counts=new Map(),dates=new Map(),memo=new Map()
 const trips=data.trips.map(row=>{
  const [id,n,service]=row
  let m=counts.get(service)
  if(!m)counts.set(service,m=[0,0])
  m[0]++;m[1]+=row.length/3-1
  return {id,n,service,row}
 })
 for(const [key,days] of Object.entries(data.calendar)){
  const cnt=counts.get(key)
  if(!cnt)continue
  for(const raw of days){
   const d=iso(raw)
   let t=dates.get(d)
   if(!t)dates.set(d,t={active:new Set(),count:0,calls:0})
   t.active.add(key);t.count+=cnt[0];t.calls+=cnt[1]
  }
 }
 // Small fragments at the edges of the calendar are not full service days.
 const range=[...dates.keys()].filter(d=>dates.get(d).count>=8000).sort()
 if(!range.length)throw Error('缺少可用日期')
 const days={}
 for(const d of range){
  const {count,calls}=dates.get(d)
  days[d]=[count,count,count,count,calls,0,0]
 }
 function read(d){
  if(!days[d])return
  if(memo.has(d))return memo.get(d)
  const rows=[],stops=Object.create(null),services=dates.get(d).active
  for(const t of trips){
   if(!services.has(t.service))continue
   if(!t.calls){
    const path=t.calls=[],r=t.row
    for(let i=3;i<r.length;i+=3)path.push([data.stations[r[i]][1],i===3?null:r[i+1],i+3===r.length?null:r[i+2],t.n])
    t.entry=[t.n,path[0][0],path.at(-1)[0],t.id,2]
   }
   stops[t.id]=t.calls;rows.push(t.entry)
  }
  if(memo.size>=8)memo.delete(memo.keys().next().value)
  const result={day:d,rows,stops}
  memo.set(d,result);return result
 }
 info.stations.push(...added)
 Object.assign(info,{days,start:range[0],end:range.at(-1),stamp:iso(data.version),gtfs:true})
 // Store trip references once per station, independent of the operating date.
 const byStop=new Map()
 let maxDay=0
 for(const t of trips){
  const r=t.row
  maxDay=Math.max(maxDay,Math.floor(r.at(-2)/1440))
  for(let i=3;i<r.length;i+=3){
   const name=data.stations[r[i]][1]
   if(!byStop.has(name))byStop.set(name,new Set())
   byStop.get(name).add(t)
  }
 }
 // Only the local planning index sees fragments. Keep distinct identities
 // so a broken station cannot be bridged as a same-train continuation.
 const fragments=data.fragments||[]
 for(const [seq,row] of fragments.entries()){
  const [original,n,service]=row,t={id:original+'#'+seq,n,service,row}
  for(let i=3;i<row.length;i+=3){
   const name=data.stations[row[i]][1]
   if(!byStop.has(name))byStop.set(name,new Set())
   byStop.get(name).add(t)
  }
  maxDay=Math.max(maxDay,Math.floor(row.at(-2)/1440))
 }
 const index={fragments:fragments.length,byStop,maxDay,stations:data.stations,active:d=>days[d]&&dates.get(d).active}
 snapshot={data,read,index}
 if(window!==top){
  window.updateRailView?.(added,range)
  return
 }
 for(const [code,name] of added){
  codes[name]=code
  $('stations').append(new Option(name,name))
 }
 window.homeRail?.reload()
 if(q&&!q.home)window.showSchedule(q)
}
if(window!==top){
 window.addEventListener('message',e=>{
  if(e.source===parent&&e.data?.type==='scheduleData'&&e.data.feed)apply(e.data.feed)
 })
 parent.postMessage({type:'scheduleReady'},'*')
 return
}
const el=id=>document.getElementById(id)
function send(){
 const frame=el('guideFrame')
 if(!snapshot||!decodeURI(frame.src).includes('旅行助手/index.html'))return
 if(el('guidePanel').open)frame.contentWindow.postMessage({type:'scheduleData',feed:snapshot.data},'*')
}
window.addEventListener('message',e=>{if(e.source===el('guideFrame').contentWindow&&e.data?.type==='scheduleReady')send()})
window.showSchedule=run=>{
 const box=el('scheduleMatches'),expanded=box.querySelector('details')?.open
 box.replaceChildren()
 if(!run||!snapshot)return
 if(!info.days[run.d]){box.textContent='本地时刻表未覆盖该日';return}
 const found=[]
 const at=t=>String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+(t>=1440?' +'+Math.floor(t/1440)+'天':'')
 for(let off=0;off<=4;off++){
  const timetable=snapshot.read(dayAt(run.d,-off))
  if(!timetable)continue
  for(const [n,,,id] of timetable.rows){
   const path=timetable.stops[id]
   const i=path.findIndex(([a,,t])=>a===run.a&&t!=null&&Math.floor(t/1440)===off)
   if(i<0)continue
   const dest=path.slice(i+1).find(x=>x[0]===run.b)
   if(dest)found.push([path[i][2]-off*1440,n,dest[1]-off*1440,id])
  }
 }
 const panel=document.createElement('details'),title=document.createElement('summary')
 title.textContent='离线参考 · '+run.a+' → '+run.b+' 精确站名直达 '+found.length+' 趟 · 未核余票'
 panel.append(title)
 const list=document.createElement('div')
 list.style='max-height:240px;overflow:auto;line-height:1.9;white-space:pre-line'
 list.textContent=found.sort((a,b)=>a[0]-b[0]).map(([s,n,e,id])=>{
  const ref=window.fareModel?.label({id,n,a:run.a,b:run.b,start:s,end:e},run.d)
  return n+'　'+at(s)+' → '+at(e)+(ref?'　'+ref:'')
 }).join('\n')||'未匹配到指定车站，可在路线规划中查同城站或中转。'
 panel.append(list);panel.open=!!expanded;box.append(panel)
}
if(!window.hasFeed||!window.chrome?.webview)return
const bridge=window.chrome.webview
el('feedOpen').hidden=false
el('feedOpen').onclick=()=>el('feedPanel').showModal()
for(const action of ['update','import'])el('feed_'+action).onclick=()=>bridge.postMessage('feed|'+action)
bridge.addEventListener('message',e=>{
 const m=e.data
 if(!m?.sync)return
 if(m.data){apply(m.data);send()}
 if(m.data||!m.working)window.fareModel?.reconcile(m.data)
 el('feed_update').disabled=el('feed_import').disabled=m.working
 el('feedNote').textContent=m.note
 el('feedSource').textContent=m.distribution||''
 el('feedLast').textContent=m.last?'上次联网检查　'+m.last+'（北京时间）':'尚无成功联网检查记录'
 if(snapshot){
  const t=snapshot.data
  el('feedVersion').textContent='GTFS · '+info.stamp+(info.end<today()?'　已过期':info.stamp<dayAt(today(),-2)?'　更新较慢，请核实':'')
  el('feedNumbers').textContent=t.stations.length.toLocaleString()+' 个站码　'+t.trips.length.toLocaleString()+' 条行程　'+t.calls.toLocaleString()+' 条经停'
  el('feedRange').textContent='始发日参考范围　'+info.start+' 至 '+info.end+' · 已隔离 '+t.skipped+' 条异常行程 · 另保留 '+(t.fragments?.length||0)+' 个连续区间供规划'
  el('feedOpen').textContent='同步 · '+info.stamp.slice(5)+(info.stamp<dayAt(today(),-2)?' !':'')
 }
})
bridge.postMessage('feed|ready')
})()


