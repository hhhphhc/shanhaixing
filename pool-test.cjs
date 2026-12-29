const fs=require('fs'),assert=require('node:assert/strict')
const src=fs.readFileSync('app/旅行助手/home-rail.js','utf8')
const core=fs.readFileSync('app/旅行助手/deep.js','utf8')
async function test(mode){
 let active=0,peak=0,receive,runId=0,reply=null,busyNet=true
 const seatNames=['硬座'],codes={A:'AA',B:'BB',C:'CC',D:'DD'},window={parallelRail:true},fareModel={learn:async()=>{}}
 const s={d:0,A:new Set(['A']),rows:[{id:1}],items:[],deep:{key:1}},app={state:s,active:true},q={home:s,a:'A',b:'D'}
 const c={B:new Set(['D']),limit:4,until:4320,neighbors:()=>[],via:()=>false,kind:0,skip:new Set(),split:true,min:30,max:150,enter:20}
 const deepKey=()=>1,date=(d,k)=>d+k,minutes=Number,drawOnline=()=>{}
 const planChecks=(s,c,a,b,h)=> (h?['AB','BD']:['AB','BD','AC','CD']).map(z=>({a:z[0],b:z[1],k:0,rank:0}))
 const railFailure=(p,a,b,d)=>p.error||(p.a!==a||p.b!==b||p.d!==d?'mismatch':'')
 const extract=p=>p.rows.map(r=>r.legs[0])
 const row=(a,b,price,left='有')=>({a,b,start:a==='A'?60:300,end:a==='A'?180:500,n:a+b,prices:[price],seats:[left],s:a==='A'?60:300,len:a==='A'?120:200})
 const requests=[]
 const web={addEventListener:(k,f)=>receive=f,postMessage:msg=>{
  const [,id,body]=msg.split(':'),[,,d,a,b]=body.split('|')
  const i=requests.length,old=requests.includes(a+b)
  requests.push(a+b);peak=Math.max(peak,++active)
  const p={a,b,d:+d,rows:[{legs:[row(a,b,a+b==='AC'?100:10,mode==='withdraw'&&old&&a==='B'?'候补':'有')]}]}
  if(mode==='mismatch'&&i===0)p.a='Z'
  if(mode==='limit'&&i===0)p.error='http:429'
  setTimeout(()=>{active--;receive({data:{part:id,payload:p}})},mode==='limit'?25:i===0?610:60)
 }}
 const auto=eval('(()=>{'+core+'\n'+src.slice(src.indexOf('function liveFare'),src.indexOf('function drawOnline'))+';return autoTickets})()')
 setTimeout(()=>{q.direct='ok';s.items=[{x:row('A','D',300)}];busyNet=false},mode==='late'?1050:130)
 if(mode==='stop')setTimeout(()=>s.deep.online.stopped=true,70)
 await auto(s,s.deep,c)
 const st=s.deep.online
 assert(peak<=3)
 if(['stop','limit','mismatch'].includes(mode)){
  assert(!st.verified);if(mode!=='mismatch')assert.equal(requests.length,1)
 }else{
  assert(st.verified,st.note)
  assert.equal(st.rows[0].cost,mode==='withdraw'?110:20)
  assert.deepEqual(requests.slice(0,4),['AB','BD','AC','CD'])
 }
 console.log(mode,'PASS',peak,requests.join(' '),st.note)
}
;(async()=>{for(const k of ['normal','late','withdraw','stop','limit','mismatch'])await test(k)})()
