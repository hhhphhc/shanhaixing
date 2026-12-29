'use strict';
(()=>{
const realNow=()=>Math.floor((Date.now()+8*3600000)/60000)
const dayOf=t=>new Date(t*60000).toISOString().slice(0,10)
const base=d=>Date.parse(d)/60000
const hm=t=>clock(t%1440)
const stamp=t=>dayOf(t).slice(5)+' '+hm(t)
const custom=()=>$('whenMode').value==='chosen'
const minuteNow=()=>custom()&&Number.isFinite($('whenCustom').valueAsNumber)?Math.floor($('whenCustom').valueAsNumber/60000):realNow()
function syncTime(){
 const input=$('whenCustom')
 input.hidden=input.disabled=!custom();input.required=custom()
 input.style.display=custom()?'block':'none'
 if(custom()&&!input.value)input.value=dayOf(realNow())+'T'+hm(realNow())
 $('whenNote').textContent=custom()?'按指定时间推演 · 余票为查询时数据':'现在出发 · 北京时间'
 lastMinute=-1;tick()
}
$('whenMode').oninput=syncTime
$('whenCustom').oninput=()=>{lastMinute=-1;tick()}
const isTime=t=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)
const trainId=t=>String(t||'').trim().toUpperCase()
const station=t=>Object.hasOwn(codes,t)?t:t.replace(/站$/,'')
const known=t=>Object.hasOwn(codes,t)
let pending=null,serial=0,run=null,lastMinute=0
function message(t){$('chProgress').textContent=t}
const live=()=>{$('rescue').classList.remove('manual');tick()}
$('rLive').onclick=live
$('urgent').addEventListener('click',live)
for(const id of ['rDemo','rMine'])$(id).addEventListener('click',()=>$('rescue').classList.add('manual'))
function tick(){
 const t=minuteNow()
 if(lastMinute===t)return
 lastMinute=t;$('chNow').textContent=stamp(t)
 if(run)paint(run)
}
setInterval(tick,1000);syncTime()
message('填好三项，就能从现在开始计算。')
web?.addEventListener('message',e=>{
 if(pending&&e.data?.chase===pending.id)pending.done(e.data)
})
function schedule(n,d){
 return new Promise(resolve=>{
  const id=String(++serial)
  const timer=setTimeout(()=>done({error:true}),22000)
  function done(x){clearTimeout(timer);pending=null;resolve(x)}
  pending={id,done}
  web.postMessage('chase|'+id+'|'+n+'|'+d)
 })
}
function parseCalls(result,n){
 const {day,calls,origin,destination}=result
 if(!Array.isArray(calls)||calls.length<2||calls[0][0]!==origin||calls.at(-1)[0]!==destination||!calls.some(r=>trainId(r[4])===n))return []
 const stops=[]
 let prev=-Infinity
 for(const [i,[a,arr,dep,shift,code,seq]] of calls.entries()){
  const off=base(day)+1440*Number(shift)
  if(!Number.isInteger(off)||+seq!==i+1||i&&!isTime(arr)||i<calls.length-1&&!isTime(dep))return []
  const arrive=off+minutes(i?arr:dep)
  let leave=i===calls.length-1?arrive:off+minutes(dep)
  if(leave<arrive)leave+=1440
  if(arrive<prev||leave-arrive>720)return []
  stops.push({a,arrive,leave,n:trainId(code)})
  prev=leave
 }
 return stops
}
function destinationIndex(stops,to){
 const exact=stops.findIndex(s=>s.a===to)
 if(exact>=0)return exact
 if(cityOf(to)!==to||to.endsWith('站'))return -1
 const hits=stops.map((s,i)=>cityOf(s.a)===to?i:-1).filter(i=>i>=0)
 return hits.length===1?hits[0]:-1
}
async function resolveTrain(s){
 const today=dayOf(minuteNow())
 const dates=s.day?[s.day]:[today,date(today,-1),date(today,-2)]
 let reason='未读到这趟车的时刻，请核对车次和原车始发日期。'
 for(const d of dates){
  message('正在核对 '+s.n+' · '+d+' 始发的停站…')
  let r=await schedule(s.n,d);if(r.error&&!s.stop)r=await schedule(s.n,d)
  if(s.stop)return
  if(r.error){reason='原车时刻查询未完成，请稍后重试。';break}
  if(r.empty)continue
  const list=parseCalls(r,s.n)
  if(!list.length){reason='原车时刻不完整，暂不能推算。';continue}
  const index=destinationIndex(list,s.to)
  if(index<=0){reason=s.n+' 未匹配到目的站 '+s.to+'，请核对具体站名。';continue}
  if(list[index].arrive<=minuteNow()){reason='原车按计划已到目的站。';break}
  if(!s.day&&list[0].leave>minuteNow()){
   if(!s.future)s.future={list,index,d}
   continue
  }
  return {list,index,d}
 }
 if(!s.day&&s.future){s.problem='今天这趟车还未始发，请核对是否要追前一天的车。';return s.future}
 s.problem=reason
}
function seatFor(l){
 let available=[]
 for(let i=0;i<seatNames.length;i++){
  const t=l.seats[i]
  if(!/^(有|[1-9]\d*)$/.test(t))continue
  const p=l.prices?.[i]
  available.push({seat:seatNames[i],price:Number.isSafeInteger(p)&&p>0?p/10:null,left:t==='有'?'有票':'余 '+t+' 张'})
 }
 return available.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity))[0]
}
function evaluate(s,r,t){
 const first=r.same?Infinity:r.start-t-s.entry-s.cut-(r.pre?.ride||0)
 const price=[r.pre,r.post].filter(Boolean).reduce((p,o)=>p==null||o.cost==null?null:p+o.cost/10,r.price)
 const second=r.stop?r.stop.leave-(r.same?t:r.end)-(r.same?s.entry:r.post?r.post.end-r.end+s.entry:s.walk)-s.cut:Infinity
 return {...r,price,first,second,margin:Math.min(first,second),arrive:r.stop?s.end:r.end}
}
function ingest(s,p,task){
 const error=railFailure(p,task.from||s.from,task.to,task.day)
 if(error||p.rows.some(r=>r.legs.length!==1||!isTime(r.legs[0].s)||!isTime(r.legs[0].e)||!/^\d{1,3}:[0-5]\d$/.test(r.legs[0].len))){
  s.failed++;s.lastError=(task.from||s.from)+' → '+task.to+' '+task.day+' '+(error||'无法解析时刻');return
 }
 if(p.skippedTimes?.length)s.skippedTimes=(s.skippedTimes||0)+p.skippedTimes.length
 if(!p.rows.length)s.empty=(s.empty||0)+1
 else if(!p.rows.some(r=>seatFor(r.legs[0])))s.noSeats=(s.noSeats||0)+1
 const offset=base(task.day)
 const physical=new Set(s.alias)
 for(const row of p.rows){
  const l=row.legs?.[0]
  if(!l||cityOf(l.a)!==cityOf(s.from)||physical.has(trainId(l.n))||!isTime(l.s)||!isTime(l.e)||!/^\d{1,3}:[0-5]\d$/.test(l.len)||!l.seats)continue
  const seat=seatFor(l)
  if(!seat)continue
  const start=offset+minutes(l.s),end=start+minutes(l.len)
  if(end<=start||end%1440!==minutes(l.e))continue
  const stop=task.direct?null:s.targets.find(x=>x.a===(task.target||task.to))
  if(task.direct?l.b!==s.to:!stop||cityOf(l.b)!==cityOf(task.to))continue
  const key=[l.n,l.a,l.b,start,end,stop?.a].join('|')
  if(s.seen.has(key))continue
  s.seen.add(key)
  const item={...seat,n:l.n,a:l.a,b:l.b,start,end,stop,read:realNow()}
  const now=minuteNow()
  if(start<=now||stop&&end>=stop.leave)continue
  const ride=(a,b,t,exit)=>interchange.ride(a,b,t,{exit,delay:0},dayOf(t))
  if(!s.allCity&&l.a!==s.from)item.pre=s.custom?.a===l.a?s.custom:ride(s.from,l.a,now,0)
  if(stop&&stop.a!==l.b)item.post=ride(l.b,stop.a,end,10)
  if(stop&&stop.a!==l.b&&s.dest?.a===l.b&&cityOf(l.b)===cityOf(stop.a)&&s.dest.to===stop.a)item.post={...s.dest,end:end+10+s.dest.ride}
  const e=evaluate(s,item,now)
  if(e.margin<=0||(!s.allCity&&l.a!==s.from&&!item.pre)||stop&&stop.a!==l.b&&!item.post){
   s.late++
   if((!s.allCity&&l.a!==s.from||stop&&stop.a!==l.b)&&start-now>s.entry+s.cut&&(!stop||stop.leave-end>s.entry+s.cut)){
    const reason=!item.pre&&!s.allCity&&l.a!==s.from?'首段接驳待核':stop&&stop.a!==l.b&&!item.post?'后段接驳待核':'预留不足'
    ;(s.pendingRoutes??=[]).push({item,reason})
   }
   continue
  }
  s.items.push(item)
 }
}
function paint(s){
 if(s!==run)return
 const now=minuteNow(),order=$('chSort').selectedIndex
 const rows=s.items.map(x=>evaluate(s,x,now)).filter(x=>x.margin>0)
 const cost=x=>x.price??Infinity
 rows.sort((x,y)=>Number(!x.stop)-Number(!y.stop)||(order===1?cost(x)-cost(y):order===2?x.arrive-y.arrive:y.margin-x.margin)||y.margin-x.margin||cost(x)-cost(y))
 const n=rows.filter(r=>r.stop).length
 let text='<div class="bar"><b>可追 '+n+' 条 · 改乘 '+(rows.length-n)+' 条</b><small>'+(custom()?'指定出发 '+stamp(now):'按当前时间重算')+'</small></div>'
 if(s.allCity)text+='<div class="noticeBox">'+esc(cityOf(s.from))+'全市出发 · 按实际上车站列出，未计前往车站的时间和费用。最晚到站按进站 '+s.entry+' 分、停检 '+s.cut+' 分倒推，建议再留余量。'+(s.queue?.length?'仍有站对待查。':'')+'</div>'
 if(s.problem)text+='<div class="noticeBox">'+esc(s.problem)+'</div>'
 const unsure=(s.pendingRoutes||[]).filter(({item})=>item.start>now+s.entry+s.cut)
 if(unsure.length)text+='<details class="card"><summary>异站候选 · 待核或时间不足 '+unsure.length+' 条（未计入可追）</summary>'+unsure.slice(0,30).map(({item:r,reason})=>'<div class="hop">'+(mapReady?'<button data-review="'+s.pendingRoutes.findIndex(x=>x.item===r)+'">用高德核对接驳</button> ':'')+esc(reason+' · '+(s.allCity||s.from===r.a?r.a:s.from+' → '+r.a)+'，'+r.n)+' '+stamp(r.start)+' → '+esc(r.b)+' '+stamp(r.end)+(s.allCity||s.from===r.a?'':'<br>出发前最多可用 '+(r.start-now-s.entry-s.cut)+' 分到达 '+esc(r.a)+'站（含步行）。')+(r.pre?interchange.guide({...r.pre,end:now+r.pre.ride},r.start,s.cut,s.entry,stamp):s.allCity||s.from===r.a?'':'可在时间预留中填入已确认的接驳。')+(r.post?interchange.guide(r.post,r.stop.leave,s.cut,s.entry,stamp):r.stop?' → '+esc(r.stop.a)+' '+stamp(r.stop.leave)+'，出站及接驳最多 '+(r.stop.leave-r.end-s.entry-s.cut)+' 分':'')+'</div>').join('')+'</details>'
 if(!rows.length&&!unsure.length)text+='<div class="card">'+(s.done?(s.failed&&s.failed===s.checked?'本轮未取得余票数据，暂时无法判断能否追上。':'当前已查范围内没有满足预留时间且显示有票的方案。'):'正在核对可乘车次与余票…')+'</div>'
 text+=rows.slice(0,s.limit).map(r=>{
  const tight=r.margin<s.safe
  const cutoff=(r.same?r.stop.leave:r.start)-s.entry-s.cut
  const originName=r.same?r.stop.a:r.a
  const arrivalTip=s.allCity?'<div class="sxGuide"><b>'+esc(originName)+'站出发 · 最晚 '+stamp(cutoff)+' 到站</b> · 前往车站最多 '+(cutoff-now)+' 分</div>':''
  const title=r.stop?(r.same?'在'+r.stop.a+'站等 '+r.stop.n:'乘 '+r.n+' 到'+r.b+(r.post?' → '+r.stop.a:'')+'，接 '+r.stop.n):'改乘 '+r.n+' 到'+r.b
  const ticket=r.same?'':bookingButton([{n:r.n,a:r.a,b:r.b,d:dayOf(r.start),start:r.start%1440,seat:r.seat}],dayOf(r.start))
  const head='<div class="bar"><h3>'+esc(title)+'</h3><span class="tag '+(tight?'warm':'')+'">'+(tight?'时间紧 · ':'')+'最少余 '+r.margin+' 分</span></div>'
  const first=r.same?'':'<div class="route"><div><strong>'+hm(r.start)+'</strong>'+esc(r.a)+'</div><span>→ '+esc(r.n)+' →</span><div><strong>'+hm(r.end)+'</strong>'+esc(r.b)+'</div><div><b>'+(r.price==null?'价格待核':'新增合计 ¥'+money(r.price))+'</b><small class="dim">'+esc(r.seat+' · '+r.left)+'</small></div></div><p class="dim">'+stamp(r.start)+' 出发 → '+stamp(r.end)+' 抵达 · 进站及停检后余 '+r.first+' 分</p>'
  const next=r.post?'<b>出站步行预留 10 分 · '+esc(r.b)+' → '+esc(r.stop.a)+'</b>'+interchange.guide(r.post,r.stop.leave,s.cut,s.entry,stamp)+'接 '+esc(r.stop.n)+' '+stamp(r.stop.leave)+' → '+stamp(s.end)+' '+esc(s.to):r.stop?'<div class="math">'+esc(r.stop.a)+' · '+stamp(r.stop.leave)+' 乘 '+esc(r.stop.n)+' → '+stamp(s.end)+' '+esc(s.to)+'<br>距原车发车 '+(r.stop.leave-(r.same?now:r.end))+' 分 − '+(r.same?'进站 '+s.entry:'换乘 '+s.walk)+' 分 − 停检 '+s.cut+' 分 = <b>余 '+r.second+' 分</b></div>':''
  const verify=mapReady&&(r.pre||r.post)?'<button type="button" data-active-ride="'+s.items.findIndex(x=>x.n===r.n&&x.a===r.a&&x.b===r.b&&x.start===r.start&&x.stop===r.stop)+'">用高德核对接驳</button>':''
  return '<article class="card">'+head+arrivalTip+verify+(r.pre?esc(s.from+' → '+r.a)+interchange.guide({...r.pre,end:now+r.pre.ride},r.start,s.cut,s.entry,stamp):'')+first+next+(r.same?'':'<div class="bar" style="margin:8px 0 0"><small>'+hm(r.read)+' 查票 · '+(r.stop?'仅购买追车前段':'另购车票，退改另核')+'</small>'+ticket+'</div>')+'</article>'
 }).join('')
 if(rows.length>s.limit)text+='<button id="chMore">再看 12 条</button>'
 const expanded=$('chResults').querySelector('details[open]')
 $('chResults').innerHTML=text
 if(expanded&&unsure.length)$('chResults').querySelector('details').open=true
 if($('chMore'))$('chMore').onclick=()=>{s.limit+=12;paint(s)}
}
async function prepare(s){
 const orig=await resolveTrain(s)
 if(s.stop)return
 const now=minuteNow(),day=dayOf(now)
 if(orig){
  const {list,index,d}=orig
  s.to=list[index].a;s.end=list[index].arrive
  s.alias=list.map(x=>x.n)
  const origin=list.findIndex(x=>s.allCity?s.starts.includes(x.a):x.a===s.from)
  if(origin>=index){s.problem='所在站在原车目的站之后，请核对行驶方向。';return}
  s.targets=list.slice(Math.max(0,origin),index).filter(x=>x.leave>now+s.cut+Math.min(s.entry,s.walk)&&known(x.a))
  for(const st of s.targets)if((s.allCity?s.starts.includes(st.a):st.a===s.from)&&st.leave>now+s.entry+s.cut)s.items.push({same:true,stop:st,price:0})
  $('chTrack').innerHTML='<details class="card"><summary>'+esc(s.n+' · '+d+' 始发 · 查看沿途站点（'+s.targets.length+'）')+'</summary><p class="dim">原车计划发车时间（北京时间）</p>'+s.targets.map(x=>'<div>'+esc(x.a)+'　'+stamp(x.leave)+'</div>').join('')+'<b>'+esc(s.to)+'　'+stamp(s.end)+' 到</b></details>'
 }
 if(!known(s.to)){s.problem='无法确定目的站，请从列表中选具体站名。';return}
 const tasks=[]
 const current=await window.homeRail.chaseDay(day)
 if(s.stop)return
 const hint=new Map(),volume=new Map()
 if(current){
  for(const [n,a,b] of current.rows){
   volume.set(b,(volume.get(b)||0)+1)
   if((s.allCity?s.starts.includes(a):a===s.from)&&!s.alias.includes(n))hint.set(b,2)
  }
  for(const calls of Object.values(current.stops)){
   const i=calls.findIndex(x=>(s.allCity?s.starts.includes(x[0]):x[0]===s.from)&&x[2]!=null&&base(day)+x[2]>now+s.entry+s.cut&&!s.alias.includes(x[3]))
   if(i<0)continue
   for(const [b,arr] of calls.slice(i+1)){
    if(s.targets.some(x=>x.a===b&&base(day)+arr+s.walk+s.cut<x.leave))hint.set(b,3)
   }
  }
 }
 for(const st of s.targets){
  if((s.allCity?s.starts.includes(st.a):st.a===s.from)||st.leave<=now+s.entry+s.walk+2*s.cut+1)continue
  const last=st.leave-s.walk-s.cut-1
  for(let k=0;k<=Math.min(2,Math.floor((last-base(day))/1440));k++){
   const d=date(day,k)
   if(base(d)+1439<=now+s.entry+s.cut)continue
   tasks.push({to:st.a,day:d,leave:st.leave,rank:k===0?(hint.get(st.a)||(volume.get(st.a)>=8?1:0)):-1})
  }
 }
 tasks.sort((a,b)=>b.rank-a.rank||a.leave-b.leave||a.day.localeCompare(b.day))
 if(!tasks.length&&!s.items.length&&!s.problem)s.problem='原车沿途已没有满足时间预留的候选站。'
 if(s.stop)return
 const direct={to:s.to,day:dayOf(now+s.entry+s.cut+1),direct:true}
 tasks.splice(Math.min(2,tasks.length),0,direct)
 const alternatives=a=>interchange.names(a).filter(n=>n!==a&&known(n)&&(interchange.route(a,n)||n===s.custom?.a||n===s.dest?.a||a==='济南'&&n==='济南西'))
 if(s.allCity){
  // A station group query may already return trains from multiple origin stations.
  // Prioritize known through services, then check remaining station pairs automatically.
  const pairs=new Set()
  for(const calls of Object.values(current?.stops||{})){
   const seen=[]
   for(const [n] of calls){
    for(const a of seen)pairs.add(a+'|'+n)
    if(s.starts.includes(n))seen.push(n)
   }
  }
  const choices=[]
  for(const task of tasks){
   for(const to of task.direct?[task.to]:[task.to,...alternatives(task.to)]){
    for(const [i,from] of s.starts.entries()){
     if(cityOf(from)===cityOf(to))continue
     const priority=pairs.has(from+'|'+to)?0:i===0?1:i<4?2:3
     choices.push({...task,from,to,target:task.to,priority,i})
    }
   }
  }
  choices.sort((a,b)=>a.priority-b.priority||a.day.localeCompare(b.day)||Number(a.direct||false)-Number(b.direct||false)||a.leave-b.leave||a.i-b.i)
  const first=[],rest=[],used=new Set()
  // Prefer a high-speed interchange when the local timetable lacks through-stop data.
  const quick=choices.find(t=>t.target!==t.to&&t.i===1&&t.day===day)
  if(quick){first.push(quick);used.add(quick.from)}
  for(const t of choices){
   if(t===quick)continue; if(t.priority<3&&!used.has(t.from)){first.push(t);used.add(t.from)}
   else rest.push(t)
  }
  s.queue=first.concat(rest)
  return
 }
 const expanded=[]
 for(const task of tasks){
  if(task.direct)continue
  for(const from of [s.from,...alternatives(s.from)])for(const to of [task.to,...alternatives(task.to)]){
   if(from===s.from&&to===task.to||cityOf(from)===cityOf(to))continue
   expanded.push({...task,from,to,target:task.to})
  }
 }
 expanded.sort((a,b)=>Number(b.target!==b.to)-Number(a.target!==a.to)||Number(b.from!==s.from)-Number(a.from!==s.from)||a.leave-b.leave)
 tasks.splice(1,0,...expanded.slice(0,2))
 s.queue=tasks.concat(expanded.slice(2))
}
function outcome(s){
 return (s.skippedTimes?'跳过异常时刻 '+s.skippedTimes+' 组次 · ':'')+'无直达 '+(s.empty||0)+' 组 · 暂无可购席位 '+(s.noSeats||0)+' 组 · 查询失败 '+s.failed+' 组'+(s.lastError?'（最近一次失败 '+s.lastError+'）':'')
}
async function check(s){
 if(busyNet||reply||exploring||!web||!window.canChase){
  message(!web||!window.canChase?'请从桌面新版山海行打开联网追车。':'正在查询其他路线，完成后请重试。');return
 }
 s.stop=false;s.done=false
 lockNet(true)
 $('chSubmit').disabled=true;$('chStop').hidden=false;$('chNext').hidden=true
 try{
  if(!s.queue)await prepare(s)
  if(s.stop)return
  paint(s)
  let misses=0
  while(!s.stop&&s.queue?.length){
   const task=s.queue[0]
   if(!task.direct&&task.leave<=minuteNow()+s.entry+s.walk+2*s.cut){
    s.queue.shift();s.skipped=(s.skipped||0)+1;continue
   }
   message('自动续查中 · '+(task.from||s.from)+' → '+task.to+' · '+task.day+' · 已查 '+s.checked+' 组 · 剩余 '+s.queue.length+' 组（含当前） · '+outcome(s))
   const before=s.failed
   let p
   try{p=await legRequest(task.from||s.from,task.to,task.day,true)}
   catch(e){console.warn('追车请求失败',e)}
   if(run!==s)return
   ingest(s,p,task)
   s.checked++
   if(['verify','http:403','http:429'].includes(p?.error)){s.stop=true;break}
   s.queue.shift()
   misses=s.failed>before?misses+1:0
   paint(s)
   if(s.stop||!s.queue.length)break
   const delay=misses>=3?Math.min(60000,10000*(misses-2)):1000
   if(misses>=3)message('连续 '+misses+' 组失败，'+delay/1000+' 秒后自动续查 · 已查 '+s.checked+' 组 · 剩余 '+s.queue.length+' 组 · '+s.lastError)
   await new Promise(resolve=>{
    const timer=setTimeout(resolve,delay)
    s.wake=()=>{clearTimeout(timer);resolve()}
   })
   s.wake=null
  }
 }catch(e){s.problem='查询中断，已取得的结果仍可核对。';console.error(e)}
 finally{
  s.done=true;lockNet(false);$('chSubmit').disabled=false;$('chStop').hidden=true
  if(s===run){
   message((s.stop?'已停止':!s.queue||s.queue.length?'查询中断':s.failed?'候选已查完，部分查询失败':'候选已全部查完')+' · 查询 '+s.checked+' 组 · '+outcome(s)+(s.skipped?' · 时间不足跳过 '+s.skipped+' 组':'')+(s.queue?.length?' · 尚有 '+s.queue.length+' 组未查':'')+'。余票会变化，出发前请再核对。')
   $('chNext').hidden=!s.queue?.length&&!(s.stop&&!s.queue)
   paint(s)
  }
 }
}
$('chSubmit').insertAdjacentHTML('afterend','<button id="chNext" type="button" class="wide" hidden>继续自动查询</button>')
$('chResults').addEventListener('click',async e=>{
 const btn=e.target.closest('[data-review],[data-active-ride]'),s=run
 if(!btn||!s||!mapReady||s.reviewing)return
 const liveIndex=btn.dataset.activeRide
 const record=liveIndex==null?s.pendingRoutes?.[+btn.dataset.review]:null
 const original=record?.item||s.items[liveIndex]
 const r=original?{...original}:null
 if(!r)return
 s.reviewing=true
 message('正在向高德核对异站接驳…')
 try{
  async function fetchRide(a,b,t,limit){
   const rows=await transit(cityOf(a),a,b,dayOf(t),hm(t))
   const row=rows.filter(x=>t+x.mins<limit).sort((a,b)=>(a.cost??Infinity)-(b.cost??Infinity)||a.mins-b.mins)[0]
   if(!row)throw Error(a+' → '+b+' 暂无满足时间预留的高德路线')
   return {...row,via:'高德查询 · '+row.via,ride:row.mins,end:t+row.mins}
  }
  if(!s.allCity&&r.a!==s.from)r.pre=await fetchRide(s.from,r.a,minuteNow(),r.start-s.entry-s.cut)
  if(r.stop&&r.b!==r.stop.a)r.post=await fetchRide(r.b,r.stop.a,r.end+10,r.stop.leave-s.entry-s.cut)
  if(run!==s)return
  if(evaluate(s,r,minuteNow()).margin>0){
   if(record){s.items.push(r);s.pendingRoutes=s.pendingRoutes.filter(x=>x!==record)}else s.items[liveIndex]=r
   message('已按高德估算更新，请核对实时路况与余票。')
  }else message('接驳后时间不足')
 }catch(err){if(run===s)message(err.message)}
 finally{s.reviewing=false;paint(s)}
})
$('chNext').onclick=()=>{if(run)check(run)}
$('chStop').onclick=()=>{if(run){run.stop=true;run.wake?.()}message('本次读取结束后停止，不再继续查询。')}
$('chSort').onchange=()=>{if(run){run.limit=12;paint(run)}}
function cityStarts(){
 const raw=v('chFrom').replace(/（全市）$/,'')
 const name=interchange.resolve(raw)
 return known(name)?interchange.names(name).filter(known):[]
}
function cityChangedForChase(){
 const all=$('chCity').checked,stations=cityStarts()
 $('chCityInfo').textContent=all?(stations.length?'可从 '+stations.slice(0,4).join('、')+(stations.length>4?' 等 '+stations.length+' 站':'')+' 出发。到站路程和费用自理。':'输入城市或车站查看同城范围。'):''
 for(const id of ['sxFrom','sxMinutes','sxCost']){
  $(id).disabled=all
  $(id).parentElement.style.display=all?'none':''
 }
}
$('chCity').oninput=()=>{
 if(!$('chCity').checked)set('chFrom',v('chFrom').replace(/（全市）$/,''))
 cityChangedForChase()
}
$('chFrom').oninput=()=>{
 if(v('chFrom').endsWith('（全市）'))$('chCity').checked=true
 cityChangedForChase()
}
cityChangedForChase()
$('chForm').oninput=()=>{
 if(run){run.stop=true;run.wake?.()}
 run=null;$('chNext').hidden=true;$('chTrack').innerHTML=$('chResults').innerHTML='';message('条件已更新，请重新查询。')
}
$('chForm').onsubmit=e=>{
 e.preventDefault()
 const typed=v('chFrom')
 const allCity=$('chCity').checked||typed.endsWith('（全市）')
 const starts=cityStarts()
 if(allCity&&!starts.length){message('请先选择有车站的城市');return}
 if(!allCity&&!known(typed)&&window.RailInfo.stations.some(x=>x[2]===typed.replace(/市$/,''))){
  message('可勾选全市出发，或选择具体车站。');return
 }
 const from=allCity?starts[0]:station(interchange.resolve(typed)),to=station(v('chTo').endsWith('（全市）')?v('chTo').slice(0,-4):interchange.resolve(v('chTo'))),n=trainId(v('chTrain'))
 if(!known(from)||!to||from===to||!(/^[A-Z]?\d{1,6}$/.test(n))){message('请核对所在火车站、目的地和原车车次，例如 V6061。');return}
 if(busyNet||reply||exploring){message('正在查询其他路线，请稍后重试。');return}
 const [entry,walk,cut,safe]=['chEntry','chWalk','chCut','chSafe'].map(id=>+v(id))
 stopAfter=false
 $('chResults').innerHTML=$('chTrack').innerHTML=''
 run={from,allCity,starts,to,n,day:v('chDay'),entry,walk,cut,safe,alias:[n],targets:[],items:[],checked:0,late:0,failed:0,seen:new Set(),limit:12}
 const a=station(v('sxFrom'))
 if(a&&!allCity){
 if(!known(a)||cityOf(a)!==cityOf(from)||a===from||!(+v('sxMinutes')>0)){message('请填写同城另一车站和接驳分钟数');run=null;return}
 run.custom={a,ride:+v('sxMinutes'),cost:v('sxCost')===''?null:Math.round(+v('sxCost')*10),via:'按手动确认的接驳时间估算'}
 }
 const dest=station(v('sxArr')),target=station(v('sxTarget'))
 if(dest||target){
 if(!known(dest)||!known(target)||cityOf(dest)!==cityOf(target)||dest===target||!(+v('sxRide')>0)){message('请核对追赶城市两站和接驳时间');run=null;return}
 run.dest={a:dest,to:target,ride:+v('sxRide'),cost:v('sxFare')===''?null:Math.round(+v('sxFare')*10),via:'按手动确认的接驳时间估算'}
 }
 check(run)
}
})()

