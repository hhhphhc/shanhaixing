function metroIndex(data){
 const paths=new Map(),boarding=new Map(),labels=new Map(data.lines.map(([id,name])=>[id,name]))
 for(const [line,key,id] of data.metro){
  if(!paths.has(key))paths.set(key,{line,seq:[]})
  paths.get(key).seq.push(id)
 }
 for(const p of paths.values()){
  const s=p.seq;p.loop=s[0]===s.at(-1)
  if(p.loop)s.pop()
  s.forEach((id,i)=>{
   if(!boarding.has(id))boarding.set(id,[])
   boarding.get(id).push({p,i})
  })
 }
 return {paths,boarding,labels}
}
function metroSolve(idx,from,to,few){
 const score=x=>few?x.legs.length*10000+x.count:x.count*10000+x.legs.length
 const todo=[{id:from,legs:[],count:0}],best=new Map([[from,0]])
 while(todo.length){
  todo.sort((a,b)=>score(b)-score(a))
  const x=todo.pop()
  if(score(x)!==best.get(x.id))continue
  if(x.id===to)return x
  for(const {p,i} of idx.boarding.get(x.id)||[]){
   const s=p.seq,via=[]
   for(let j=1;j<(p.loop?s.length:s.length-i);j++){
    const id=s[(i+j)%s.length];via.push(id)
    const cost=few?(x.legs.length+1)*10000+x.count+j:(x.count+j)*10000+x.legs.length+1
    if(cost>=(best.has(id)?best.get(id):Infinity))continue
    best.set(id,cost)
    todo.push({id,count:x.count+j,legs:x.legs.concat({from:x.id,id,line:p.line,via:[...via],toward:p.loop?s[(i+1)%s.length]:s.at(-1)})})
   }
  }
 }
 return null
}
const hubExamples={'上海':['上海火车站','上海松江站'],'北京':['北京南站','北京西站'],'杭州':['火车东站','火车西站']}
function ticketGraph(db){
 const graph=new Map(),tariff=new Map(),timetable=new Map()
 for(const [key,base,bounds,inc] of db.tariffs)tariff.set(key,[+base,bounds.split(',').map(Number),+inc])
 const extra=new Set(['bj:首都机场线','bj:大兴机场线','bj:西郊线'])
 const ordinary=new Set()
 for(const p of mp.paths.values())if(!extra.has(p.line))for(let i=1;i<p.seq.length+Number(p.loop);i++)ordinary.add([p.seq[i-1],p.seq[i%p.seq.length]].sort().join('|'))
 for(const [a,b,m] of db.meters){
  if(!ordinary.has([a,b].sort().join('|')))continue
  for(const [i,j] of [[a,b],[b,a]]){
   if(!graph.has(i))graph.set(i,[])
   graph.get(i).push([j,+m])
  }
 }
 for(const [line,stop,...row] of db.times){
  const key=line+'|'+stop
  if(!timetable.has(key))timetable.set(key,[])
  timetable.get(key).push(row)
 }
 return {graph,tariff,timetable,extra}
}
let tickets
function baseFare(city,m){
 const [base,bounds,step]=tickets.tariff.get(city)
 const idx=bounds.findIndex(t=>m<=1000*t)
 return base+(idx<0?bounds.length-1+Math.ceil((m/1000-bounds.at(-1))/step):idx)
}
function ticketDistance(a,b){
 const q=[[0,a]],seen=new Set()
 while(q.length){
  q.sort((x,y)=>y[0]-x[0])
  const [m,k]=q.pop()
  if(k===b)return m
  if(seen.has(k))continue
  seen.add(k)
  for(const [n,w] of tickets.graph.get(k)||[])if(!seen.has(n))q.push([m+w,n])
 }
 return Infinity
}
function fareInfo(r){
 let start=null,total=0,items=[]
 function finish(end){
  if(!start)return
  const m=ticketDistance(start,end)
  total+=baseFare(start.slice(0,2),m);items.push('普通线约 '+(m/1000).toFixed(1)+' 公里');start=null
 }
 for(const l of r.legs){
  if(!tickets.extra.has(l.line)){if(!start)start=l.from;continue}
  finish(l.from)
  let fee=25
  if(l.line==='bj:大兴机场线'){
   const stops=[l.from,l.id]
   fee=stops.includes('bj:大兴机场')?(stops.includes('bj:草桥')?35:25):10
  }
  if(l.line==='bj:西郊线'){
   let dist=0,prev=l.from
   for(const id of l.via){
    const pair=dbData.meters.find(([a,b])=>a===prev&&b===id||b===prev&&a===id)
    if(!pair)return {fare:null,items:['待核价']}
    dist+=+pair[2];prev=id
   }
   fee=dist<=6000?3:4
  }
  total+=fee;items.push(mp.labels.get(l.line)+' ¥'+fee)
 }
 finish(r.id)
 return {fare:Number.isFinite(total)?total:null,items}
}
function ttClock(t){
 if(t===null)return '待核'
 return (+t>=1440?'次日 ':'')+String(Math.floor(+t/60)%24).padStart(2,'0')+':'+String(+t%60).padStart(2,'0')
}
const railwayMetro={
 上海:'sh:上海火车站',上海虹桥:'sh:虹桥火车站',上海南:'sh:上海南站',上海西:'sh:上海西站',上海松江:'sh:上海松江站',
 杭州:'hz:城站',杭州东:'hz:火车东站',杭州南:'hz:火车南站',杭州西:'hz:火车西站',临平南:'hz:临平南高铁站',
 北京:'bj:北京站',北京南:'bj:北京南站',北京西:'bj:北京西站',北京北:'bj:西直门',北京丰台:'bj:丰台站',北京朝阳:'bj:朝阳站',清河:'bj:清河站'
}
function nightRows(l,wd){
 const code=l.from.slice(0,3)
 const valid=[]
 for(const {p,i} of mp.boarding.get(l.from)||[]){
  if(p.line!==l.line||!l.via.every((n,j)=>p.seq[p.loop?(i+j+1)%p.seq.length:i+j+1]===n))continue
  const ring=l.line==='sh:4'?(p.seq[(p.seq.indexOf('sh:宜山路')+1)%p.seq.length]==='sh:虹桥路'?'内':'外'):null
  for(const [dir,days,first,last,ts] of tickets.timetable.get(l.line+'|'+l.from)||[]){
   if(last===null||days==='工作日直达')continue
   if(days==='周五周六延时'&&wd!==5&&wd!==6||days==='周末'&&wd!==0&&wd!==6)continue
   if(code==='bj:'&&!['常规','全日',wd===5?'星期五':'平常日',wd===0||wd===6?'双休日':'工作日',wd===0?'周日':wd===6?'周六':'工作日'].includes(days))continue
   if(p.loop){
    if(!ring||!dir.includes('（'+ring+'）'))continue
    if(dir.includes('终点')&&!l.via.slice(-1).includes('sh:宜山路')&&l.via.includes('sh:宜山路'))continue
    if(dir.includes('终点')&&l.from==='sh:宜山路')continue
   }else{
    if(!dir.includes('往'))continue
    const dest=code+dir.split('往').at(-1).replace(/方向$/,'').replace('蟠祥路·','蟠祥路・')
    if(p.seq.indexOf(dest)<i+l.via.length)continue
    if(dir.includes('始发')&&p.seq[0]!==code+dir.split('始发')[0])continue
    if(dir.startsWith('花桥往')&&p.seq[0]!=='sh:花桥'||dir.startsWith('嘉定北往')&&p.seq[0]!=='sh:嘉定北')continue
   }
   valid.push({dir,days,first:first===null?null:+first,last:+last,ts})
  }
 }
 const rows=valid.filter(x=>x.days!=='常规'||!valid.some(y=>y.dir===x.dir&&y.days==='周末'))
 return rows.sort((a,b)=>b.last-a.last)
}
function nightCheck(r,d,t,exit,change,wait){
 const shift=t<180?-1:0,wd=new Date(date(d,shift)).getUTCDay()
 let firstWait=0,ready=t+exit-1440*shift,margin=Infinity,unknown=false,estimate=false,trace=[],miss=false
 for(const [i,l] of r.legs.entries()){
  const rows=nightRows(l,wd),row=rows[0]
  if(!row){unknown=true;trace.push(stationNames.get(l.from)+' · 方向或时刻待核');break}
  const first=Math.min(...rows.filter(x=>x.first!==null).map(x=>x.first))
  if(ready<first&&Number.isFinite(first)){firstWait+=first-ready;trace.push('尚未首发 · '+ttClock(first));ready=first}
  let diff=row.last-ready
  trace.push(stationNames.get(l.from)+' '+mp.labels.get(l.line)+' '+row.dir+' · '+ttClock(ready)+' 到站台 / 末 '+ttClock(row.last)+'（'+row.days+'）')
  margin=Math.min(margin,diff)
  if(diff<=0){miss=true;break}
  if(i===r.legs.length-1)break
  let prev=l.from,meters=0
  for(const stop of l.via){meters+=nightMeters.get([prev,stop].sort().join('|'))||NaN;prev=stop}
  if(!meters){unknown=true;break}
  let depart=Math.min(row.last,ready+wait)
  if(l.line.startsWith('bj:')&&row.ts)depart=row.ts.split(',').map(Number).find(x=>x>ready)||row.last
  const ride=Math.ceil(meters/(l.line==='hz:19'?1000:550))
  ready=depart+ride+change
  trace.push('预计候车 '+(depart-(row.last-diff))+' 分 · 乘车约 '+ride+' 分 · 换乘 '+change+' 分')
  estimate=true
 }
 const label=unknown?'待核实':miss?(estimate?'后段可能赶不上':'已到或超过末班时刻'):margin<10?'时间紧':estimate?'预计可赶上':'在末班前'
 const text=label+(unknown?'':miss?' · 无余量'+(margin<0?'，晚 '+(-margin)+' 分':''):' · 最少余 '+margin+' 分')
 return {text,trace,miss,unknown,margin,estimate,firstWait}
}

const mp=metroIndex(dbData)
const stationNames=new Map(dbData.stops.map(([id,city,name])=>[id,name]))
const nightMeters=new Map(dbData.meters.map(([a,b,m])=>[[a,b].sort().join('|'),+m]))
tickets=ticketGraph(dbData)
