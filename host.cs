using System;
using System.IO;
using System.Diagnostics;
using System.Windows.Forms;
using System.Drawing;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
partial class ShanHai:Form{
 void SendRail(string kind,string id,string page,string result){
 if(IsDisposed||view.CoreWebView2==null)return;
 var key=kind=="part"?"\"part\":\""+id+"\"":"\"page\":\""+page+"\",\"request\":\""+id+"\"";
 view.CoreWebView2.PostWebMessageAsJson("{"+key+",\"payload\":"+result+"}");
 }
 // Keep at most three idle browser controls for a short burst. Each
 // navigation gets fresh response handlers and a fresh price dictionary.
 readonly System.Collections.Generic.List<WebView2> idle=new System.Collections.Generic.List<WebView2>();
 WebView2 Take(){
  if(idle.Count>0){
   var item=idle[idle.Count-1];idle.RemoveAt(idle.Count-1);return item;
  }
  var w=new WebView2();
  w.Size=new Size(1280,800);w.Location=new Point(-1500,0);Controls.Add(w);w.SendToBack();
  w.CoreWebView2InitializationCompleted+=(s,e)=>{
   if(!e.IsSuccess)return;
   var core=w.CoreWebView2;
   core.Settings.IsWebMessageEnabled=false;core.Settings.AreDefaultScriptDialogsEnabled=false;
   core.NewWindowRequested+=(sender,args)=>args.Handled=true;
   core.DownloadStarting+=(sender,args)=>args.Cancel=true;
   core.NavigationStarting+=(sender,args)=>{
    if(!args.Uri.StartsWith("https://kyfw.12306.cn/otn/leftTicket/init?")&&
       !args.Uri.StartsWith("https://kyfw.12306.cn/otn/lcQuery/init?"))args.Cancel=true;
   };
  };
  return w;
 }
 async void Return(WebView2 w,bool ok){
  if(!ok||IsDisposed||Disposing||idle.Count>=3){w.Dispose();return;}
  idle.Add(w);
  await System.Threading.Tasks.Task.Delay(15000);
  if(idle.Remove(w))w.Dispose();
 }
 bool busy;
 int deepInFlight;
 async System.Threading.Tasks.Task Query(string msg,CoreWebView2Environment env){
 var part=System.Text.RegularExpressions.Regex.Match(msg,@"^(part|net|deep):([0-9]{1,10}):");
 if(part.Success)msg=msg.Substring(part.Length);
 string kind=part.Groups[1].Value,id=part.Groups[2].Value;
 bool deep=kind=="deep";
 if(deep)kind="part";
 bool occupied=deep?deepInFlight>=3:busy;
 var pages=kind=="part"?new string[]{"leftTicket"}:new string[]{"leftTicket","lcQuery"};
 if(occupied || !System.Text.RegularExpressions.Regex.IsMatch(msg,@"^[A-Z]{3}\|[A-Z]{3}\|\d{4}-\d{2}-\d{2}\|[\u3400-\u9fffA-Za-z0-9]{1,24}\|[\u3400-\u9fffA-Za-z0-9]{1,24}$")){
 foreach(var page in pages)SendRail(kind,id,page,occupied?"{\"error\":\"busy\"}":"{\"error\":\"input\"}");
 return;
 }
 if(deep)deepInFlight++;else busy=true;
 var q=msg.Split('|');
 var tail="/init?linktypeid=dc&fs="+Uri.EscapeDataString(q[3])+","+q[0]+"&ts="+Uri.EscapeDataString(q[4])+","+q[1]+"&date="+q[2]+"&flag=N,N,Y";
 try{
 foreach(string page in pages){
 string result="null",failure=null;
 bool loaded=false,ready=false;
 var json=new System.Web.Script.Serialization.JavaScriptSerializer();
 try{
 var web=Take();
 bool reusable=false;
 try{
 await web.EnsureCoreWebView2Async(env);
 var w=web.CoreWebView2;
 EventHandler<CoreWebView2DOMContentLoadedEventArgs> content=(s,e)=>ready=true;
 EventHandler<CoreWebView2NavigationCompletedEventArgs> complete=(s,e)=>{
 if(e.IsSuccess){ready=true;loaded=true;}
 else if(failure==null)failure="nav:"+e.WebErrorStatus;
 };
 var prices=new System.Collections.Generic.Dictionary<string,string>();
 EventHandler<CoreWebView2WebResourceResponseReceivedEventArgs> observe=(s,e)=>{
 var u=new Uri(e.Request.Uri);
 if(u.Host!="kyfw.12306.cn")return;
 var path=u.AbsolutePath;
 if(path=="/otn/"+page+"/init" || (page=="leftTicket"?path.StartsWith("/otn/leftTicket/query"):path.StartsWith("/lcquery/query"))){
 int status=e.Response.StatusCode;
 if(status>=400)failure="http:"+status;
 }
 };
 EventHandler<CoreWebView2WebResourceResponseReceivedEventArgs> capture=async(s,e)=>{
 try{
 var uri=new Uri(e.Request.Uri);
 if(uri.Host!="kyfw.12306.cn"||!uri.AbsolutePath.StartsWith("/otn/leftTicket/query")||e.Response.StatusCode!=200)return;
 using(var stream=await e.Response.GetContentAsync())
 using(var readerStream=new StreamReader(stream)){
 var obj=json.DeserializeObject(await readerStream.ReadToEndAsync()) as System.Collections.Generic.Dictionary<string,object>;
 var data=obj["data"] as System.Collections.Generic.Dictionary<string,object>;
 foreach(string record in (object[])data["result"]){
 var f=record.Split('|'); if(f.Length<=39)continue;
 prices["ticket_"+f[2]+"_"+f[16]+"_"+f[17]+"|"+f[3]+"|"+f[8]]=f[39]+"|"+f[13];
 }
 }
 }catch{}
 };

 w.DOMContentLoaded+=content;
 w.NavigationCompleted+=complete;
 w.WebResourceResponseReceived+=observe;
 if(page=="leftTicket")w.WebResourceResponseReceived+=capture;
 try{
 w.Navigate("https://kyfw.12306.cn/otn/"+page+tail);

 var elapsed=Stopwatch.StartNew();
 long first=-1;
 while(elapsed.ElapsedMilliseconds<18500&&failure==null){
 await System.Threading.Tasks.Task.Delay(60);
 if(!ready||failure!=null)continue;
 bool hadPrices=prices.Count>0;
 if(page=="leftTicket"&&!hadPrices&&elapsed.ElapsedMilliseconds<850)continue;
 result=await w.ExecuteScriptAsync(reader.Replace("PRICE_MAP",json.Serialize(prices)));
 if(result=="null")continue;
 if(page=="leftTicket"&&!hadPrices&&result.Contains("\"legs\":")){
 if(prices.Count>0){result=await w.ExecuteScriptAsync(reader.Replace("PRICE_MAP",json.Serialize(prices)));if(result!="null")break;}
 if(first<0)first=elapsed.ElapsedMilliseconds;
 if(elapsed.ElapsedMilliseconds-first<1600)continue;
 }
 break;
 }
 reusable=loaded&&failure==null&&result!="null"&&!result.Contains("\"error\"");
 }finally{
  w.DOMContentLoaded-=content;
  w.NavigationCompleted-=complete;
  w.WebResourceResponseReceived-=observe;
  if(page=="leftTicket")w.WebResourceResponseReceived-=capture;
 }
 }finally{Return(web,reusable);}
 }catch(Exception ex){failure="component:"+ex.GetType().Name;}
 if(IsDisposed)return;
 if(failure!=null||result=="null")result=json.Serialize(new {error=failure??(loaded?"timeout":"navigation")});
 SendRail(kind,id,page,result);
 if(kind!="part"&&page=="leftTicket"&&(failure=="http:429"||failure=="http:403"||result=="{\"error\":\"verify\"}")){
 SendRail(kind,id,"lcQuery",result);
 break;
 }
 }
 }finally{if(deep)deepInFlight--;else busy=false;}
 }
 const string reader=@"((lookup)=>{
const text=e=>e?.textContent.trim()||'',get=id=>document.getElementById(id)?.value
const direct=location.pathname.includes('leftTicket')
let table=document.getElementById(direct?'queryLeftTable':'middle_div_new_tbody')
const meta={from:get('fromStation'),to:get('toStation'),date:get(direct?'train_date':'train_start_date')}
const info=document.body?.innerText||''
if(/请完成.{0,8}验证|访问过于频繁|请进行安全验证|请输入验证码/.test(info))return {error:'verify'}
if(/系统繁忙|查询失败|系统维护|系统忙，请/.test(info))return {error:'service'}
if(/超出预售期|不在预售期|不在.*售票时间/.test(info))return {error:'sale'}
if((direct?/当前未找到从.{1,55}的列车/:/未查到从.{1,55}换乘一次的列车余票/).test(info))return {...meta,rows:[]}
if(!table)return null
let rows=[],pair
for(let tr of table.rows){
let c=tr.cells
if(!direct&&c.length===1){pair={summary:c[0].innerText.replace(/\s+/g,' '),legs:[]};continue}
if(c.length<11)continue
let [a,b]=Array.from(tr.querySelectorAll('.cdz strong'),text),[s,e]=Array.from(tr.querySelectorAll('.cds strong'),text),n=text(tr.querySelector('.train a')).split(/\s/)[0]
if(!n||!a||!b)continue
let leg={a,b,s,e,n,trainNo:direct?tr.id.match(/^ticket_([A-Za-z0-9]{12})_/)?.[1]:'',len:text(tr.querySelector('.ls strong')),seats:Array.from(c).slice(1,11).map(t=>t.innerText.trim().replace(/\s+/g,''))}
let raw=direct?lookup[tr.id+'|'+n+'|'+s]:(tr.querySelector('.lookup')?.getAttribute('onclick')||'').match(/'([\dA-Z]+)'\s*\)\s*;?\s*$/)?.[1]
if(direct&&raw){let fields=raw.split('|');raw=fields[0];leg.originDate=fields[1]||''}
leg.prices=Array(10).fill(null)
if(raw&&/^(?:[A-Z0-9]\d{9})+$/.test(raw)){
for(let chunk of raw.match(/.{10}/g)){
let price=Number(chunk.slice(1,6)),idx=Number(chunk.slice(6))>=3000?9:({'9':0,P:0,M:2,O:3,'6':4,'4':5,I:5,'3':6,J:6,'2':7,'1':8,W:9})[chunk[0]]
if(idx!==undefined&&price>0)leg.prices[idx]=Math.min(price,leg.prices[idx]??Infinity)
}}

if(direct)rows.push({legs:[leg]})
else if(pair){pair.legs.push(leg);if(pair.legs.length===2){rows.push(pair);pair=null}}
}
return rows.length?{...meta,rows}:table.querySelector('.train a')?{error:'format'}:null
})(PRICE_MAP)
";
 WebView2 view=new WebView2();
 [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [STAThread] static void Main(){SetProcessDPIAware(); Application.EnableVisualStyles();Application.Run(new ShanHai());}
 public ShanHai(){
 Text="山海行 · 路线规划与旅途应急"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
 StartPosition=FormStartPosition.CenterScreen;var screen=Screen.PrimaryScreen.WorkingArea;
 Size=new Size(Math.Min(1480,screen.Width-50),Math.Min(960,screen.Height-50));MinimumSize=new Size(800,600);
 view.Dock=DockStyle.Fill;Controls.Add(view);Shown+=Ready;
 }
 async void Ready(object sender,EventArgs e){
 try{
 string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShanHaiXing","Profile");
 var env=await CoreWebView2Environment.CreateAsync(null,path);
 await view.EnsureCoreWebView2Async(env);
 var core=view.CoreWebView2;
 var file=new Uri(Path.GetFullPath(Path.Combine(Application.StartupPath,"..","山海行.html")));
 core.Settings.AreDevToolsEnabled=false;
 core.NewWindowRequested+=(s,a)=>{a.Handled=true;Uri url;if(Uri.TryCreate(a.Uri,UriKind.Absolute,out url)&&url.Scheme=="https"&&(url.Host=="www.12306.cn"||url.Host=="kyfw.12306.cn"))Process.Start(new ProcessStartInfo(url.AbsoluteUri){UseShellExecute=true});};
 core.NavigationStarting+=(s,a)=>{if(new Uri(a.Uri)!=file)a.Cancel=true;};
 core.NavigationCompleted+=async(s,a)=>{if(!a.IsSuccess){MessageBox.Show("页面加载失败 "+a.WebErrorStatus);return;}if(await core.ExecuteScriptAsync("typeof showPage")!="\"function\"")Text="页面初始化失败";else Text="山海行 · 每日时刻表";};
 core.WebMessageReceived+=async(s,a)=>{if(new Uri(a.Source)!=file)return;var msg=a.TryGetWebMessageAsString();if(msg=="feed|ready"||msg=="feed|update"||msg=="feed|import"){await Refresh(msg.Substring(5));return;}if(msg.StartsWith("chase|")){await TrainLookup(msg);return;}if(msg.StartsWith("booking|")){OpenTicket(msg.Substring(8));return;}if(msg=="db|local"||msg=="db|demo")await SendNetwork(msg.Substring(3));else if(msg.StartsWith("map|"))await MapMessage(msg);else await Query(msg,env);};
 await core.AddScriptToExecuteOnDocumentCreatedAsync("if(window===top){window.shxTicketWindow=true;window.canChase=true;window.hasFeed=true;window.parallelRail=true}");
 core.Navigate(file.AbsoluteUri);
 }catch(WebView2RuntimeNotFoundException){
  MessageBox.Show("这台电脑缺少 Microsoft Edge WebView2 运行时。请安装微软官方的 WebView2 Runtime 后重新打开山海行。","山海行");Close();
 }catch(Exception ex){MessageBox.Show(ex.Message,"山海行");Close();}
 }
}





