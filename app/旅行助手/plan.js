'use strict'
const routeCache=new Map()
const cityNames=['上海','北京','杭州']
const metroNames=new Map(dbData.stops.map(([id,c,n])=>[id,c]))
const cityStops=c=>dbData.stops.filter(x=>x[1]===c).map(x=>x[0])
const cityLines=c=>dbData.lines.filter(x=>x[0].slice(0,3)===cityStops(c)[0].slice(0,3)).map(x=>x[0]).sort((a,b)=>mp.labels.get(a).localeCompare(mp.labels.get(b),'zh-CN',{numeric:true}))
const atStops=id=>uniq((mp.boarding.get(id)||[]).map(x=>x.p.line))
const routes=(a,b)=>{
 if(!a||!b||a===b||a.slice(0,3)!==b.slice(0,3))return []
 const k=a+'|'+b
 if(routeCache.has(k))return routeCache.get(k)
 const choices=[metroSolve(mp,a,b,true),metroSolve(mp,a,b,false)].filter(Boolean)
 if(choices.length>1&&choices[0].count===choices[1].count&&choices[0].legs.length===choices[1].legs.length)choices.pop()
 choices.forEach(r=>{
  r.price=fareInfo(r)
  for(const l of r.legs){
   let last=l.from,dist=0
   for(let id of l.via){dist+=nightMeters.get([last,id].sort().join('|'))||NaN;last=id}
   l.distance=dist;l.ride=Math.ceil(dist/(l.line==='hz:19'?1000:550))
  }
 })
 if(routeCache.size>120)routeCache.clear()
 routeCache.set(k,choices);return choices
}
const defaultNight={day:'',time:'',exit:10,change:6,wait:8}
const rideMinutes=(r,opts)=>r.legs.reduce((a,l)=>a+l.ride+opts.wait,0)+(r.legs.length-1)*opts.change
function dateAt(day,t){return date(day,Math.floor(t/1440))}
const timeMark=(t)=>t>=1440?'+'+Math.floor(t/1440)+'日 '+fmtClock(t):fmtClock(t)
function amount(s,cap=9999999){
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(String(s))||+s>cap)throw Error('金额请填非负数，最多两位小数。')
 return fen(s)
}
function intRange(s,min=0,max=300){
 if(!/^\d+$/.test(''+s)||+s<min||+s>max)throw Error('请输入 '+min+' 到 '+max+' 的整数。')
 return +s
}
function toLeg(row){
 let [d,n,a,b,dep,arr,seat,p,k]=row.map(x=>String(x).trim().replaceAll('：',':'))
 const match=/^(\d{1,2}:\d\d)(?:\+(\d))?$/.exec(arr)
 if(!validDate(d)||!n||n.length>24||!a||!b||a===b||a.length>40||b.length>40||!seat||seat.length>22||!match)throw Error('请核对日期、车次、不同的起讫站、发到时刻与席别。')
 dep=dep.padStart(5,'0');arr=match[1].padStart(5,'0')
 if(!validTime(dep)||!validTime(arr))throw Error('时间请用 24 小时制，例如 08:15。')
 const t=mins(dep),u=mins(arr)+1440*(match[2]!==undefined?+match[2]:Number(mins(arr)<t))
 if(u<=t)throw Error('到达必须晚于出发，跨日请标注 +1。')
 if(k!=null&&k!==''&&(!/^\d{1,5}(\.\d{1,2})?$/.test(k)||+k<=0))throw Error('里程请填写正数。')
 return {d,n:n.toUpperCase(),a,b,t,u,seat,p:p==null||p===''||p==='?'?null:amount(p),km:k?+k:null}
}
function parseLegs(s){
 const arr=s.trim().split(/\r?\n/).filter(l=>l.trim())
 if(arr.length>300)throw Error('一次最多录入 300 行。')
 return arr.map((l,i)=>{try{
  const a=l.trim().split(/[\s，,]+/)
  if(a.length<7||a.length>9)throw Error('应为 7 至 9 列。')
  return toLeg(a)
 }catch(e){throw Error('第 '+(i+1)+' 行：'+e.message)}})
}
function legKey(x){return [x.d,x.n,x.a,x.b,x.t,x.u,x.seat,x.p,x.km].join('|')}
function mergeLegs(current,add){
 const index=new Map(current.map(x=>[legKey(x),x]))
 for(const item of add)if(!index.has(legKey(item)))index.set(legKey(item),item)
 if(index.size>300)throw Error('本机清单最多 300 段，请先整理旧记录。')
 return [...index.values()]
}
function dumpLeg(l){return [l.d,l.n,l.a,l.b,fmtClock(l.t),fmtClock(l.u)+(l.u>=1440?'+'+Math.floor(l.u/1440):''),l.seat,l.p==null?'?':l.p/100,l.km||''].join(' ').trim()}
const railLocal=n=>/^(地铁|公交|步行|打车|出租|市域|接驳|大巴|轮渡|自驾|骑行)/.test(n)
const distDay=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/60000)
function autoMetro(a,b,after,day,max=240){
 const u=railwayMetro[a],v=railwayMetro[b]
 if(!u||!v||u===v||u.slice(0,3)!==v.slice(0,3))return []
 const options={exit:10,change:6,wait:8}
 return routes(u,v).map(r=>{
  const t=after+options.exit,ride=rideMinutes(r,options)
  if(!Number.isFinite(ride))return null
  const n=nightCheck(r,dateAt(day,after),after%1440,options.exit,options.change,options.wait)
  if(n.miss||n.unknown||options.exit+n.firstWait>max)return null
  return {n:'地铁 '+r.legs.map(x=>mp.labels.get(x.line)).join('转'),a,b,start:t,end:t+ride+n.firstWait,seat:'跨站估算',p:r.price.fare==null?null:fen(r.price.fare),gap:options.exit,auto:true,firstWait:n.firstWait,via:r.legs.map(x=>stationNames.get(x.id)).join(' → '),night:n.text+(n.firstWait?' · 等首班约 '+n.firstWait+' 分（已计入）':'')}
 }).filter(Boolean)
}
const defaults={from:'',to:'',day:'',earliest:'00:00',min:30,max:240,cap:'',via:'',avoid:'',direct:false,bridge:true,sort:'cost',safe:10,enter:15,cut:5,walk:10}
function plan(legs,o,rescue=false){
 if(!o.from||!o.to||o.from===o.to||!validDate(o.day)||!validTime(o.earliest))throw Error('请填写不同的起点、终点和出发时间。')
 const min=intRange(o.min,0,1440),max=intRange(o.max,0,4320)
 if(max<min)throw Error('最长等待不能短于最少换乘。')
 const cap=o.cap===''?null:amount(o.cap)
 const avoid=o.avoid.toUpperCase().split(/[\s,，]+/).filter(Boolean)
 const start=mins(o.earliest),adj=new Map(),results=[],hubs=new Set(),seen=new Set()
 let checked=0,cutOff=false,unknownBudget=0
 for(let l of legs){
  if(avoid.includes(l.n))continue
  const delta=distDay(l.d,o.day)
  if(delta<0||delta>1440*14)continue
  const x=Object.assign({},l,{start:delta+l.t,end:delta+l.u})
  if(!adj.has(l.a))adj.set(l.a,[])
  adj.get(l.a).push(x)
  if(Object.prototype.hasOwnProperty.call(railwayMetro,l.a))hubs.add(l.a)
 }
 // A relaxed timetable ignores repeated stations and repeated train numbers.
 // Its independent best values are optimistic for every legal continuation.
 const heap=[],bridges=new Map(),memo=new Map()
 let sequence=0,limited=false
 function compare(a,b){
  return a.priority-b.priority||a.duration-b.duration||a.fare-b.fare||
   b.path.length-a.path.length||a.seq-b.seq
 }
 function push(r){
  const tail=continuation(r.last,r.path.length,r.via)
  if(!tail)return
  r.duration=tail.end-r.path[0].start
  r.fare=(r.price??Infinity)+tail.cost
  r.priority=o.sort==='time'?r.duration:o.sort==='early'?tail.end:
   o.sort==='wait'?r.wait+tail.wait:o.sort==='less'?r.path.length+tail.count:
   o.sort==='safe'?-Math.min(r.margin,tail.margin):r.fare
  r.seq=sequence++
  let i=heap.length
  while(i){
   const p=(i-1)>>1
   if(compare(heap[p],r)<=0)break
   heap[i]=heap[p];i=p
  }
  heap[i]=r
 }
 function pop(){
  const first=heap[0],last=heap.pop()
  if(heap.length){
   let i=0
   while(2*i+1<heap.length){
    let child=2*i+1
    if(child+1<heap.length&&compare(heap[child+1],heap[child])<0)child++
    if(compare(last,heap[child])<=0)break
    heap[i]=heap[child];i=child
   }
   heap[i]=last
  }
  return first
 }
 for(const group of adj.values())group.sort((a,b)=>a.start-b.start)
 function continuation(prev,depth,via){
  const here=prev?prev.b:o.from
  if(prev&&here===o.to)return via?{cost:0,end:prev.end,count:0,wait:0,margin:Infinity,edges:[]}:null
  if(depth>=4||o.direct&&prev)return null
  const slot=depth*2+Number(via)
  if(!memo.has(prev))memo.set(prev,new Map())
  const cache=memo.get(prev)
  if(cache.has(slot))return cache.get(slot)
  let options=adj.get(here)||[]
  if(o.bridge&&prev&&!railLocal(prev.n)&&depth<=2&&Object.prototype.hasOwnProperty.call(railwayMetro,here)){
   for(let target of hubs){
    if(target===here||adj.get(target).at(-1).start<=prev.end)continue
    const key=JSON.stringify([here,target,prev.end])
    if(!bridges.has(key))bridges.set(key,autoMetro(here,target,prev.end,o.day,max))
    options=options.concat(bridges.get(key))
   }
  }
  const best={cost:Infinity,end:Infinity,count:Infinity,wait:Infinity,margin:-Infinity,edges:[]}
  for(const l of options){
   if(!prev&&(l.start<start||l.start>=1440))continue
   const gap=l.start-(prev?prev.end:start)
   const need=l.auto?10:rescue?(railLocal(l.n)?5:(prev&&!railLocal(prev.n)?+o.walk:+o.enter)+(+o.cut)):(prev?(prev.auto?+o.enter+(+o.cut):min):0)
   if(gap<need||rescue&&!l.auto&&gap===need||prev&&gap>max)continue
   const hit=via||!!prev&&here===o.via
   const next=continuation(l,depth+1,hit)
   if(!next)continue
   const spare=(!prev&&!rescue)||l.auto?Infinity:gap-need
   const extra=(prev?gap:0)+(l.firstWait||0)
   best.edges.push({l,hit,spare,gap:prev?gap:0,extra})
   best.cost=Math.min(best.cost,(l.p??Infinity)+next.cost)
   best.end=Math.min(best.end,next.end)
   best.wait=Math.min(best.wait,extra+next.wait)
   best.count=Math.min(best.count,1+next.count)
   best.margin=Math.max(best.margin,Math.min(spare,next.margin))
  }
  cache.set(slot,best.edges.length?best:null)
  return cache.get(slot)
 }
 function expand({last,path,price,wait,margin,via}){
  if(last?.b===o.to){
   if(price==null&&cap!=null){unknownBudget++;return}
   const key=JSON.stringify(path.map(x=>[x.n,x.a,x.b,x.start,x.end,x.seat,x.p]))
   if(seen.has(key))return
   seen.add(key)
   results.push({path,price,wait,margin,start:path[0].start,end:last.end,total:last.end-path[0].start})
   return
  }
  for(const {l,hit,spare,gap,extra} of continuation(last,path.length,via)?.edges||[]){
   if(path.some(k=>k.a===l.b||(!railLocal(l.n)&&k.n===l.n)))continue
   const nextPrice=price==null||l.p==null?null:price+l.p
   if(cap!=null&&nextPrice!=null&&nextPrice>cap)continue
   if(heap.length>=30000){heap.sort(compare);heap.length=15000;limited=true}
   push({last:l,via:hit,path:path.concat({...l,gap,spare}),price:nextPrice,
    wait:wait+extra,margin:Math.min(margin,spare)})
  }
 }
 expand({path:[],price:0,wait:0,margin:Infinity,via:!o.via})
 while(heap.length&&results.length<600){
  if(++checked>24000){limited=true;break}
  expand(pop())
 }
 cutOff=limited||heap.length>0
 return {results,cutOff,limited,unknownBudget}
}
function discoverTrips(legs,from,start,until,cap,localBudget=0){
 if(!from||!validDate(start)||!validDate(until)||until<start)throw Error('请选择出发站和有效的往返日期。')
 let pairs=[]
 for(const l of legs)if(l.d===start&&l.a===from&&l.p!=null){
  for(const r of legs)if(r.d===until&&r.a===l.b&&r.b===from&&r.p!=null){
   let stay=distDay(r.d,l.d)+r.t-l.u
   if(stay<=0||l.p+r.p+localBudget>cap)continue
   pairs.push({l,r,stay,cost:l.p+r.p+localBudget})
  }
 }
 pairs.sort((x,y)=>x.cost-y.cost||y.stay-x.stay);return pairs
}
const expenseTypes=['交通','住宿','餐饮','门票','其他']
function calcCost(b){
 const all=b.cost.map((x,i)=>amount(x)*(b.unit[i]?b.people:1))
 const total=all.reduce((x,y)=>x+y,0)
 const shared=all[1]+all[2]+all[3]+all[4]
 return {all,total,shared,per:Math.ceil(total/b.people),left:b.cap===''?null:amount(b.cap)-total}
}



