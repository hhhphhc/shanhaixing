const assert=require('node:assert/strict'),fs=require('fs')
const run=eval(fs.readFileSync('app/旅行助手/deep.js','utf8')+'\ndeepSearch')
let seed=1
function rnd(n){seed=seed*16807%2147483647;return seed%n}
let count=0,full=0,sp=0,cross=0,pruned=0,cut=0
const key=r=>[r.path.length,r.split,r.cost,r.total,r.wait,r.changes,r.depart].join(':')
const route=r=>r.path.map(x=>[x.id,x.a,x.b,x.start].join('.')).join('/')
for(let test=0;test<5000;test++){
 const names=['A','P','Q','R','S','T','B'],stations=names.map(n=>[n,n])
 const byStop=new Map(names.map(a=>[a,new Set()])),all=[]
 function add(seq,time,duration,dwell,day=0){
  const id=all.length,n=(rnd(2)?'G':'V')+id,row=[id,n,day]
  for(const a of seq){
   row.push(names.indexOf(a),time,time+dwell)
   time+=duration+dwell
  }
  const t={row,n,id,service:day}
  for(const a of seq)byStop.get(a).add(t)
  for(let i=3;i+3<row.length;i+=3)for(let k=i+3;k<row.length;k+=3){
   all.push({id,n,a:names[row[i]],b:names[row[k]],start:row[i+2]+day*1440,end:row[k+1]+day*1440,off:day*1440,stop:k,board:i})
  }
 }
 add('AP',2800,50,0,-1);add('PR',0,20,0,1);add('RS',50,10,0,1);add('SB',90,50,0,1)
 add('APRSB',1320,45,1);add('QRB',20,75,0,1)
 add('AB',500,190,0);add('AP',500,80,0);add('PB',610,30,0)
 for(let i=0;i<22;i++){
  const a=rnd(5),b=a+1+rnd(6-a)
  const seq=names[a]+(b>a+1&&rnd(2)?names[a+1]:'')+names[b]
  add(seq,1150+rnd(550),10+rnd(110),rnd(8))
 }
 const first=all.filter(x=>x.a==='A'&&x.start>=0&&x.start<1440)
 const neighbors=a=>a==='P'?['Q']:a==='Q'?['P']:[]
 const bridge=(x,a)=>({ride:15,end:x.end+25,cost:30})
 const quote=l=>{
  const cheap=test%5
  if(cheap===0)return ['AP','PR','RS','SB'].includes(l.a+l.b)?1:800
  if(cheap===1)return l.n.endsWith('0')?undefined:1+rndFixed(l)
  if(cheap===2)return l.a==='P'||l.b==='P'?0.5:900
  if(cheap===3)return undefined
  return (l.id+test)%5?1+(l.id+l.start+l.end)%100:undefined
 }
 function rndFixed(l){return (test*17+l.id*13+l.start*59+l.end)%500}
 const c={index:{byStop,stations,maxDay:2,active:k=>new Set([k])},first,limit:4,until:[1439,1580,2000][test%3],B:new Set(['B']),neighbors,quote,bridge,hasVia:test%7===0,via:a=>a==='R',kind:test%11===0?4:0,skip:new Set(),fast:l=>l.n.startsWith('G'),split:test%4!==0,min:30,max:150,enter:20,transferFloor:30}
 const want=[]
 function dfs(path,cost,wait,changes,split,via){
  const l=path.at(-1)
  if(l.end>c.until||c.kind===4&&c.fast(l))return
  cost+=quote(l)*10||Infinity
  if(l.b==='B'){
   if(!c.hasVia||via)want.push({path,cost,wait,changes,split,depart:path[0].start,total:l.end-path[0].start})
   return
  }
  if(path.length>=4)return
  for(const y of all){
   if(path.some(p=>p.a===y.b||p.b===y.b))continue
   const gap=y.start-l.end
   if(gap>150||gap<0)continue
   const same=l.id===y.id&&l.stop===y.board
   if(same?!c.split:l.id===y.id||gap<30)continue
   const o=l.b!==y.a
   if(o&&(!neighbors(l.b).includes(y.a)||gap<45))continue
   dfs([...path,y],cost+(o?30:0),wait+(same?0:gap-(o?15:0)),changes+Number(!same),split||same,via||y.a==='R'||l.b==='R')
  }
 }
 for(const x of first)dfs([x],0,0,0,false,false)
 const got=[]
 const job=()=>({groups:new Map(),visited:0,found:0,cut:0,pruned:0,version:0})
 for(const _ of run({...c,audit:true,inspect:r=>got.push(r)},job())){}
 assert.deepEqual(got.map(route).sort(),want.map(route).sort(),'feasible '+test)
 const pareto=want.filter(r=>!want.some(q=>q.path.length===r.path.length&&q.split===r.split&&isFinite(q.cost)===isFinite(r.cost)&&key(q)!==key(r)&&['cost','wait','changes','depart','total'].every(k=>q[k]<=r[k])))
 const cheapest=Math.min(...want.map(r=>r.cost))
 const j=job()
 for(const _ of run(c,j)){}
 assert.equal(Math.min(...[...j.groups.values()].flat().map(r=>r.cost)),cheapest,'min '+test)
 assert.deepEqual(new Set([...j.groups.values()].flat().map(key)),new Set(pareto.map(key)),'pareto '+test)
 count+=want.length;full+=want.filter(r=>r.path.length===4).length;sp+=want.filter(r=>r.split).length
 cross+=want.filter(r=>r.path.some((x,i)=>i&&r.path[i-1].b!==x.a)).length
 pruned+=j.pruned;cut+=j.cut
}
console.log('5000 PASS',{count,full,sp,cross,pruned,cut})
