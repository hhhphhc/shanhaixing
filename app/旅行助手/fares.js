'use strict';
(()=>{
// One rolling contribution per service date and seat. Never persist a query log.
const DAY=86400000
const beijing=()=>new Date(Date.now()+8*3600000).toISOString()
const today=()=>beijing().slice(0,10)
const shift=(d,n)=>new Date(Date.parse(d)+n*DAY).toISOString().slice(0,10)
const key=(n,a,b,start,span)=>[n,a,b,start%1440,span].join('|')
const clockOK=t=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)
const inWindow=(d,base)=>d>=base&&d<=shift(base,14)
const models=new Map()
let timetable,byNumber=new Map(),checked='',error='',pending=Promise.resolve(),baseDay=today(),db
function open(){
 return new Promise((yes,no)=>{
  const op=indexedDB.open('ShanHaiXing.FareModel.v1',1)
  op.onupgradeneeded=()=>op.result.createObjectStore('weights',{keyPath:'key'})
  op.onsuccess=()=>yes(op.result)
  op.onerror=op.onblocked=()=>no(Error('票价库暂不可用'))
 })
}
function transact(fn){
 return new Promise((yes,no)=>{
  const tx=db.transaction('weights','readwrite')
  tx.oncomplete=yes;tx.onabort=()=>no(tx.error)
  fn(tx.objectStore('weights'))
 })
}
function status(){
 const out=$('fareStatus')
 if(!out)return
 let active=0,waiting=0,days=0,seats=0
 for(const r of models.values()){
  if(r.ok)active++;else waiting++
  for(const v of Object.values(r.bins)){days++;seats+=Object.keys(v).length}
 }
 out.textContent=error||('可估价 '+active+' 组 · 待核 '+waiting+' 组 · '+seats+' 个席别样本')
 $('fareDates').textContent=baseDay+' 至 '+shift(baseDay,14)+' · 按乘车日滚动'
 $('fareCheck').textContent=(checked?'上次核对 '+checked:'等待时刻表')+' · '+days+' 个区间乘车日'
}
function enqueue(job){
 pending=pending.then(async()=>{if(!db)db=await open();await job();error=''}).catch(err=>{
  console.warn('票价模型更新失败',err?.name);error='本地票价模型暂不可用，联网查询不受影响'
 }).finally(status)
 return pending
}
function index(data){
 timetable=data;byNumber=new Map()
 for(const row of data.trips){
  for(const n of row[1].split('/')){
   if(!byNumber.has(n))byNumber.set(n,[])
   byNumber.get(n).push(row)
  }
 }
}
// Compare the actual run, direction, intermediate stops, local departure and journey duration.
// A train beginning before midnight may be boarded on a later service day.
function identify(r,d){
 if(!timetable||!codes[r.a]||codes[r.a]!==r.ca||codes[r.b]!==r.cb)return ''
 const hits=new Set()
 for(const row of byNumber.get(r.n)||[]){
  if(r.no&&row[0]!==r.no)continue
  for(let i=3;i<row.length-3;i+=3){
   const dep=row[i+2]
   if(dep%1440!==r.start||timetable.stations[row[i]][1]!==r.a)continue
   const origin=shift(d,-Math.floor(dep/1440))
   if(!RailInfo.days[origin]||!timetable.calendar[row[2]].includes(origin.replaceAll('-','')))continue
   const via=[]
   for(let j=i;j<row.length;j+=3){
    const [code,name]=timetable.stations[row[j]]
    via.push(code.replace(/\/$/,''))
    if(j>i&&name===r.b&&row[j+1]-dep===r.span)hits.add(row[0]+':'+via.join('.'))
   }
  }
 }
 return hits.size===1?[...hits][0]:''
}
function review(r,base){
 r.ok=false
 for(const [d,bin] of Object.entries(r.bins)){
  if(!inWindow(d,base)){delete r.bins[d];continue}
  const id=identify(r,d)
  for(const [seat,s] of Object.entries(bin)){
   if(!Number.isSafeInteger(s.value)||s.value<=0||s.value>99999||s.seen.slice(0,10)<shift(base,-14)){delete bin[seat];continue}
   if(!s.run&&id)s.run=id
   s.valid=!!id&&id===s.run
   if(s.valid)r.ok=true
  }
  if(!Object.keys(bin).length)delete r.bins[d]
 }
 return Object.keys(r.bins).length>0
}
function redraw(){
 if(window.homeRail?.state&&homeRail.active&&!busyNet)homeRail.paint()
 if(q&&!q.home&&window.showSchedule)showSchedule(q)
}
function reconcile(data){
 return enqueue(async()=>{
  if(data&&data!==timetable)index(data)
  const base=today(),next=new Map()
  await transact(store=>{
   store.openCursor().onsuccess=e=>{
    const c=e.target.result
    if(!c)return
    const r=c.value
    if(review(r,base)){next.set(r.key,r);c.update(r)}else c.delete()
    c.continue()
   }
  })
  models.clear();for(const [k,v] of next)models.set(k,v)
  baseDay=base
  checked=timetable?beijing().slice(0,16).replace('T',' '):''
  redraw()
 })
}
function learn(legs,day){
 const base=today(),batch=new Map(),seen=beijing().slice(0,16)
 if(!inWindow(day,base))return
 for(const l of legs){
  const {n,a,b,s,e,prices}=l
  if(!/^[A-Z]?\d{1,6}$/.test(n)||!codes[a]||!codes[b]||a===b||!clockOK(s)||!clockOK(e)||!Array.isArray(prices))continue
  const start=l.start??minutes(s),span=l.end!=null?l.end-start:/^\d{1,3}:[0-5]\d$/.test(l.len)?minutes(l.len):0
  if(!Number.isSafeInteger(start)||start<0||start%1440!==minutes(s)||!Number.isSafeInteger(span)||span<=0||span>6*1440||(start+span)%1440!==minutes(e))continue
  const d=shift(day,Math.floor(start/1440))
  if(!inWindow(d,base))continue
  const k=key(n,a,b,start,span)
  const no=/^[A-Za-z0-9]{12}$/.test(l.trainNo)?l.trainNo:''
  const r=batch.get(k)||{key:k,n,a,b,ca:codes[a],cb:codes[b],start:start%1440,span,no,bins:{}}
  if(no)r.no=no
  for(let i=0;i<seatNames.length;i++){
   const value=prices[i]
   if(!Number.isSafeInteger(value)||value<=0||value>99999)continue
   const bin=r.bins[d]??={}
   bin[i]={value,seen,run:'',valid:false}
   batch.set(k,r)
  }
 }
 if(!batch.size)return
 return enqueue(async()=>{
  const updated=new Map()
  await transact(store=>{
   for(const [k,fresh] of batch){
    store.get(k).onsuccess=e=>{
     const prev=e.target.result
     if(prev&&prev.ca===fresh.ca&&prev.cb===fresh.cb&&(!fresh.no||!prev.no||fresh.no===prev.no)){
      fresh.no||=prev.no
      const bins=prev.bins
      for(const [d,b] of Object.entries(fresh.bins))bins[d]={...bins[d],...b}
      fresh.bins=bins
     }
     if(review(fresh,today())){store.put(fresh);updated.set(k,fresh)}
    }
   }
  })
  for(const [k,v] of updated)models.set(k,v)
  redraw()
 })
}
// Weight by query recency and proximity to the requested departure date.
// A single date has one vote per seat even after many refreshes.
function estimate(l,day,source=models,asOf){
 if(!timetable||error||!source.size||!Number.isFinite(l.start)||!Number.isFinite(l.end))return
 const base=asOf||today(),d=shift(day,Math.floor(l.start/1440))
 if(d<base)return
 const stats=new Map()
 for(const n of new Set((l.n||[...(l.names||[])].join('/')).split('/'))){
  const r=source.get(key(n,l.a,l.b,l.start,l.end-l.start))
  if(!r?.ok)continue
  const id=identify(r,d)
  if(!id||l.id&&!id.startsWith(l.id+':'))continue
  for(const [ride,bin] of Object.entries(r.bins)){
   if(!inWindow(ride,base))continue
   for(const [i,s] of Object.entries(bin)){
    if(!s.valid||s.run!==id)continue
    const age=(Date.parse(base)-Date.parse(s.seen.slice(0,10)))/DAY
    if(age<0||age>=15)continue
    const dist=Math.abs(Date.parse(ride)-Date.parse(d))/DAY
    const w=Math.pow(0.5,age/5)*(dist===0?4:1/(1+dist/7))
    const m=stats.get(i)||{sum:0,weight:0,count:0,seen:'',seat:seatNames[i]}
    m.sum+=s.value*w;m.weight+=w;m.count++;if(s.seen>m.seen)m.seen=s.seen
    stats.set(i,m)
   }
  }
 }
 return [...stats.values()].map(m=>({...m,price:Math.round(m.sum/m.weight)/10})).sort((a,b)=>a.price-b.price)
}
function label(l,d){
 const m=estimate(l,d)?.[0]
 return m?'模型估价 ¥'+m.price+' 起 · '+m.seat+' · '+m.count+' 个乘车日 · 最近查询 '+m.seen.slice(0,10):''
}
function snapshot(){const source=new Map(models),base=today();return (l,d)=>estimate(l,d,source,base)}
window.fareModel={snapshot,learn,reconcile,estimate,label,idle:()=>pending}
reconcile()
setInterval(()=>{if(baseDay!==today())reconcile()},60000)
})()
