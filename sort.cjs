const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
 const p=await b.newPage()
 const script=fs.readFileSync('app/旅行助手/home-rail.js','utf8')
 const body=script.slice(script.indexOf('function onlineOrder'),script.indexOf('\n}',script.indexOf('function drawOnline'))+2)
 await p.setContent('<div id="liveDeep"></div>')
 await p.addScriptTag({content:`
 const $=x=>document.getElementById(x),v=x=>60,esc=x=>x,dur=x=>x+'分',bookingButton=()=>'',clock=x=>x,interchange={guide:()=>''},preferences=()=>({enter:80})
 const rows=[[1000,600,120],[2000,60,50],[3500,200,20]].map(([cost,total,wait],i)=>({cost,total,wait,changes:1,path:[{id:1,n:'TEST'+i,a:'甲',b:'乙',start:60,end:120,o:{cost:30,ride:40}}]}))
 const state={online:{rows,log:[],note:'核对',live:{1:{seat:'座',price:100,left:'有'}}}}
 ${body}
 drawOnline({},state)
 `})
 const first=()=>p.locator('article').first().innerText()
 assert.match(await first(),/TEST0/)
 await p.click('[data-online-mode="0"]');assert.match(await first(),/TEST1/)
 await p.click('[data-online-mode="4"]');assert.match(await first(),/TEST2/)
 assert.match(await first(),/含接驳约 ¥3/)
 assert.equal(await p.evaluate(()=>state.online.rows[0].cost),1000)
 await p.click('[data-online-mode="1"]');assert.match(await first(),/TEST0/)
 console.log('PASS 3 order modes + immutable verification + fee')
 }finally{await b.close()}
})()
