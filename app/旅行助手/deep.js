'use strict'
// Minutes are relative to midnight of the passenger's first day. Bounds
// relax transfer rules, including the maximum wait, to avoid false negatives.
function* deepSearch(c,job){
 const {index,first,limit,until,B,neighbors,quote,bridge,via,kind,skip,fast}=c
 const {byStop,stations,maxDay,active}=index
 const station=(r,i)=>stations[r[i]][1]
 const days=[]
 for(let k=-maxDay;k*1440<=until;k++){
  const services=active(k)
  if(services)days.push({off:k*1440,services})
 }
 const trips=new Set()
 let ticks=0
 for(const set of byStop.values()){
  for(const t of set)trips.add(t)
  if((++ticks&127)===0)yield
 }
 const early=[new Map()],late=[new Map([...B].map(b=>[b,until]))]
 const relax=(m,a,t,forward)=>{
  const old=m.get(a)
  if(old==null||(forward?t<old:t>old))m.set(a,t)
 }
 function spread(m,forward){
  const copy=new Map(m)
  for(const [a,t] of m)for(const b of neighbors(a))relax(copy,b,t,forward)
  return copy
 }
 // Round k permits up to k rail segments. Scan an entire service in one pass.
 for(const forward of [true,false]){
  const bounds=forward?early:late
  for(let depth=1;depth<limit;depth++){
   job.phase=(forward?'正向最早到达':'反向最晚出发')+' · 第 '+depth+' 轮'
   const prev=bounds.at(-1),next=new Map(prev)
   if(forward&&depth===1){
    for(const l of first)if(l.end<=until)relax(next,l.b,l.end,true)
   }else for(const {row:r,n,service} of trips){
    if((++ticks&255)===0)yield
    if(skip.has(n))continue
    for(const {off,services} of days){
     if(!services.has(service)||r[5]+off>until||r.at(-2)+off<0)continue
     let reach=false
     for(let i=forward?3:r.length-3;i>=3&&i<r.length;i+=forward?3:-3){
      const a=station(r,i),arr=r[i+1]+off,dep=r[i+2]+off
      if(forward){
       if(reach&&arr<=until)relax(next,a,arr,true)
       if(i+3<r.length&&prev.get(a)<=dep)reach=true
      }else{
       // The prefix must reach this boarding station in the remaining rounds.
       if(reach&&dep>=0&&early[limit-depth].get(a)<=dep)relax(next,a,dep,false)
       if(i>3&&prev.get(a)>=arr)reach=true
      }
     }
    }
   }
   bounds.push(spread(next,forward))
  }
 }
 job.early=early;job.late=late
 // Optimistic rail duration, disregarding calendar and transfer time.
 // Extending a suffix at a same-city station is free only in this bound.
 const lower=[new Map([...B].map(a=>[a,0]))]
 const finishes=new Map()
 for(let k=1;k<limit;k++){
  const prev=lower.at(-1),next=new Map(prev)
  for(const t of trips){
   if((++ticks&511)===0)yield
   const r=t.row
   let best=Infinity
   for(let i=r.length-3;i>=3;i-=3){
    const a=station(r,i)
    if(best<Infinity)relax(next,a,best-r[i+2],true)
    if(prev.has(a))best=Math.min(best,r[i+1]+prev.get(a))
    if(k===1&&B.has(a))finishes.set(t.id,Math.max(finishes.get(t.id)||0,i))
   }
  }
  lower.push(spread(next,true))
 }
 const directBoards=new Map()
 const boards=new Map(),prices=new WeakMap(),groups=new Map()
 function* board(a){
  if(boards.has(a))return boards.get(a)
  const rows=[]
  for(const t of byStop.get(a)||[]){
   if((++ticks&127)===0)yield
   if(skip.has(t.n))continue
   const r=t.row
   for(let i=3;i+3<r.length;i+=3)if(station(r,i)===a){
    for(const {off,services} of days){
     const start=r[i+2]+off
     if(start<0||start>until||!services.has(t.service))continue
     rows.push({t,i,off,start,legs:[]})
    }
   }
  }
  rows.sort((x,y)=>x.start-y.start)
  boards.set(a,rows);directBoards.set(a,rows.filter(x=>finishes.get(x.t.id)>x.i))
  return rows
 }
 function amount(l){
  if(!prices.has(l)){
   const p=quote(l)
   prices.set(l,Number.isFinite(p)&&p>0?Math.round(p*10):Infinity)
  }
  return prices.get(l)
 }
 // Same-station changes wait at least min minutes. For a cross-station
 // change, net wait excludes the ride but includes exit and entry. A split
 // adds no such time. Callers without a proven bound use zero.
 const minWait=Math.min(c.min,c.transferFloor??0)
 const fronts=Array.from({length:(limit+1)*4},()=>[])
 const keys=fronts.map((_,i)=>[i>>2,!!(i&2),!!(i&1)].join('/'))
 // Most queries hit the same small set of Pareto witnesses repeatedly.
 // A stale witness remains safe: it was removed only by a dominating route.
 const witness=new Array(fronts.length)
 function covered(id,cost,total,wait,depart,changes){
  let r=witness[id]
  if(r&&r.total<=total&&r.wait<=wait&&r.depart<=depart&&r.changes<=changes&&r.cost<=cost)return true
  const f=fronts[id]
  for(let i=0;i<f.length;i++){
   r=f[i]
   if(r.total<=total&&r.wait<=wait&&r.depart<=depart&&r.changes<=changes&&r.cost<=cost){
    witness[id]=r
    return true
   }
  }
  return false
 }
 function safe(id,cost,total,wait,depart,changes){
  return covered(id,Infinity,total,wait,depart,changes)&&
   (cost===Infinity||covered(id+1,cost,total,wait,depart,changes))
 }
 function record(path,cost,wait,changes,split){
  const depart=path[0].start,total=path[path.length-1].end-depart
  const id=path.length*4+(split?2:0)+(cost<Infinity?1:0)
  job.found++
  if(c.inspect)c.inspect({path:path.slice(),cost,total,depart,wait,changes,split})
  if(covered(id,cost,total,wait,depart,changes))return
  const next=fronts[id].filter(r=>!(cost<=r.cost&&total<=r.total&&wait<=r.wait&&depart<=r.depart&&changes<=r.changes))
  next.push({path:path.slice(),cost,total,depart,wait,changes,split})
  fronts[id]=next;groups.set(keys[id],next)
  job.groups=groups;job.version++
 }
 // Store only schedule-dependent data. A connection, its cost and its
 // feasibility depend on the prefix and must be evaluated for each path.
 function destinations(row,a,remaining){
  const {t,i,off,start}=row,r=t.row
  const out=[]
  for(let z=i+3;z<r.length;z+=3){
   const b=station(r,z),end=r[z+1]+off
   if(end>until)break
   if(end<=start||a===b||B.has(b)!==(remaining===0))continue
   if(remaining&&!(late[remaining].get(b)>=end)){job.cut++;continue}
   out.push({b,end,z,duration:remaining?lower[remaining].get(b)??0:0,
    canFinish:finishes.get(t.id)>z,price:-1})
  }
  return out
 }
 const bridgeCache=new Map()
 function connection(l,a){
  let byEnd=bridgeCache.get(l.b)
  if(!byEnd)bridgeCache.set(l.b,byEnd=new Map())
  let at=byEnd.get(l.end)
  if(!at)byEnd.set(l.end,at=new Map())
  if(!at.has(a))at.set(a,bridge(l,a))
  return at.get(a)
 }
 function* searchLength(length){
  const path=[],base=length*4
  function prune(remaining,cost,wait,changes,split,depart,end,duration,canFinish){
   if(c.audit)return false
   const time=end-depart+duration
   const extra=canFinish||c.live?0:1
   const maySplit=split||c.split&&(remaining>1||canFinish||c.live)
   return (!maySplit||safe(base+2,cost,time+c.min*extra,wait+minWait*extra,depart,changes+extra))&&
     (split||safe(base,cost,time+c.min*remaining,wait+minWait*remaining,depart,changes+remaining))
  }
  function* extend(l,remaining,cost,wait,changes,split,passed){
   const depart=path[0].start,next=remaining-1
   const adj=neighbors(l.b)
   for(let ai=-1;ai<adj.length;ai++){
    const cross=ai>=0,a=cross?adj[ai]:l.b
    const to=Math.min(l.end+c.max,late[remaining].get(a)??-1)
    if(to<l.end)continue
    const o=cross?connection(l,a):null
    if(cross&&!o)continue
    const from=Math.max(l.end,early[path.length].get(a)??0,o?o.end+c.enter:0)
    if(to<from)continue
    const viaOK=passed||via(a)||via(l.b)
    if(!viaOK&&!next)continue
    const prefix=cost+(o?o.cost??Infinity:0)
    if(!boards.has(a))yield* board(a)
    const rows=next?boards.get(a):directBoards.get(a)
    let lo=0,hi=rows.length
    while(lo<hi){
     const mid=(lo+hi)>>1
     if(rows[mid].start<from)lo=mid+1
     else hi=mid
    }
    for(let j=lo;j<rows.length&&rows[j].start<=to;j++){
     if((++ticks&511)===0)yield
     const row=rows[j],{t,i,off,start}=row,gap=start-l.end
     const same=!cross&&(c.live?c.live[l.id].run&&c.live[l.id].run===c.live[t.id].run:l.id===t.id&&l.off===off&&l.stop===i)
     if(same?!c.split:gap<c.min||l.id===t.id||l.n===t.n)continue
     const nChanges=changes+Number(!same),sp=split||same
     if(!next&&(kind===2||kind===3)&&!nChanges)continue
     const w=wait+(same?0:Math.max(0,gap-(o?.ride||0)))
     const opts=row.legs[next]??=destinations(row,a,next)
     stops:for(let ix=0;ix<opts.length;ix++){
      if((++ticks&1023)===0)yield
      const opt=opts[ix],{b,end,z}=opt
      for(let h=0;h<path.length;h++)if(path[h].a===b||path[h].b===b)continue stops
      job.visited++
      let y
      if(kind===4||kind===3||prefix!==Infinity&&opt.price<0){
       y={id:t.id,n:t.n,a,b,start,end,off,stop:z,o,same}
       if((kind===4||kind===3)&&fast(y))continue
       if(prefix!==Infinity&&opt.price<0)opt.price=amount(y)
      }
      // An unknown prefix stays unknown even when every later quote exists.
      const sum=prefix===Infinity?Infinity:prefix+opt.price
      if(next&&prune(next,sum,w,nChanges,sp,depart,end,opt.duration,opt.canFinish)){
       job.pruned++;continue
      }
      y??={id:t.id,n:t.n,a,b,start,end,off,stop:z,o,same}
      path.push(y)
      if(next)yield* extend(y,next,sum,w,nChanges,sp,viaOK)
      else record(path,sum,w,nChanges,sp)
      path.pop()
     }
    }
   }
  }
  const remain=length-1
  for(const l of first){
   if((++ticks&255)===0)yield
   job.visited++
   if(l.end>until||skip.has(l.n)||kind===4&&fast(l)||kind===3&&!fast(l))continue
   if(!remain){
    if(B.has(l.b)&&!c.hasVia&&kind!==2&&kind!==3)record([l],amount(l),0,0,false)
    continue
   }
   if(B.has(l.b)||!(late[remain].get(l.b)>=l.end)){job.cut++;continue}
   const cost=amount(l)
   if(prune(remain,cost,0,0,false,l.start,l.end,lower[remain].get(l.b)??0,finishes.get(l.id)>l.stop)){
    job.pruned++;continue
   }
   path.push(l)
   yield* extend(l,remain,cost,0,0,false,!c.hasVia)
   path.pop()
  }
 }
 // Round-robin avoids starving four-segment routes on dense corridors.
 const pending=new Map()
 for(let length=1;length<=limit;length++){
  if(kind===1&&length>1)break
  pending.set(length,searchLength(length))
 }
 while(pending.size){
  job.phase='逐段核对 · '+[...pending.keys()].join(' / ')+' 段'
  for(const [k,it] of pending){
   if(it.next().done)pending.delete(k)
   yield
  }
 }
 job.phase='搜索完成'
}

