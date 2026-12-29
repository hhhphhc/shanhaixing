'use strict';
(()=>{
const info=window.RailInfo||{stations:[],days:{}}, cities=new Map(), days=new Map()
for(const [code,name,city] of info.stations){
 codes[name]=code
 if(!city)continue
 if(!cities.has(city))cities.set(city,new Set())
 cities.get(city).add(name)
}
for(const city of cities.keys())if(!Object.hasOwn(codes,city))$('stations').append(new Option(city,city))
function resolvePlace(text){
 const base=text.replace(/市$/,'')
 const city=cities.has(text)?text:cities.has(base)?base:null
 const name=Object.hasOwn(codes,text)?text:text.replace(/站$/,'')
 const stations=city?cities.get(city):new Set(Object.hasOwn(codes,name)?[name]:[])
 const main=city&&stations.has(city)?city:[...stations][0]
 return {stations,main}
}
window.RailData=(d,rows,stops)=>{
 if(document.currentScript?.dataset.rail===d)days.set(d,{rows,stops})
}
function load(d){
 if(info.gtfs)return Promise.resolve(window.scheduleDay(d))
 if(days.has(d))return Promise.resolve(days.get(d))
 return new Promise(done=>{
  const el=document.createElement('script')
  el.dataset.rail=d
  el.src='旅行助手/rail/'+d+'.js'
  el.onload=el.onerror=()=>{el.remove();done(days.get(d))}
  document.head.append(el)
 })
}
// Timed records use minutes from the train's origin date. Both legs must
// share a station and use the passenger's date as the same time origin.
function localConnections(s,records){
 const board=new Map(),incoming=[]
 for(const {id,stops,offset} of records){
  for(let i=0;i<stops.length-1;i++){
   const [a,,dep,n]=stops[i]
   if(!Number.isInteger(dep)||!n)continue
   const start=dep+offset
   if(start<0)continue
   const first=s.A.has(a)&&start<1440
   for(let j=i+1;j<stops.length;j++){
    const [b,arr]=stops[j]
    if(!Number.isInteger(arr)||arr<=dep||a===b)continue
    const end=arr+offset
    if(first&&!s.A.has(b)&&!s.B.has(b))incoming.push({a,b,id,n,start,end})
    if(s.B.has(b)&&!s.A.has(a)&&!s.B.has(a)){
     if(!board.has(a))board.set(a,[])
     board.get(a).push({a,b,id,n,start,end})
    }
   }
  }
 }
 for(const opts of board.values())opts.sort((a,b)=>a.start-b.start)
 return {board,incoming}
}
function indexed(s,index){
 const {byStop,stations,maxDay,active}=index
 const tripsFor=set=>new Set([...set].flatMap(a=>[...(byStop.get(a)||[])]))
 const incoming=[],board=new Map()
 const dates=new Map()
 const runs=k=>{
  if(!dates.has(k))dates.set(k,active(date(s.d,k)))
  return dates.get(k)
 }
 let latest=-1
 for(const {row:r,id,n,service} of tripsFor(s.A)){
  for(let i=3;i+3<r.length;i+=3){
   const a=stations[r[i]][1]
   if(!s.A.has(a))continue
   const k=-Math.floor(r[i+2]/1440),start=r[i+2]+1440*k
   if(!runs(k)?.has(service))continue
   for(let j=i+3;j<r.length;j+=3){
    const b=stations[r[j]][1],end=r[j+1]+1440*k
    if(a===b||end<=start)continue
    const leg={id,n,a,b,start,end,off:k*1440,stop:j}
    if(s.B.has(b))s.rows.push({...leg,names:new Set([n])})
    else if(!s.A.has(b)){incoming.push(leg);latest=Math.max(latest,end+1440)}
   }
  }
 }
 for(const {row:r,id,n,service} of tripsFor(s.B)){
  for(let j=6;j<r.length;j+=3){
   const b=stations[r[j]][1]
   if(!s.B.has(b))continue
   for(let k=-maxDay;k*1440<=latest;k++){
    if(!runs(k)?.has(service))continue
    const end=r[j+1]+1440*k
    for(let i=3;i<j;i+=3){
     const a=stations[r[i]][1],start=r[i+2]+1440*k
     if(start<0||start>latest||end<=start||s.A.has(a)||s.B.has(a))continue
     if(!board.has(a))board.set(a,[])
     board.get(a).push({id,n,a,b,start,end})
    }
   }
  }
 }
 for(const opts of board.values())opts.sort((a,b)=>a.start-b.start)
 s.index={board,incoming}
}
function rankLocal(s,allowed,min,max,kind){
 const result=[],quotes=new Map(),opt=preferences(),worth=+v('worth')
 const quote=l=>{
  if(!quotes.has(l))quotes.set(l,window.fareModel?.estimate(l,s.d)?.[0]?.price??Infinity)
  return quotes.get(l)
 }
 function add(x,y,gap=0,o=null){
  const fare=quote(x)+(y?quote(y):0)+(o?(o.cost??Infinity)/10:0)
  const total=x.start==null?Infinity:(y||x).end-x.start,wait=Math.max(0,gap-(o?.ride||0))
  const score=[fare+total*worth/60,fare,total,x.start??Infinity,wait][sort]
  result.push({x,y,gap,o,fare,total,wait,score})
 }
 for(const x of s.rows){
  x.n??=[...x.names].join(' / ')
  if(allowed([...x.names],serviceClass(x,s.d)))add(x)
 }
 if(s.index&&kind!==1&&max>=min){
  const {board,incoming}=s.index,targets=new Map()
  for(const x of incoming){
   if(!targets.has(x.b)){
    const sameCity=cities.get(cityOf(x.b))||[]
    targets.set(x.b,[x.b,...[...sameCity].filter(a=>a!==x.b&&board.has(a)&&interchange.route(x.b,a))])
   }
   for(const a of targets.get(x.b)){
    const opts=board.get(a)
    if(!opts)continue
    const o=a===x.b?null:interchange.ride(x.b,a,x.end,opt,s.d)
    if(a!==x.b&&!o)continue
    const ready=Math.max(x.end+Math.max(1,min),o?o.end+opt.enter:0)
    let lo=0,hi=opts.length
    while(lo<hi){
     const mid=(lo+hi)>>1
     if(opts[mid].start<ready)lo=mid+1
     else hi=mid
    }
    for(let i=lo;i<opts.length;i++){
     const y=opts[i],gap=y.start-x.end
     if(gap>max)break
     if(x.id===y.id||x.n===y.n||x.a===y.b)continue
     y.fast??=serviceClass(y,date(s.d,Math.floor(y.start/1440)))
     if(allowed([x.n,y.n],serviceClass(x,s.d),y,gap))add(x,y,gap,o)
    }
   }
  }
 }
 return result.sort((a,b)=>a.score-b.score||a.total-b.total||a.x.start-b.x.start)
}
async function verifyRoute(s,r){
 if(!r||s.checking||busyNet||reply)return
 const checkingJob=s.deep
 s.checking=true;s.checked='正在按乘车日核对各段…';paint()
 try{
  const notes=[]
  let sum=r.path?r.path.reduce((n,l)=>n+(l.o?(l.o.cost??Infinity)/10:0),0):r.o?r.o.cost/10:0
  for(const l of r.path||[r.x,r.y].filter(Boolean)){
   const offset=Math.floor(l.start/1440),d=date(s.d,offset)
   if(!scheduleRange(d)||!codes[l.a]||!codes[l.b]){notes.push(l.n+' 超出可查范围');sum=Infinity;continue}
   const p=await legRequest(l.a,l.b,d)
   if(s!==app.state||r.path&&s.deep!==checkingJob)return
   const match=extract(p,l.a,l.b,d,offset).find(t=>t.a===l.a&&t.b===l.b&&l.n.split('/').includes(t.n)&&t.start===l.start&&t.end===l.end)
   const fare=match?price(match):Infinity
   sum+=fare
   notes.push(l.n+' '+l.a+'→'+l.b+' '+(!p?'请求失败':!match?'未匹配到有票班次':isFinite(fare)?'有票 ¥'+fare+' 起':'有票，价格待核'))
  }
  s.checked=notes.join(' · ')+(isFinite(sum)?' · '+(r.o||r.path?.some(l=>l.o)?'含估算接驳约 ':'合计 ')+'¥'+Number(sum.toFixed(1))+' 起':'')
 }catch{ s.checked='核查未完成，可稍后再试。' }
 finally{s.checking=false;if(r.path&&s.deep!==checkingJob)s.checked='';if(s===app.state)paint()}
}
async function local(s){
 const token=s.token={}
 s.loading=true;s.failed=false;s.index=null;s.rows=[]
 const relevant=stops=>stops.some(x=>s.A.has(x[0])||s.B.has(x[0]))
 if(info.gtfs&&!info.days[s.d]){s.loading=false;return}
 if(info.gtfs&&window.quickRailIndex?.()){
  indexed(s,quickRailIndex())
  s.loading=false
  return
 }
 const dates=Object.keys(info.days).filter(d=>d===s.d||d<s.d&&(!info.gtfs||Date.parse(s.d)-Date.parse(d)<=4*86400000)&&info.days[d][3]>0)
 const groups=new Map(),records=[]
 for(const d of dates){
  const day=await load(d)
  if(s!==app.state||s.token!==token)return
  if(!day){s.failed=true;continue}
  const off=(Date.parse(s.d)-Date.parse(d))/60000
  for(const [id,stops] of Object.entries(day.stops))if(stops.at(-1)?.[1]>=off&&relevant(stops))records.push({id,stops,offset:-off})
  for(const [n,from,to,id] of day.rows){
   const stops=day.stops[id]
   function add(a,b,start,end){
    if(!s.A.has(a)||!s.B.has(b)||a===b)return
    const key=[d,id,a,b].join('|')
    if(!groups.has(key))groups.set(key,{id,names:new Set(),a,b,start,end})
    groups.get(key).names.add(n)
   }
   if(!stops?.length){if(!off)add(from,to);continue}
   if(stops.at(-1)[1]<off)continue
   for(const [i,[a,,dep]] of stops.entries()){
    if(!s.A.has(a)||dep==null||dep<off||dep>=off+1440)continue
    for(const [b,arr] of stops.slice(i+1))if(arr!=null&&arr>dep)add(a,b,dep-off,arr-off)
   }
  }
 }
 s.rows=[...groups.values()]
 // Also check trains originating after midnight if a first leg exists.
 const initial=localConnections(s,records)
 s.index=initial
 if(initial.incoming.length){
  const latest=initial.incoming.reduce((m,l)=>Math.max(m,l.end),0)+1440
  for(const d of Object.keys(info.days)){
   const offset=(Date.parse(d)-Date.parse(s.d))/60000
   if(offset<=0||offset>latest||!info.days[d][3])continue
   const day=await load(d)
   if(s!==app.state||s.token!==token)return
   if(!day){s.failed=true;continue}
   for(const [id,stops] of Object.entries(day.stops))if(relevant(stops))records.push({id,stops,offset})
  }
  if(records.some(r=>r.offset>0))s.index=localConnections(s,records)
 }
 s.loading=false
 app.paint()
}
const button=$('search').querySelector('.primary'),example=$('caseBtn').closest('.card'),footer=document.querySelector('main footer')
const prefs=['avoid','t0'].map(id=>$(id).parentElement)
const fields=()=>['from','to','day'].map(v)
const app=window.homeRail={reload(){stopDeep(app.state);days.clear();if(app.state&&!app.state.error){local(app.state);paint()}},chaseDay:d=>info.days[d]?load(d):Promise.resolve(null),active:true,submitting:null,state:null,search,sync,paint}
const manual=$('mode').onclick
function switchTo(active){
 if(!active)stopDeep(app.state)
 app.active=active
 $('realMode').hidden=active
 if(active&&sort>4)sort=0
 example.hidden=active
 if(footer)footer.hidden=active
 $('kind').options[0].text=active?'直达与联网中转':'直达或最多换乘三次'
 for(const el of [prefs[0],prefs[1].parentElement,prefs[1].parentElement.nextElementSibling])el.hidden=active
 button.textContent=active?'极速搜索':'比较清单'
 render()
}
$('mode').onclick=()=>{
 if(!app.active)return manual()
 app.saved=fields()
 demo=false
 switchTo(false)
}
$('realMode').onclick=()=>{
 if(app.saved)app.saved.forEach((x,i)=>set(['from','to','day'][i],x))
 switchTo(true)
}
$('save').addEventListener('click',()=>{if(app.active&&!$('modal').open){app.saved=fields();switchTo(false)}})
for(const [id,title] of [['from','出发城市 / 车站'],['to','到达城市 / 车站']])$(id).parentElement.firstChild.nodeValue=title
function search(){
 stopDeep(app.state)
 clearTimeout(app.retry)
 const [a,b,d]=fields(),left=resolvePlace(a),right=resolvePlace(b)
 const s=app.state={a,b,d,A:left.stations,B:right.stations,rows:[],loading:true,items:[],limit:40}
 if(!left.main||!right.main||!d||a===b||!/^\d{4}-\d\d-\d\d$/.test(d)){
  s.error='请填写不同的起点和终点，或从列表选择已收录的城市或车站。';return paint()
 }
 local(s)
 if(info.gtfs&&!scheduleRange(d)){s.note='常规预售期外 · 仅按本地参考时刻规划，开行待核实。'}
 else if(!web)s.note='浏览器中仅查本地库，桌面版可自动联网。'
 else if(left.main===right.main)s.note='同城站点请指定不同的出发站和到达站。'
 else if(busyNet){
  s.note='上一趟查询尚未结束，已排队，先看本地结果。'
  function next(){
   if(s!==app.state||!app.active||$('online').hidden===false||JSON.stringify(fields())!==JSON.stringify([a,b,d]))return
   if(busyNet)app.retry=setTimeout(next,500);else search()
  }
  app.retry=setTimeout(next,500)
 }
 else{
  set('nf',left.main);set('nt',right.main);set('nd',d)
  app.submitting=s
  try{$('netForm').requestSubmit()}finally{app.submitting=null}
 }
 paint()
}
function sync(){
 if(!q?.home||q.home!==app.state)return
 const s=q.home
 s.items=q.items.filter(({x,y})=>s.A.has(x.a)&&s.B.has((y||x).b))
 s.note=(busyNet?'联网查询中…':'联网查询结束')+' · 直达 '+s.items.filter(r=>!r.y).length+' · 中转或换座 '+s.items.filter(r=>r.y&&r.source!=='山海行组合').length+' · 自行组合 '+s.items.filter(r=>r.source==='山海行组合').length+[q.directNote,q.transferNote].filter(Boolean).map(t=>' · '+t).join('')
 paint()
}
function price(l){
 const values=l.seats.map((t,i)=>/^(有|[1-9]\d*)$/.test(t)&&l.prices?.[i]>0?l.prices[i]:Infinity)
 return Math.min(...values)/10
}
function deepKey(){
 return JSON.stringify([...fields(),...['skip','via','min','max','cap','kind','chCut'].map(v),preferences()])
}
function stopDeep(s){
 const j=s?.deep
 if(j){clearTimeout(j.timer);j.paused=true;s.deep=null;s.checked=''}
}
// Prioritize stops of the cheapest quoted through service even if sold out.
// Its fare guides exploration only. It is never offered unless available.
function planChecks(s,c,source,target,provisional=false){
 const {byStop}=quickRailIndex()
 const freq=new Map()
 for(const [a,set] of byStop){
  const city=cityOf(a)
  freq.set(city,(freq.get(city)||0)+set.size)
 }
 const services=s.items.filter(r=>!r.y).map(({x})=>({x,amount:Math.min(...(x.prices||[]).filter(p=>p>0))})).sort((a,b)=>a.amount-b.amount)
 const stops=new Map()
 const add=(a,time,weight)=>{
  const city=cityOf(a)
  if(!codes[a]||s.A.has(a)||s.B.has(a)||city===cityOf(source)||city===cityOf(target))return
  const priority=(freq.get(city)||1)*weight*(time<1440?1:.3)
  if(!stops.has(city)||stops.get(city).priority<priority)stops.set(city,{a,time,priority})
 }
 for(const {x,amount} of services){
  if(!provisional&&!isFinite(amount))continue
  const t=[...(byStop.get(x.a)||[])].find(t=>t.id===x.trainNo||t.n.split('/').includes(x.n))
  if(!t)continue
  const r=t.row,station=i=>c.index.stations[r[i]][1]
  for(let i=3;i<r.length;i+=3)if(station(i)===x.a&&r[i+2]%1440===x.start){
   for(let k=i+3;k<r.length;k+=3){
    if(station(k)===x.b)break
    add(station(k),x.start+r[k+1]-r[i+2],1)
   }
  }
  if(stops.size>=3)break
 }
 if(c.hasVia)for(const a of byStop.keys())if(c.via(a))add(a,0,10000)
 for(const l of s.index.incoming)if(s.index.board.has(l.b))add(l.b,l.end,.08)
 const hubs=[...stops.values()].sort((a,b)=>b.priority-a.priority).slice(0,3).sort((a,b)=>a.time-b.time)
 const requests=[],seen=new Set()
 function request(a,b,k,rank){
  const key=[a,b,k].join('|')
  if(!seen.has(key)&&k*1440<=c.until&&scheduleRange(date(s.d,k))){
   seen.add(key);requests.push({a,b,k,rank})
  }
 }
 if(c.kind!==1)for(const [i,h] of hubs.entries()){
  const day=Math.floor(h.time/1440)
  request(source,h.a,0,2*i)
  request(h.a,target,day,2*i+1)
  if(i&&c.limit>=3){
   const prev=hubs[i-1]
   request(prev.a,h.a,Math.floor(prev.time/1440),2*i+1.1)
  }
  if(h.time%1440+c.max>=1440||s.index.incoming.some(l=>l.b===h.a&&l.end+c.max>=(day+1)*1440))request(h.a,target,day+1,10+i)
 }
 return requests
}
function liveFare(l){
 let best=null
 for(const [i,t] of l.seats.entries()){
  const p=l.prices?.[i]
  if(!/^(有|[1-9]\d*)$/.test(t)||!Number.isSafeInteger(p)||p<=0)continue
  if(!best||p<best.price)best={price:p,left:t,seat:seatNames[i]}
 }
 return best
}
const liveKey=l=>[l.a,l.b,l.n,l.start,l.end].join('|')
function updateQuotes(state,list){
 for(const l of list){
  if(!l||!l.a||!l.b||!Number.isInteger(l.start)||!Number.isInteger(l.end)||l.end<=l.start)continue
  const key=liveKey(l),fare=liveFare(l)
  if(!fare){state.tickets.delete(key);continue}
  const run=l.trainNo&&/^\d{8}$/.test(l.originDate)?l.trainNo+'@'+l.originDate:null
  state.tickets.set(key,{...l,...fare,run})
 }
}
// A queried section is a two-stop edge, even when absent from the timetable.
// The absolute times already include the day offset. Do not repeat daily.
async function rankTickets(s,c,state,alive){
 const byStop=new Map(),stations=[],ids=new Map(),first=[],live=[]
 const pos=a=>{
  if(!ids.has(a)){ids.set(a,stations.length);stations.push(['',a])}
  return ids.get(a)
 }
 for(const ticket of state.tickets.values()){
  const {a,b,n,start,end}=ticket
  if(start<0||end>c.until||a===b)continue
  const id=live.push(ticket)-1
  const t={id,n,service:0,row:[id,n,0,pos(a),start,start,pos(b),end,end]}
  for(const v of [a,b]){
   if(!byStop.has(v))byStop.set(v,new Set())
   byStop.get(v).add(t)
  }
  if(start<1440&&s.A.has(a))first.push({id,n,a,b,start,end,off:0,stop:6})
 }
 const job={groups:new Map(),visited:0,found:0,version:0,cut:0,pruned:0}
 const active=k=>k===0?new Set([0]):null
 const it=deepSearch({...c,first,live,index:{byStop,stations,maxDay:0,active},quote:l=>live[l.id].price/10},job)
 let t=performance.now()
 for(const _ of it)if(performance.now()-t>10){
  await new Promise(resolve=>setTimeout(resolve,0))
  if(!alive())return
  t=performance.now()
 }
 state.rows=[...job.groups.values()].flat().filter(r=>isFinite(r.cost)).sort((a,b)=>a.cost-b.cost||a.total-b.total||a.changes-b.changes)
 state.live=live
 const best=state.rows[0]
 if(best&&best.cost<state.low){
  state.low=best.cost
  state.history.push([best.cost,Math.round(performance.now()-state.begin),best.path.map(l=>l.n)])
 }
}
// A unique runId is shared with the existing serial interface. A reply for
// a stopped search may release its slot, but cannot mutate another search.
const pendingRail=new Map()
let nextDeparture=0
web?.addEventListener('message',e=>{
 const id=e.data?.part
 if(id)pendingRail.get(id)?.(e.data.payload)
})
function requestSection(a,b,d){
 if(!codes[a]||!codes[b])return Promise.resolve({error:'station'})
 if(!window.parallelRail)return legRequest(a,b,d,true)
 return new Promise(resolve=>{
  const id=String(++runId)
  const finish=p=>{
   clearTimeout(timer)
   pendingRail.delete(id)
   resolve(p)
  }
  const timer=setTimeout(()=>finish({error:'timeout'}),30000)
  pendingRail.set(id,finish)
  try{web.postMessage('deep:'+id+':'+[codes[a],codes[b],d,a,b].join('|'))}
  catch{finish({error:'component'})}
 })
}
async function autoTickets(s,j,c){
 const state=j.online={tickets:new Map(),history:[],low:Infinity,rows:[],log:[],begin:performance.now(),note:'等待直达与中转查询',running:true}
 const alive=()=>s===app.state&&app.active&&s.deep===j&&!state.stopped&&deepKey()===j.key
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const render=()=>{if(s===app.state&&s.deep===j)drawOnline(s,j)}
 const width=window.parallelRail?3:1
 const samples=[]
 let failure=''
 const channelBusy=()=>busyNet&&!(width>1&&q?.home===s)
 const capacity=()=>width-(busyNet&&width>1?1:0)
 async function ready(){
  while(alive()&&!failure&&(j.paused||channelBusy()||reply||s.checking||pendingRail.size>=capacity()))await sleep(35)
  if(q?.home!==s)failure="已切换查询"
  if(q?.home===s&&q.blocked)failure="官网要求验证或限制查询，已停止补查"
  return alive()&&!failure
 }
 function apply({a,b,k,p}){
  // Never reuse removed services or infer availability from an older quote.
  for(const [key,l] of state.tickets)if(l.a===a&&l.b===b&&Math.floor(l.start/1440)===k)state.tickets.delete(key)
  for(const {legs:[l]} of p.rows){
   const start=minutes(l.s)+k*1440
   state.tickets.delete(liveKey({...l,start,end:start+minutes(l.len)}))
   if(window.parallelRail)samples.push({...l,start,end:start+minutes(l.len)})
  }
  updateQuotes(state,extract(p,a,b,date(s.d,k),k))
 }
 // While direct results load, use the timetable only to order lookups.
 // On the first direct response replace the unsent tail with the full
 // official-price plan. Never count provisional services as priced.
 const signature=t=>[t.a,t.b,t.k].join('|')
 const source=q?.a,target=q?.b
 let synced=false
 function reconcile(tasks,cursor){
  if(synced||q?.home!==s||!q.direct)return false
  synced=true
  updateQuotes(state,s.items.filter(r=>!r.y).map(r=>r.x))
  const sent=new Set(tasks.slice(0,cursor).map(signature))
  const final=planChecks(s,c,source,target).sort((a,b)=>a.rank-b.rank)
  tasks.splice(cursor,tasks.length,...final.filter(t=>!sent.has(signature(t))))
  state.count=tasks.length
  return true
 }
 async function batch(tasks,confirm){
  // Keep network requests in flight while JS scores the previous replies.
  // Commit in plan order, so an out-of-order response can't change the winner.
  const results=[]
  let cursor=0,commit=0,revision=0,computed=0
  const worker=async()=>{
   while(cursor<tasks.length){
    if(!await ready()||cursor>=tasks.length)return
    const left=nextDeparture-performance.now()
    if(left>0){await sleep(Math.ceil(left));continue}
    if(!alive()||failure||j.paused||channelBusy()||pendingRail.size>=capacity())continue
    nextDeparture=performance.now()+(width>1?250:850)
    if(!confirm&&cursor<tasks.length&&reconcile(tasks,cursor))revision++
    if(cursor>=tasks.length)return
    const i=cursor++,{a,b,k}=tasks[i],d=date(s.d,k)
    state.note=(confirm?'复核 ':'补查 ')+(i+1)+'/'+tasks.length+' · '+a+' → '+b+' · '+d
    render()
    const p=await requestSection(a,b,d)
    if(!alive())return
    const failed=railFailure(p,a,b,d)||(p.rows.some(r=>r.legs.length!==1)?'区段数据不完整':'')
    if(!failed&&p.skippedTimes?.length)state.skippedTimes=(state.skippedTimes||0)+p.skippedTimes.length
    state.log.push([a,b,d,p?.rows?.length,failed])
    if(failed){failure=failed;return}
    results[i]={a,b,k,p}
    while(results[commit]){
     apply(results[commit++])
     revision++
    }
   }
  }
  let done=false
  const work=Promise.all(Array.from({length:Math.min(width,tasks.length)},()=>worker().catch(e=>{failure=e.message||'请求中断'}))).then(()=>{done=true})
  while(!done&&alive()&&!failure){
   if(!confirm&&cursor<tasks.length&&reconcile(tasks,cursor))revision++
   if(!confirm&&!j.paused&&computed<revision){
    computed=revision
    await rankTickets(s,c,state,alive)
    render()
   }else await sleep(30)
  }
  await work
  if(!alive())return false
  if(failure)throw Error(failure)
  if(commit!==tasks.length)throw Error('部分查询尚未完成')
  if(computed<revision)await rankTickets(s,c,state,alive)
  render()
  return alive()
 }
 try{
  render()
  if(!await ready()){if(failure)throw Error(failure);return}
  if(q?.home!==s||q.blocked)throw Error('请先通过首页重新查询或在官网完成验证')
  const tasks=[]
  if(!reconcile(tasks,0)&&s.rows.length&&width>1){
   const hints=s.rows.map(l=>({x:{...l,trainNo:l.id}}))
    .sort((a,b)=>(b.x.end-b.x.start)-(a.x.end-a.x.start))
   tasks.push(...planChecks({...s,items:hints},c,source,target,true).sort((a,b)=>a.rank-b.rank))
  }
  state.count=tasks.length
  await rankTickets(s,c,state,alive)
  if(!await batch(tasks,false))return
  while(alive()&&!synced&&busyNet&&q?.home===s&&!q.direct)await sleep(35)
  if(!alive())return
  if(q?.home!==s||q.blocked||!q.direct||q.direct==='直达查询超时')throw Error('未能完成直达查询')
  const previous=tasks.length
  if(reconcile(tasks,previous)){
   await rankTickets(s,c,state,alive)
   if(!await batch(tasks.slice(previous),false))return
  }
  for(let attempt=0;attempt<2&&state.rows.length;attempt++){
   const best=state.rows[0],key=best.path.map(liveKey).join(';')
   if(!await batch(best.path.map(l=>({a:l.a,b:l.b,k:Math.floor(l.start/1440)})),true))return
   if(key===state.rows[0]?.path.map(liveKey).join(';')){state.verified=true;break}
  }
  while(alive()&&q?.home===s&&busyNet)await sleep(35)
  if(q?.home===s&&q.blocked)throw Error('官网要求验证或限制查询')
  state.note=state.verified?'最低候选各段已复核':state.rows.length?'票况有变，请再核查':'未找到全段有票实价'
 }catch(e){state.verified=false;state.note='联网中断 · '+e.message}
 finally{
  if(alive()&&samples.length)await fareModel.learn(samples,s.d)
  state.running=false
  state.ms=Math.round(performance.now()-state.begin)
  if(state.stopped){state.verified=false;state.note='已停止补查'}
  render()
 }
}
function onlineOrder(rows,mode,worth){
 const score=r=>mode===0?r.cost+r.total*worth/6:mode===4?r.wait:r.cost
 return rows.slice().sort((a,b)=>score(a)-score(b)||a.cost-b.cost||a.total-b.total||a.changes-b.changes)
}
function drawOnline(s,j){
 const box=$('liveDeep'),state=j?.online
 if(!box)return
 if(!state){box.innerHTML='';return}
 let html='<div style="padding:12px;background:#eef6ee;border-radius:12px"><b>有票实价 · 本轮候选 '+state.rows.length+' 组</b><p>'+esc(state.note)+(state.skippedTimes?' · 补查及复核跳过异常时刻 '+state.skippedTimes+' 组次':'')+' · 已查 '+state.log.length+' 次'+(state.ms?' · '+(state.ms/1000).toFixed(2)+' 秒':'')+'</p>'
 if(state.running)html+='<button id="stopAuto">停止联网补查</button>'
 const mode=state.displayMode??1,worth=Math.max(0,Number(v('worth'))||0)
 html+='<div style="display:flex;gap:6px;flex-wrap:wrap">'+[[0,'综合均衡'],[1,'最省钱'],[4,'少等车']].map(([i,label])=>'<button type="button" data-online-mode="'+i+'" aria-pressed="'+(i===mode)+'" class="'+(i===mode?'primary':'')+'">'+label+'</button>').join('')+'</div>'
 html+='<p>'+(mode===0?'按总价加时间成本比较，每小时 ¥'+worth:mode===4?'按净等候比较，扣除异站接驳在途时间':'总价含已知接驳估价')+'。仅展示前三组，自动复核仍针对最低价。</p>'
 for(const r of onlineOrder(state.rows,mode,worth).slice(0,3)){
  const fee=r.path.reduce((a,l)=>a+(l.o?.cost||0),0)
  const ride=r.path.reduce((a,l)=>a+(l.o?.ride||0),0)
  html+='<article style="border-top:1px solid #bfd5c9;padding:10px 0"><b>'+'¥'+r.cost/10+' · 全程 '+dur(r.total)+'</b><p>净等 '+(r.wait?dur(r.wait):'0 分钟')+' · 换乘 '+r.changes+' 次'+(r.path.some(l=>l.o)?' · 含接驳约 ¥'+fee/10+' / '+dur(ride):'')+'</p>'
  for(const l of r.path){
   const t=state.live[l.id]
   if(l.o)html+=interchange.guide(l.o,l.start,+v('chCut'),preferences().enter-v('chCut'))
   html+='<p>'+(l.same?'同车分段 · ':'')+esc(l.n+' '+l.a)+' '+clock(l.start)+' → '+esc(l.b)+' '+clock(l.end)+' · '+esc(t.seat)+' ¥'+t.price/10+' · 余票 '+esc(t.left)+'</p>'
  }
  html+=bookingButton(r.path,s.d)+'</article>'
 }
 box.innerHTML=html+'<small>仅比较本轮已查且有票的席别，票况会变化。下方为本地规划，可含无票线索。</small></div>'
 for(const b of box.querySelectorAll('[data-online-mode]'))b.onclick=()=>{state.displayMode=+b.dataset.onlineMode;drawOnline(s,j)}
 if($('stopAuto'))$('stopAuto').onclick=()=>{state.stopped=true;state.note='正在停止';$('stopAuto').disabled=true}
}

function mountDeep(s){
 const root=$('deepBox')
 if(!root)return
 if(!info.gtfs||s.loading||!s.index){root.textContent='深度搜索需要先同步铁路时刻表。';return}
 if(v('cap')!==''){root.textContent='深搜使用模型估价。请先清空预算，实际价格与余票需另行核查。';stopDeep(s);return}
 if(s.deep&&s.deep.key!==deepKey())stopDeep(s)
 const opt=s.deepOptions??={days:3,count:4,time:'23:59',split:true,online:true}
 const options=(arr,selected)=>arr.map(n=>'<option value="'+n+'" '+(n===selected?'selected':'')+'>'+(n||'不限到达时间')+'</option>').join('')
 root.innerHTML='<div class="bar"><b>深度搜索</b><small>正向与反向联合筛选</small></div>'+
 '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:end"><label>最多乘车段数<select id="deepCount">'+options([2,3,4],opt.count)+'</select></label><label>含出发日在内的天数<select id="deepDays">'+options([1,2,3,4,5,7,0],opt.days)+'</select></label><label>末日最晚抵达<input type="time" id="deepTime" value="'+opt.time+'"></label><label><input type="checkbox" style="width:auto" id="deepSplit" '+(opt.split?'checked':'')+'> 同车分段</label></div>'+
 (web&&scheduleRange(s.d)?'<label><input id="autoFare" style="width:auto" type="checkbox" '+(opt.online?'checked':'')+'> 自动联网比价 · 优先补查最多三个中转城市，复核最低候选</label>':'')+
 '<p id="deepRange"></p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary" id="deepStart">开始深搜</button><button id="deepPause" hidden></button></div><p id="deepStatus" role="status"></p><small>复用极速首段。每段单独计票，同车分段不计换乘，可能需要换座。保留时间、费用、净等候和换乘次数各有优势的组合，缺价单列。估价取开始深搜时的样本，核价后可重搜。余票待核。</small><div id="liveDeep"></div><div id="deepRows"></div>'
 function configure(){
  stopDeep(s)
  Object.assign(opt,{days:+v('deepDays'),count:+v('deepCount'),time:v('deepTime'),split:$('deepSplit').checked})
  show()
 }
 if($('autoFare'))$('autoFare').onchange=()=>{opt.online=$('autoFare').checked;configure()}
 for(const id of ['deepDays','deepCount','deepTime','deepSplit'])$(id).onchange=configure
 function show(){
  const end=date(s.d,opt.days-1)
  $('deepTime').disabled=!opt.days
  $('deepRange').textContent=(opt.days?'最晚 '+end+' '+opt.time:'不限到达时间，受运行日历及段数限制')+' · 每次换乘间隔 '+v('min')+'–'+Math.min(+v('max'),1440)+' 分'+(opt.days&&end>info.end?' · 超出部分始发日资料，结果可能不全':'')
  const j=s.deep
  drawOnline(s,j)
  $('deepStart').textContent=j?'重新搜索':'开始深搜'
  $('deepPause').hidden=!j||j.done
  $('deepPause').textContent=j?.paused?'继续搜索':'暂停搜索'
  $('deepStatus').textContent=j?((j.paused?'已暂停 · ':'')+j.phase+' · 已检查 '+j.visited.toLocaleString()+' 次 · 时间排除 '+j.cut.toLocaleString()+' · 比价筛除 '+j.pruned.toLocaleString()+(j.done?'':' · 结果未完整')):''
  const box=$('deepRows')
  if(!j){box.innerHTML='';return}
  const signature=[j.version,j.limit,sort,v('worth'),j.done].join('/')
  if(box.dataset.rev===signature)return
  box.dataset.rev=signature
  const score=r=>[r.cost+r.total*+v('worth')/6,r.cost,r.total,r.depart,r.wait][sort]
  const rows=[...j.groups.values()].flat().sort((a,b)=>score(a)-score(b)||a.total-b.total||a.changes-b.changes)
  const tabs=['全部','多次换乘','同车分段','已有估价']
  const filtered=rows.filter(r=>[true,r.changes>=2,r.split,isFinite(r.cost)][j.filter])
  let h='<p>保留 '+rows.length+' 组 · 当前 '+filtered.length+' 组</p><div style="display:flex;flex-wrap:wrap;gap:5px">'+tabs.map((t,i)=>'<button data-view="'+i+'" '+(j.filter===i?'disabled':'')+'>'+t+'</button>').join('')+'</div>'
  if(j.done&&!filtered.length)h+='<p>当前范围及筛选下没有方案，可放宽条件后重查。</p>'
  for(const [i,r] of filtered.slice(0,j.limit).entries()){
   h+='<article style="border-top:1px solid #d3e1da;padding:14px 0"><div class="bar"><b>'+r.path.length+' 段 · 换乘 '+r.changes+' 次 · '+dur(r.total)+'</b><b>'+(isFinite(r.cost)?'估价 ¥'+r.cost/10:'票价待核')+'</b></div><small>净等 '+dur(r.wait)+(r.split?' · 分段购票，换座待确认':'')+'</small>'
   for(const l of r.path){
    if(l.o)h+=interchange.guide(l.o,l.start,+v('chCut'),preferences().enter-v('chCut'))
    const m=j.estimate(l,s.d)?.[0]
    h+='<p>'+(l.same?'同车续乘 · ':'')+'<b>'+esc(l.n)+'</b>　'+esc(l.a)+' '+clock(l.start)+' → '+esc(l.b)+' '+clock(l.end)+'　<small>'+(m?'估 ¥'+m.price+' '+esc(m.seat):'待核价')+'</small></p>'
   }
   h+=bookingButton(r.path,s.d)
   if(web&&r.path.every(l=>scheduleRange(date(s.d,Math.floor(l.start/1440)))))h+=' <button data-verify="'+i+'" '+(s.checking||busyNet?'disabled':'')+'>逐段核查</button>'
   h+='</article>'
  }
  if(filtered.length>j.limit)h+='<button id="deepMore">再看 10 组</button>'
  box.innerHTML=h
  box.onclick=e=>{
   const {view,verify}=e.target.dataset
   if(view!=null){j.filter=+view;j.limit=6}
   else if(e.target.id==='deepMore')j.limit+=10
   else if(verify!=null){verifyRoute(s,filtered[+verify]);return}
   else return
   delete box.dataset.rev;show()
  }
 }
 function run(j){

  let draw=0
  j.paused=false
  function slice(){
   if(j.paused||s!==app.state||s.deep!==j)return
   if(j.key!==deepKey()||!app.active){stopDeep(s);if(app.active)paint();return}
   const t=performance.now()
   try{
    do{j.done=j.it.next().done}while(!j.done&&performance.now()-t<11)
   }catch(e){j.done=true;j.phase='搜索中断，请重新搜索 · '+e.message;console.error(e)}

   if(t>draw||j.done||j.paused){j.show();draw=t+400}
   if(!j.done&&!j.paused)j.timer=setTimeout(slice,0)
  }
  slice()
 }
 $('deepStart').onclick=()=>{
  if(opt.days&&!opt.time){$('deepStatus').textContent='请填写最晚到达时间。';return}
  stopDeep(s)
  const p=preferences(),index=quickRailIndex(),kind=$('kind').selectedIndex
  const j=s.deep={key:deepKey(),groups:new Map(),limit:6,filter:0,visited:0,cut:0,pruned:0,found:0,version:0,show,estimate:fareModel.snapshot()}
  $('deepRows').removeAttribute('data-rev')
  const via=v('via')
  const adjacent=new Map()
  const neighbors=a=>{
   if(!adjacent.has(a))adjacent.set(a,[...(cities.get(cityOf(a))||[])].filter(b=>a!==b))
   return adjacent.get(a)
  }
  const dates=new Map()
  const config={
   index:{...index,active:k=>index.active(date(s.d,k))},first:[...s.rows,...s.index.incoming].sort((a,b)=>a.end-b.end),
   B:s.B,neighbors,kind,limit:opt.count,// First departure is before midnight. A segment cannot outlast its entire
   // service, even when boarded after midnight. No arbitrary end date needed.
   until:opt.days?1440*(opt.days-1)+minutes(opt.time):
    1439+opt.count*(index.maxDay+1)*1440+(opt.count-1)*Math.min(1440,+v('max')),split:opt.split,
   min:Math.max(1,+v('min')),max:Math.min(1440,+v('max')),enter:p.enter,transferFloor:p.enter+p.exit,
   skip:new Set(v('skip').toUpperCase().split(/[\s,，]+/)),hasVia:!!via,via:a=>a===via||cityOf(a)===via,
   fast:l=>{const k=Math.floor(l.start/1440);if(!dates.has(k))dates.set(k,date(s.d,k));return serviceClass(l,dates.get(k))},
   bridge:(l,a)=>interchange.ride(l.b,a,l.end,p,s.d),quote:l=>j.estimate(l,s.d)?.[0]?.price
  }
  j.it=deepSearch(config,j)
  run(j)
  if($('autoFare')?.checked&&q?.home===s)autoTickets(s,j,config)
 }
 $('deepPause').onclick=()=>{
  const j=s.deep
  if(j.paused)run(j)
  else{j.paused=true;clearTimeout(j.timer);show()}
 }
 if(s.deep)s.deep.show=show
 show()
}

function paint(){
 if(!app.active)return
 const s=app.state
 $('realMode').hidden=true
 $('mode').textContent='我的清单 / 演示'
 $('notice').textContent='本地铁路库 + 12306'
 $('tabs').innerHTML=['综合均衡','最省钱','总耗时最短','出发最早','少等车'].map((x,i)=>'<button class="'+(i===sort?'active':'')+'" data-i="'+i+'">'+x+'</button>').join('')
 $('count').textContent='铁路查询'
 $('links').innerHTML=''
 const out=$('results')
 if(s?.deep&&s.deep.key!==deepKey())stopDeep(s)
 if(!s||JSON.stringify(fields())!==JSON.stringify([s.a,s.b,s.d])||s.error){
  out.innerHTML='<div class="card">'+(s?.error||'输入城市可查同城各站，输入上海虹桥等具体站名可缩小范围。点击「极速搜索」同时查询本地目录和 12306。')+'</div>'
  return
 }
 const official=link(resolvePlace(s.a).main,resolvePlace(s.b).main,s.d,'去 12306 核对')
 $('links').innerHTML=official
 const kind=$('kind').selectedIndex,skip=v('skip').toUpperCase().split(/[\s,，]+/),via=v('via'),cap=v('cap')===''?Infinity:+v('cap')
 const min=+v('min'),max=+v('max')
 if(min<0||max<min||cap<0||+v('worth')<0){
  out.innerHTML='<div class="card">请检查预算和时间，最长等待不能短于最少换乘。</div>';return
 }
 const allowed=(ns,fast,y,gap,change)=>!ns.some(n=>skip.includes(n))&&(!via||y&&(y.a===via||cityOf(y.a)===via))&&(!y||change||gap>=Math.max(1,min)&&gap<=max)&&[true,!y,!!y,fast&&y&&!y.fast,!fast&&!y?.fast][kind]
 const live=s.items.filter(({x,y,gap,change})=>allowed([x.n,y?.n].filter(Boolean),x.fast,y,gap,change)).map(r=>{const o=interchange.plan(r,s.d);return {...r,o,fare:price(r.x)+(r.y?price(r.y):0)+(r.y&&r.x.b!==r.y.a?(o?.cost??Infinity)/10:0)}}).filter(r=>r.fare<=cap)
 const rank=r=>[r.fare+r.total*+v('worth')/60,r.fare,r.total,r.x.start,interchange.wait(r,r.o)][sort]
 live.sort((a,b)=>rank(a)-rank(b)||a.total-b.total)
 const localRows=cap===Infinity?rankLocal(s,allowed,min,Math.min(max,1440),kind):[]
 const direct=localRows.reduce((n,r)=>n+(!r.y),0),changes=localRows.length-direct
 $('count').textContent='联网 '+live.length+' 条 · 本地直达 '+direct+' 组 · 换乘一次 '+changes+' 组'
 const summary=(name,set)=>'<details><summary>'+esc(name)+' · '+set.size+' 站</summary>'+esc([...set].map(a=>a+'（'+interchange.tag(a)+'）').join('、'))+'</details>'
 let html='<div class="card"><div class="bar"><b>'+esc(s.a+' → '+s.b+'　'+s.d)+'</b>'+official+'</div>'+summary(s.a,s.A)+summary(s.b,s.B)+'<p>'+esc(s.note||'正在连接 12306…')+'</p><small>联网按铁路官方站组返回，本地按同城全站匹配。请核对实际上下车站。</small></div>'
 const heading=html+'<div class="card" id="deepBox"></div><p id="verifyStatus">'+esc(s.checked||'')+'</p>'
 html=''
 const refLabel=r=>{const text=window.fareModel?.label(r,s.d);return text?'<small style="display:block;color:#925520">'+esc(text)+'</small>':''}
 const leg=l=>'<p><b>'+esc(l.n)+'</b>　'+esc(l.a)+' '+clock(l.start)+' → '+esc(l.b)+' '+clock(l.end)+'</p><small>'+esc(l.avail?.join(' · ')||'余票待核')+'</small>'+(!isFinite(price(l))?refLabel(l):'')
 for(const {x,y,fare,total,gap,source,change,o} of live.slice(0,s.limit)){
  html+='<article class="card"><div class="bar"><b>'+(source==='山海行组合'?'山海行组合':'12306')+' · '+(change?'同车换座':y?'中转 '+dur(gap):'直达')+' · '+dur(total)+'</b><b>'+(isFinite(fare)?'¥'+Number(fare.toFixed(1))+' 起':'票价待核')+'</b></div>'+leg(x)+(y?(o?interchange.guide(o,y.start,+v('chCut'),Math.max(0,preferences().enter-v('chCut'))):x.b!==y.a?'<strong>异站换乘，接驳时间及费用另核</strong>':'')+leg(y):'')+bookingButton([x,y],s.d)+'</article>'
 }
 if(live.length>s.limit)html+='<button id="railMore">再显示 40 条</button>'
 const liveHTML=html
 html='<div class="card"><b>极速搜索 · '+esc(info.stamp?.slice(0,10)||'日期未知')+' 快照</b><p>直达与一次换乘，换乘间隔最多 24 小时。异站仅列有接驳参考且预留进站时间的组合。模型估价含已知接驳费，缺价不计为零。开行及余票待核。</p>'
 if(s.loading)html+='正在查找同城车站…'
 else if(s.failed)html+='部分日期的目录读取失败。'
 else if(!info.days[s.d])html+='所选日期超出本地始发日范围。'
 else if(cap!==Infinity)html+='预算筛选只使用可核实的联网报价，离线估价不参与。'
 else if(!localRows.length)html+='当前条件下没有匹配方案，请核对联网结果或调整条件。'
 const cheap=localRows.reduce((best,r)=>r.fare<(best?.fare??Infinity)?r:best,null)
 if(web&&cheap&&scheduleRange(s.d))html+='<button id="checkCheap" '+(busyNet||s.checking?'disabled':'')+'>核查最低估价 · '+esc([cheap.x,cheap.y].filter(Boolean).map(l=>l.n).join(' → '))+'</button>'

 const part=l=>'<p><b>'+esc(l.n)+'</b>　'+esc(l.a)+' → '+esc(l.b)+'　'+(l.start==null?'时刻待核':clock(l.start)+' → '+clock(l.end))+'</p>'+refLabel(l)
 for(const {x,y,o,wait,total,fare} of localRows.slice(0,s.localLimit||40)){
  const cut=+v('chCut')
  html+='<article style="border-top:1px solid #dce6dd;padding:14px 0"><div class="bar"><b>'+(y?(o?'异站':'同站')+'换乘 · 净等 '+dur(wait):'直达')+(isFinite(total)?' · 全程 '+dur(total):'')+'</b><b>'+(isFinite(fare)?'估价 ¥'+Number(fare.toFixed(1))+' 起':'票价待核')+'</b></div>'+part(x)+(o?interchange.guide(o,y.start,cut,preferences().enter-cut):'')+(y?part(y):'')+bookingButton([x,y],s.d)+'</article>'
 }
 if(localRows.length>(s.localLimit||40))html+='<button id="localMore">再显示 40 组</button>'
 const block=html+'</div>',keepOpen=$('localList')?.open&&$('localList').dataset.key===JSON.stringify(fields())
 out.innerHTML=heading+(live.length?'<details id="localList" class="card"><summary>极速搜索 · 直达 '+direct+' 组 · 换乘一次 '+changes+' 组</summary>'+block+'</details>':block)+liveHTML
 mountDeep(s)
 if($('localList')){ $('localList').dataset.key=JSON.stringify(fields());$('localList').open=!!keepOpen }
 const check=$('checkCheap')
 if(check)check.onclick=()=>verifyRoute(s,cheap)
 if($('localMore'))$('localMore').onclick=()=>{s.localLimit=(s.localLimit||40)+40;paint();if($('localList'))$('localList').open=true}
 if($('railMore'))$('railMore').onclick=()=>{s.limit+=40;paint()}
}
const showReal=()=>{$('realMode').hidden=app.active||!$('online').hidden||!$('rescue').hidden}
for(const id of ['home','urgent','goOnline'])$(id).addEventListener('click',showReal)
switchTo(true)
})()


