'use strict'
let myLegs=load('legs',[]),travel=Object.assign({},defaults,{day:todayCN()},load('prefs',{})),journeyMode='plan'
let optionsOut=[],viewing=0,demoMode=false
function trials(day){
 const next=date(day,1)
 return parseLegs([day+' 演示快车 济南 杭州 08:10 12:40 二等座 408',day+' 演示卧铺 济南 上海 20:20 06:10+1 硬卧 168',next+' 演示慢车 上海松江 杭州 09:45 11:34 硬座 25',next+' 演示动车 上海 杭州 07:20 08:41 二等座 75',day+' 演示返程 杭州 济南 16:00 22:23 硬座 115'].join('\n'))
}
const workingLegs=()=>demoMode?trials(travel.day):myLegs
function editLeg(idx=-1,seed,back){
 const x=seed||myLegs[idx]||{n:'',a:travel.from,b:travel.to,d:travel.day,t:null,u:null,seat:'二等座',p:null}
 modal(idx>=0?'修改行程段':'新增行程段','<div class="grid">'+field('出发日期','ld',x.d||todayCN(),'date')+field('车次或方式','ln',x.n,'text','placeholder="G1 / 公交 / 打车" maxlength="24"')+field('出发站','la',x.a,'text','maxlength="40"')+field('到达站','lb',x.b,'text','maxlength="40"')+field('出发时间','lt',x.t==null?'':fmtClock(x.t),'time')+field('到达时间','lu',x.u==null?'':fmtClock(x.u),'time')+select('到达日','lplus',[['','自动判断'],['0','当天'],['1','次日'],['2','第三天'],['3','第四天'],['4','第五天'],['5','第六天'],['6','第七天'],['7','第八天'],['8','第九天'],['9','第十天']],x.u==null?'':String(Math.floor(x.u/1440)))+field('席别或备注','lseat',x.seat,'text','maxlength="22"')+num('价格 / 元（可留空）','lp',x.p==null?'':x.p/100)+num('里程 / 公里（可选）','lkm',x.km||'')+'</div><div class="notice">到达时间早于出发时，自动按次日处理。票价留空会标为待核，不能作为免费行程。按一人份填写；车次和车站请核对全名。</div><div class="error" id="err"></div><div class="sheetFooter">'+btn('saveLeg','保存至我的清单','primary wide')+'</div>',back)
 actions.saveLeg=()=>{try{
  const l=toLeg([val('ld'),val('ln'),val('la'),val('lb'),val('lt'),val('lu')+(val('lplus')?'+'+val('lplus'):''),val('lseat'),val('lp'),val('lkm')])
  if([l.n,l.a,l.b,l.seat].some(s=>/[\s,，|]/.test(s)))throw Error('车次、站名和席别请不要包含空格、逗号或竖线。')
  if(myLegs.some((x,i)=>i!==idx&&legKey(x)===legKey(l)))throw Error('这一段已在清单中。')
  let next=myLegs.slice();if(idx>=0)next[idx]=l;else next=mergeLegs(next,[l])
  if(!save('legs',next))return
  if(demoMode){travel=Object.assign({},defaults,{day:todayCN()},load('prefs',{}));demoMode=false}
  if(!myLegs.length||!travel.from){travel.from=l.a;travel.to=l.b;travel.day=l.d}
  else if(travel.to===l.a&&travel.from!==l.b&&idx<0)travel.to=l.b
  myLegs=next;save('prefs',travel);closeSheet()
  if(page==='rail'){toast('已加入行程，打开「行程」可合并比价');renderRail()}else renderJourney()
 }catch(e){showError(e)}}
}
function legRow(l,i){
 return '<div class="item"><div class="between"><b>'+esc(l.n)+' · '+esc(l.a)+' → '+esc(l.b)+'</b><b class="gold">'+yuan(l.p)+'</b></div><p class="cap">'+esc(l.d)+'　'+fmtClock(l.t)+' → '+timeMark(l.u)+' · '+esc(l.seat)+'</p>'+(demoMode?'':'<div class="actions">'+btn('legPick','查此段','btn',i)+btn('legEdit','编辑','minor',i)+btn('legDelete','移除','minor red',i)+'</div>')+'</div>'
}
actions.legAdd=()=>{readTravel();editLeg()}
actions.legEdit=i=>editLeg(+i,undefined,actions.legList)
actions.legPick=i=>{const x=myLegs[i];Object.assign(travel,{from:x.a,to:x.b,day:x.d,earliest:'00:00',via:'',cap:'',avoid:''});save('prefs',travel);closeSheet();renderJourney()}
actions.legDelete=i=>{
 const l=myLegs[i];modal('移除这一段？','<p>'+esc(l.n+'　'+l.a+' → '+l.b)+'</p><div class="actions">'+btn('legList','取消','minor')+btn('delOK','确认移除','primary')+'</div>',actions.legList)
 actions.delOK=()=>{const a=myLegs.filter((x,j)=>j!==+i);if(save('legs',a)){myLegs=a;renderJourney();actions.legList()}}
}
actions.legList=()=>{
 readTravel()
 modal(demoMode?'演示清单 · 虚构':'我的行程段',(!demoMode?'<div class="actions">'+btn('legAdd','＋ 新增一段','primary')+btn('bulk','批量录入','btn')+'</div>':'')+(workingLegs().map(legRow).join('')||empty('bag','还没有车次','在「铁路」里选车次，或手动填写。')))
}
actions.bulk=()=>{
 modal('批量录入与复制','<p class="cap">每行一段，用空格分隔。粘贴后按完整记录去重，已有记录会保留。可长按下方文本复制到另一台设备。</p><div class="notice">日期 车次 出发站 到达站 发时 到时 席别 价格 [里程]<br>价格待核可写 ?，跨日填 06:20+1。</div><textarea id="bulkData" rows="7" placeholder="在这里粘贴行程段" aria-label="行程文本">'+esc(myLegs.map(dumpLeg).join('\n'))+'</textarea><div id="err" class="error"></div><div class="actions">'+btn('selectText','全选文本','minor')+btn('merge','合并清单','primary')+'</div>',actions.legList)
 actions.selectText=()=>{$('bulkData').focus();$('bulkData').select()}
 actions.merge=()=>{try{
  const add=parseLegs(val('bulkData')),next=mergeLegs(myLegs,add),n=next.length-myLegs.length
  if(!n)return toast('没有新的行程段')
  if(!save('legs',next))return
  if(!myLegs.length){travel.day=add[0].d;travel.from=add[0].a;travel.to=add[0].b;save('prefs',travel)}
  myLegs=next;closeSheet();renderJourney();toast('已增加 '+n+' 段')
 }catch(e){showError(e)}}
}
function readTravel(){
 if(!$('pfrom'))return
 for(let k of ['from','to','day','earliest','min','max','cap','via','avoid','sort','enter','cut','walk','safe'])if($('p'+k))travel[k]=val('p'+k)
 for(let k of ['bridge','direct'])if($('p'+k))travel[k]=$('p'+k).checked
 if(!demoMode)save('prefs',travel)
}
function renderJourney(){
 setHead('行程比价',demoMode?'虚构示例 · 不写入我的清单':'我的清单 · '+myLegs.length+' 段')
 let o=travel,rescue=journeyMode==='rescue'
 const legs=workingLegs()
 const f=(k,name)=>field(name,'p'+k,o[k],'text','maxlength="40" list="knownPlaces" autocomplete="off"')
 const valNum=(k,name)=>num(name,'p'+k,o[k])
 const pref='<details class="top"><summary>途经、预算和换乘偏好</summary><div class="grid">'+f('via','须在此换乘')+f('avoid','排除车次（逗号分隔）')+valNum('min','最少换乘 / 分')+valNum('max','最多等待 / 分')+valNum('cap','每人预算 / 元')+select('优先考虑','psort',[['cost','更省钱'],['time','用时短'],['early','早到达'],['wait','少等待'],['less','少换乘'],['safe','余量大']],o.sort)+'</div>'+ck('只看直达','pdirect',o.direct)+ck('自动衔接同城异站地铁（估算）','pbridge',o.bridge)+'<small>跨站按出站 10 分钟、每段候车 8 分钟、换乘 6 分钟、进站及检票共 20 分钟估算。未知或错过末班时不自动衔接。</small></details>'
 const limits=rescue?'<div class="notice warn">按你能动身的时间重新筛选，只比较清单里的替代车次，不代表可以改签或有余票。</div><div class="grid">'+valNum('enter','进站预留 / 分')+valNum('cut','提前停检 / 分')+valNum('walk','站内换乘 / 分')+valNum('safe','安全余量 / 分')+'</div>':''
 const form=card(tabs('planMode',[['plan','联程比价'],['rescue','误车备选']],journeyMode)+(demoMode?'<div class="notice warn">演示数据，车次、票价和时刻均为虚构。</div>':'')+'<datalist id="knownPlaces">'+uniq(legs.flatMap(x=>[x.a,x.b])).map(s=>'<option value="'+esc(s)+'"></option>').join('')+'</datalist><div class="grid">'+f('from',rescue?'当前所在站':'出发站')+f('to','目的站')+'</div><div class="pair top">'+field('出发日期','pday',o.day,'date')+field(rescue?'可动身时间':'最早出发','pearliest',o.earliest,'time')+'</div>'+limits+pref+'<div class="error" id="planErr"></div>'+btn('compute',icon('route')+(rescue?'查找替代方案':'比较行程'),'primary wide top')+'<div class="between">'+btn('legList',icon('bag')+'清单 · '+legs.length)+btn('demo',demoMode?'回到我的清单':'体验示例','more')+'</div>')
 const more=card((!demoMode?tool('legAdd','plus','添加车次或接驳','手动录入')+tool('toRail','train','从铁路目录选择','查车次'):'')+tool('reachable','map','预算内能去哪里','往返探索')+tool('nightCompare','moon','夜车和白天出发','算总价'))
 $('main').innerHTML=columns(form+more,'<div id="proposals"></div>')
 if(legs.length&&o.from&&o.to&&validDate(o.day))calculate(false)
 else $('proposals').innerHTML=card(empty('route','把车票放进同一张行程单','可录入火车、地铁、打车和公交，最多自动组合四段。')+btn('legList','打开清单','btn wide'))
}
function calculate(jump){
 const out=$('proposals');out.innerHTML='';$('planErr').textContent=''
 try{
  readTravel()
  const o=Object.assign({},travel)
  for(const k of ['enter','cut','walk','safe'])o[k]=intRange(o[k],0,240)
  const r=plan(workingLegs(),o,journeyMode==='rescue')
  optionsOut=r.results;viewing=0
  const warning=r.limited?'<p class="notice warn">搜索达到上限，可能遗漏方案。请缩小出发时间或指定中转站。</p>':r.cutOff?'<p class="notice warn">按当前偏好显示前 600 个方案。</p>':''
  const unknown=r.unknownBudget?'<p class="notice warn">设有预算，已排除 '+r.unknownBudget+' 种含未知价格的组合。</p>':''
  if(!r.results.length)out.innerHTML=card(empty('search',r.limited?'搜索尚未找到结果':'没有符合条件的组合','请检查日期、车站全名和换乘余量，换个车次或放宽限制。')+warning+unknown+btn('legList','核对已录入行程','btn wide'))
  else {
   const prices=optionsOut.filter(r=>r.price!=null).map(r=>r.price)
   out.innerHTML=heading((demoMode?'演示 · ':'')+r.results.length+' 种方案','<span class="tag">'+(prices.length?'已知最低 '+yuan(Math.min(...prices)):'票价待核')+'</span>')+warning+unknown+'<div id="resultCards"></div><div id="moreCards"></div>'
   actions.moreCards()
  }
  if(jump&&innerWidth<900)out.scrollIntoView({block:'start'})
 }catch(e){$('planErr').textContent=e.message}
}
actions.moreCards=()=>{
 let h=''
 for(const r of optionsOut.slice(viewing,viewing+8)){
  const i=viewing++,cost=r.price==null?'价格待核':(r.path.some(l=>l.auto)?'约 ':'')+yuan(r.price)
  const rescue=journeyMode==='rescue'
  const ticket=r.path.map((l,j)=>(j?'<div class="fine pad">换乘间隔 '+duration(l.gap)+'</div>':'')+'<div class="item"><div class="between"><b>'+esc(l.n)+'</b><span>'+yuan(l.p)+'</span></div>'+esc(l.a)+' '+timeMark(l.start)+' → '+esc(l.b)+' '+timeMark(l.end)+'<small>'+esc(l.seat)+(l.auto?' · '+esc(l.via)+' · '+esc(l.night):'')+'</small></div>').join('')
  h+=card('<div class="routeTop"><div><h2>'+duration(r.total)+'</h2><small>'+timeMark(r.start)+' → '+timeMark(r.end)+'</small></div><b class="price">'+cost+'</b></div><div class="row">'+chip(r.path.length===1?'直达':(r.path.length-1)+' 次换乘')+chip('等候 '+duration(r.wait),'tag')+(rescue?chip((r.margin<+travel.safe?'时间紧 · ':'')+'最少余 '+r.margin+' 分',r.margin<+travel.safe?'warn':''):'')+'</div><div class="top">'+ticket+'</div>'+(!demoMode&&r.price!=null?btn('proposalCost',icon('plus')+'用此方案算总预算','btn wide',i):'') +(!demoMode&&window.parent!==window&&r.path.some(l=>!railLocal(l.n))?btn('buyJourney','去 12306 购票 ↗','primary wide',i):'')+(demoMode?'<small>虚构示例，不可用于出行。</small>':''))
 }
 $('resultCards').insertAdjacentHTML('beforeend',h)
 $('moreCards').innerHTML=viewing<optionsOut.length?btn('moreCards','查看更多方案','btn wide'):''
}
actions.compute=()=>calculate(true)
actions.toRail=()=>{readTravel();navigate('rail')}
actions.planMode=m=>{readTravel();journeyMode=m;if(m==='rescue'){travel.earliest=demoMode?'13:00':nowCN().slice(11,16);travel.day=todayCN();travel.sort='early'}else{travel.earliest='00:00';travel.sort='cost'}renderJourney()}
actions.demo=()=>{
 readTravel();demoMode=!demoMode;journeyMode='plan'
 travel=demoMode?Object.assign({},defaults,{from:'济南',to:'杭州',day:todayCN()}):Object.assign({},defaults,{day:todayCN()},load('prefs',{}))
 renderJourney()
}
actions.reachable=()=>{
 readTravel()
 modal('往返探索', '<p class="cap">'+(demoMode?'当前使用虚构示例。':'')+'只比较清单中有价格的直达往返组合，按出发日和回程发车日筛选。</p><div class="grid top">'+field('从哪出发','reachStart',travel.from)+num('总额 / 元','reachLimit',travel.cap||100)+'</div><div class="grid top">'+field('去程','reach1',travel.day,'date')+field('回程','reach2',travel.day,'date')+'</div><div class="top">'+num('另留市内花费 / 元','reachLocal',0)+'</div><div class="pills top">'+[50,100,200,500,1000].map(t=>btn('reachSet','¥'+t,'',t)).join('')+'</div>'+btn('reachGo','看看能去哪里','primary top wide')+'<div id="err" class="error"></div><div id="reachList" class="top"></div>')
 actions.reachSet=n=>{$('reachLimit').value=n;actions.reachGo()}
 actions.reachGo=()=>{
  try{
   $('err').textContent='';$('reachList').innerHTML=''
   const rs=discoverTrips(workingLegs(),val('reachStart'),val('reach1'),val('reach2'),amount(val('reachLimit')),amount(val('reachLocal')))
   $('reachList').innerHTML=rs.length?'<p class="cap">'+rs.length+' 种往返组合，优先展示最省的 30 种。</p>'+rs.slice(0,30).map(r=>'<div class="item"><div class="between"><b>'+esc(r.l.b)+'</b><b class="gold">'+yuan(r.cost)+'</b></div>'+esc(r.l.n)+' 去 · '+esc(r.r.n)+' 回<small>停留 '+duration(r.stay)+'，含交通及进出站时间</small></div>').join(''):empty('map','还没有符合预算的往返','需要录入两程票价。可换日期或提高预算。')
  }catch(e){showError(e)}
 }
}
actions.nightCompare=()=>{
 modal('卧铺还是白天出发','<p class="cap">按同一趟出行、每人份比较。住宿只计两种走法有差别的那一晚。</p><div class="grid top">'+num('夜车票 / 元','sleep', '')+num('白天车票 / 元','dayride','')+num('夜车另付 / 元','snack',0)+num('白天加住宿 / 元','hotel',0)+'</div>'+btn('nightSum','比较实际支出','primary top wide')+'<div id="err" class="error"></div><div id="ns"></div>')
 actions.nightSum=()=>{try{
  const a=amount(val('sleep'))+amount(val('snack')),b=amount(val('dayride'))+amount(val('hotel'))
  $('err').textContent='';$('ns').innerHTML='<div class="notice">夜车 '+yuan(a)+' · 白天 '+yuan(b)+'<h3>'+(a===b?'支出相同':(a<b?'夜车':'白天出发')+'少花 '+yuan(Math.abs(a-b)))+'</h3></div>'
 }catch(e){showError(e)}}
}
const freshBudget=()=>({people:1,cap:'',cost:['','','','',''],unit:[true,false,true,true,false],discount:'',taxi:'',transit:'',name:'我的旅行'})
let budget=load('budget',freshBudget()),archive=load('trips',[])
function budgetCalc(b){
 let safe=Object.assign({},b,{cost:b.cost.map(n=>n===''?0:n)})
 safe.people=intRange(b.people,1,99)
 const res=calcCost(safe)
 const cut=amount(b.discount||'0')
 if(cut>res.total)throw Error('已确认的优惠不能大于总支出。')
 res.total-=cut;res.per=Math.ceil(res.total/safe.people);if(res.left!=null)res.left+=cut;res.cut=cut
 return res
}
function readBudget(){
 if(!$('bpeople'))return
 const b={name:val('bname')||'我的旅行',people:val('bpeople'),cap:val('bcap'),cost:expenseTypes.map((k,i)=>val('cost'+i)),unit:expenseTypes.map((k,i)=>val('unit'+i)==='per'),discount:val('bcut'),taxi:val('btaxi'),transit:val('bbus')}
 try{
  const r=budgetCalc(b)
  const taxi=b.taxi===''?null:amount(b.taxi),bus=b.transit===''?null:amount(b.transit)*b.people
  const cols=['#127461','#d39148','#5299aa','#8886b3','#577979']
  $('bill').innerHTML=card('<div class="between"><div><small>全程合计</small><div class="amt">'+yuan(r.total)+'</div></div><div class="right"><small>每人约</small><h2>'+yuan(r.per)+'</h2></div></div><div class="bars">'+r.all.map((x,i)=>'<span style="width:'+(100*x/(r.total+r.cut||1))+'%;background:'+cols[i]+'"></span>').join('')+'</div>'+expenseTypes.map((k,i)=>'<div class="between pad"><span style="color:'+cols[i]+'">●　'+k+'</span><b>'+yuan(r.all[i])+'</b></div>').join('')+(r.cut?'<div class="between pad"><span>已确认优惠</span>− '+yuan(r.cut)+'</div>':'')+'<div class="hr"></div>'+(r.left==null?'未设预算':chip(r.left<0?'超出预算 '+yuan(-r.left):'预算还余 '+yuan(r.left),r.left<0?'warn':''))+'<small class="top">空白项目以 0 计，只汇总已填金额。人均向上取整到分。</small>')
  $('btips').textContent=taxi==null||bus==null?'只做比较，不会自动加入预算。':'公交共 '+yuan(bus)+'，打车共 '+yuan(taxi)+'。'+(taxi===bus?'费用相同':(taxi<bus?'打车':'公交')+'少花 '+yuan(Math.abs(taxi-bus)))+'，未自动计入。'
  $('budgetErr').textContent='';budget=b;save('budget',budget);return true
 }catch(e){$('budgetErr').textContent=e.message;$('bill').innerHTML='';$('btips').textContent='请检查金额';return false}
}
function renderBudget(){
 setHead('旅行预算','全程开支 · 多人分摊')
 const b=budget
 const fields=expenseTypes.map((k,i)=>'<div class="pair top">'+num(k+' / 元','cost'+i,b.cost[i])+select('计算单位','unit'+i,[['per','每人'],['total','全组']],b.unit[i]?'per':'total')+'</div>').join('')
 const form=card(field('行程名','bname',b.name,'text','maxlength="32"')+'<div class="pair top">'+num('全组预算 / 元','bcap',b.cap)+num('人数','bpeople',b.people)+'</div>'+fields+'<div class="top">'+num('已确认的全组优惠 / 元','bcut',b.discount)+'</div><small class="top">学生票等优惠请确认资格后填写。已按折后价录入的项目不用重复扣减。</small><div class="error" id="budgetErr"></div><div class="actions">'+btn('archive','保存方案','primary')+btn('newBudget','新建预算','minor')+'</div>')
 $('main').innerHTML=columns('<div id="budgetFields">'+form+'</div>','<div id="bill"></div>'+card('<h3>多人打车还是公交</h3><div class="grid top">'+num('打车全组 / 元','btaxi',b.taxi)+num('公交每人 / 元','bbus',b.transit)+'</div><div id="btips" class="notice"></div>')+card(tool('archives','book','已存方案',archive.length+' 份')+tool('nightCompare','moon','卧铺和住宿','比价')))
 $('main').querySelectorAll('input,select').forEach(el=>{el.oninput=readBudget;el.onchange=readBudget})
 readBudget()
}
actions.newBudget=()=>{modal('新建预算','<p>当前草稿将被替换，已保存的方案保留。</p><div class="actions">'+btn('archive','先保存','btn')+btn('resetBudget','清空草稿','minor')+'</div>')}
actions.resetBudget=()=>{budget=freshBudget();closeSheet();renderBudget()}
actions.archive=()=>{
 if(!readBudget())return
 if(archive.length>=60)return toast('最多保存 60 份，请先整理旧方案。')
 const arr=[{b:JSON.parse(JSON.stringify(budget)),date:todayCN()},...archive]
 if(save('trips',arr)){archive=arr;closeSheet();renderBudget();toast('方案已保存')}
}
actions.archives=()=>modal('已存预算',archive.map(({b,date},i)=>'<div class="item"><div class="between"><b>'+esc(b.name)+'</b><b>'+yuan(budgetCalc(b).total)+'</b></div><small>'+date+' · '+b.people+' 人</small><div class="actions">'+btn('restoreBudget','用作新草稿','btn',i)+btn('deleteBudget','移除','minor red',i)+'</div></div>').join('')||empty('book','没有已存方案','在预算页点击「保存方案」。'))
actions.restoreBudget=i=>{modal('替换当前预算草稿？',btn('restoreYes','使用此方案','primary wide'),actions.archives);actions.restoreYes=()=>{budget=JSON.parse(JSON.stringify(archive[i].b));closeSheet();renderBudget()}}
actions.deleteBudget=i=>{modal('移除该方案？',btn('removeYes','确认移除','minor red wide'),actions.archives);actions.removeYes=()=>{const arr=archive.filter((x,j)=>j!==+i);if(save('trips',arr)){archive=arr;renderBudget();actions.archives()}}}
function applyPrice(price){
 if(price==null)return toast('价格待核，暂时不能加入预算。')
 const prior=amount(budget.cost[0]||'0')
 modal('计入交通预算','<p>本次每人 '+yuan(price)+'，当前交通费 '+yuan(prior)+'（'+(budget.unit[0]?'每人':'全组')+'）。</p><div class="actions">'+btn('budgetAdd','追加费用','primary')+btn('budgetReplace','替换交通费','minor')+'</div>')
 function add(replace){
  let next=(replace?0:prior)+price*(budget.unit[0]?1:budget.people)
  if(next>999999900)return toast('金额超出范围。')
  budget.cost[0]=String(next/100);save('budget',budget);closeSheet();navigate('budget')
 }
 actions.budgetAdd=()=>add(false);actions.budgetReplace=()=>add(true)
}
actions.fareToCost=p=>applyPrice(p===''?null:fen(p))
actions.proposalCost=i=>applyPrice(optionsOut[i].price)

