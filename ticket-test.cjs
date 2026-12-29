const fs=require('fs'),assert=require('node:assert/strict')
const seatNames=['座位'], core=fs.readFileSync('app/旅行助手/deep.js','utf8'),src=fs.readFileSync('app/旅行助手/home-rail.js','utf8')
const {updateQuotes,rankTickets}=eval('(()=>{'+core+'\n'+src.slice(src.indexOf('function liveFare'),src.indexOf('const pendingRail'))+';return {updateQuotes,rankTickets}})()')
const s={A:new Set(['A'])},c={B:new Set(['C']),limit:4,until:4320,neighbors:()=>[],via:()=>false,kind:0,skip:new Set(),split:true,min:30,max:150,enter:20}
const state={tickets:new Map(),begin:performance.now(),history:[],low:Infinity}
const row=(a,b,n,start,end,price,left='有',originDate='20261230')=>({a,b,n,start,end,seats:[left],prices:[price],trainNo:n,originDate})
const run=async(...rows)=>{updateQuotes(state,rows);await rankTickets(s,c,state,()=>true);return state.rows[0]?.cost}
;(async()=>{
assert.equal(await run(row('A','C','D',90,400,500),row('A','C','E',150,480,10,'候补'),row('A','C','F',150,400,null)),500)
assert.equal(await run(row('A','B','X',100,200,50),row('B','C','Y',230,340,100)),150)
assert.equal(await run(row('B','C','Y',230,340,100,'无')),500)
assert.equal(await run(row('A','B','L',90,155,10),row('B','C','L',160,230,10,'有','20261229')),500)
assert.equal(await run(row('B','C','L',160,230,10)),20)
assert.equal(await run(row('B','C','L',160,230,null)),500)
assert.equal(await run(row('A','B','N',1200,1410,20),row('B','C','Q',1440,1600,50)),70)
console.log('PASS live overlay, availability, price withdrawal, date and split')
})()

