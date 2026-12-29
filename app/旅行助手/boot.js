'use strict'
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value:function(n){return this[n<0?this.length+n:n]}})
if(!String.prototype.replaceAll)String.prototype.replaceAll=function(a,b){return this.split(a).join(b)}
const $=id=>document.getElementById(id)
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const iso=x=>new Date(x).toISOString().slice(0,10)
const date=(str,n=0)=>iso(Date.parse(str)+86400000*n)
const nowCN=()=>new Date(Date.now()+28800000).toISOString()
const todayCN=()=>nowCN().slice(0,10)
const val=k=>$(k).value.trim()
const uniq=a=>Array.from(new Set(a))
const fmtClock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
const mins=t=>Number(t.split(':')[0])*60+Number(t.split(':')[1])
const duration=m=>m>=60?Math.floor(m/60)+'小时'+(m%60?m%60+'分':''):m+'分钟'
const fen=n=>Math.round((Number(n)+Number.EPSILON)*100)
const yuan=n=>n==null?'待核':'¥'+Number((n/100).toFixed(2))
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&date(s)===s&&s>='2000-01-01'&&s<='2100-12-31'
const validTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
let toastTimer
function toast(msg){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true},3100)}
function load(k,d){try{let s=localStorage.getItem('shx.'+k);return s?JSON.parse(s):d}catch(e){return d}}
function save(k,x){try{localStorage.setItem('shx.'+k,JSON.stringify(x));return true}catch(e){toast('存储空间不足，当前修改未保存');return false}}
window.addEventListener('error',e=>{if(e.message){console.error(e.message);toast('页面未正常加载，请重新打开或更新系统 WebView。')}})

