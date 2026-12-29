function reportGuide(note){parent.postMessage({type:'guideState',note:note},'*')}
document.addEventListener('click',e=>{let a=e.target.closest('a');if(a&&a.protocol==='https:'){a.target='_blank';a.rel='noopener noreferrer'}},true)
window.addEventListener('message',e=>{
 if(e.source!==parent||!e.data||e.data.type!=='myTrips'||typeof e.data.text!=='string'||e.data.text.length>80000)return
 try{
  const add=parseLegs(e.data.text),next=mergeLegs(myLegs,add),n=next.length-myLegs.length
  if(!n){reportGuide('已核对，行程清单中没有缺少的记录。');return}
  if(!save('legs',next))return
  if(!myLegs.length){travel=Object.assign({},defaults,{from:add[0].a,to:add[0].b,day:add[0].d});save('prefs',travel)}
  myLegs=next;demoMode=false
  navigate('trip');reportGuide('已导入 '+n+' 段车次，保留了两个清单中的原有记录。')
 }catch(err){reportGuide('没有写入，'+err.message)}
})
const statusKey=info.stamp?info.stamp.slice(0,16).replace('T',' '):'无更新'
reportGuide(info.stations.length+' 个铁路站点 · '+railDays.length+' 天目录 · 北京时间 '+statusKey)
if(location.hash==='#budget')navigate('budget');else navigate('rail')

actions.buyJourney=i=>{
 const r=optionsOut[i]
 if(!r||demoMode)return
 const parts=r.path.filter(l=>!l.auto&&!railLocal(l.n)).map(l=>({a:l.a,b:l.b,n:l.n,d:l.d,t:fmtClock(l.t),seat:l.seat}))
 if(!parts.length||parts.some(p=>!stationMap.has(p.a)||!stationMap.has(p.b)||!/^[A-Za-z0-9]+$/.test(p.n)))return reportGuide('请核对铁路车次编号和完整车站名称。')
 parent.postMessage({type:'bookTrain',parts},'*')
}
