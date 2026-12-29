'use strict'
const pages={metro:['metro','地铁',renderMetro],rail:['train','铁路',renderRail],trip:['bag','行程',renderJourney],budget:['wallet','预算',renderBudget]}
function navigate(k){
 if(page==='trip')readTravel()
 if(page==='rail'&&k!=='rail')grabRail()
 if(!pages[k])k='metro'
 closeSheet();page=k;listToken++
 $('nav').innerHTML=Object.entries(pages).map(([id,[ic,label]])=>btn('nav','<span class="symbol">'+icon(ic)+'</span>'+label,id===k?'on':'',id)).join('')
 pages[page][2]();window.scrollTo(0,0)
}
actions.nav=navigate
actions.about=()=>{
 let total=Object.values(info.days).reduce((n,r)=>n+r[0],0),stops=Object.values(info.days).reduce((n,r)=>n+r[4],0)
 modal('山海行 · 数据说明','<h3>出行手册 1.0</h3><p class="cap">数据与清单保存在本机。按北京时间核对出发日期。离线可用，点击 12306 链接才会跳转到系统浏览器。</p><div class="notice">铁路目录快照 '+esc(info.stamp.slice(0,16).replace('T',' '))+'<br>'+esc(info.start)+' 至 '+esc(info.end)+'<br>'+info.stations.length+' 个铁路站点 · '+total.toLocaleString('en-US')+' 条按天去重的目录记录 · '+stops+' 条停站明细</div><p class="cap">'+(info.gtfs?'同步时刻来自中国铁路时刻表 GTFS，远期计划仅供参考，许可信息见同步面板。':'内置资料源自 12306 站名表和按日目录。')+'目录按日期、内部编号、车次名、起讫站区分。跨日或中途变号会有多条记录。部分日期的目录或经停可能不全，未收录余票和实时票价。</p><div class="hr"></div><h3>地铁与接驳</h3><p class="cap">上海、北京、杭州 '+dbData.lines.length+' 条线路、'+dbData.stops.length+' 站。'+dbData.updated+' 本地整理。北京逐班为参考，沪杭以首末班为主。站名合并可能涉及出站重购。请以当日实际运营为准。</p>'+tool('sourceList','map','数据来源与说明','查看')+'<div class="hr"></div><h3>使用提示</h3><p class="cap">「铁路」按车次查目录，手动加入「行程」后可与其他车票组合，也可在「行程」批量粘贴。票价未知不按免费计算。「预算」只合计填入的项目。卸载、清除应用数据会移除本机行程及预算，请提前复制需要保留的清单。</p>')
}
actions.sourceList=()=>modal('资料来源与使用范围','<h3>中国铁路 12306</h3><p class="cap">www.12306.cn · kyfw.12306.cn/otn/queryTrainInfo/init<br>无购票和代售功能，供个人试用。</p><div class="hr"></div><h3>线路与轨道测距</h3><p class="cap">© OpenStreetMap contributors · ODbL 1.0<br>www.openstreetmap.org/copyright</p><div class="hr"></div><h3>地铁站序与时刻</h3><p class="cap">北京：Mick235711/Beijing-Subway-Tools<br>上海：madneal/subway-shanghai、上海市政府 16 号线公告<br>杭州：modiauto.com.cn、杭州本地宝、sunwebgo/shmetro-live<br>站表补核：MetroMan、上海市相关公开站表。票制参考北京、上海、杭州公开资料，里程包含测距估算。资料基准日不一，未逐站核验。</p>',actions.about)
navigate('metro')

