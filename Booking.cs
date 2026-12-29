using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Globalization;
using System.Windows.Forms;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

partial class ShanHai {
 internal TicketWindow ticket;
 void OpenTicket(string data){
  try{
   var parts=new JavaScriptSerializer{MaxJsonLength=12000}.Deserialize<TripPart[]>(data);
   if(parts==null||parts.Length<1||parts.Length>6)throw new Exception();
   foreach(var p in parts)p.Check();
   var t=new TicketWindow(parts);
   ticket=t;
   t.Show(this);
  }catch{MessageBox.Show(this,"请核对车次、乘车日期和起终站后再试。","山海行");}
 }
}
class TripPart {
 public string a{get;set;} public string b{get;set;} public string ca{get;set;} public string cb{get;set;}
 public string d{get;set;} public string n{get;set;} public string t{get;set;} public string seat{get;set;}
 public void Check(){
  DateTime day;
  if(!DateTime.TryParseExact(d,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out day)||
   !Regex.IsMatch(ca??"",@"\A[A-Z]{3}\z")||!Regex.IsMatch(cb??"",@"\A[A-Z]{3}\z")||ca==cb||
   !Regex.IsMatch(a??"",@"\A[\u3400-\u9fffA-Za-z0-9]{1,24}\z")||!Regex.IsMatch(b??"",@"\A[\u3400-\u9fffA-Za-z0-9]{1,24}\z")||
   !Regex.IsMatch(n??"",@"\A[A-Za-z0-9/ ]{1,70}\z")||!Regex.IsMatch(t??"",@"\A(?:[0-2]\d:[0-5]\d)?\z")||
   (seat??"").Length>36||Regex.IsMatch(seat??"","[\\x00-\\x1f]"))throw new Exception();
 }
 internal string Url(){return "https://kyfw.12306.cn/otn/leftTicket/init?linktypeid=dc&fs="+Uri.EscapeDataString(a)+","+ca+"&ts="+Uri.EscapeDataString(b)+","+cb+"&date="+d+"&flag=N,N,Y";}
}
class TicketWindow:Form {
 internal TripPart[] legs;
 internal WebView2[] tabs;
 internal Label status;
 internal Button[] picks;
 Panel panel;
 int current;
 string[] notes;
 readonly Color green=Color.FromArgb(17,88,70);
 public TicketWindow(TripPart[] parts){
  legs=parts;
  Text="山海行   /   12306 购票对照";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  StartPosition=FormStartPosition.CenterScreen;AutoScaleMode=AutoScaleMode.None;
  var bounds=Screen.PrimaryScreen.WorkingArea;
  Size=new Size(Math.Min(bounds.Width-24,1740),Math.Min(bounds.Height-24,1050));MinimumSize=new Size(760,550);
  Font=new Font("Microsoft YaHei UI",10);
  BackColor=Color.FromArgb(242,247,244);
  int u=TextRenderer.MeasureText("车",Font).Height;
  var sidebar=new Panel{Dock=DockStyle.Left,Width=14*u,AutoScroll=true};
  panel=new Panel{Dock=DockStyle.Fill,BackColor=Color.White};
  Controls.Add(panel);Controls.Add(sidebar);
  int left=u,w=12*u,y=u;
  sidebar.Controls.Add(new Label{Text="我的购票行程",ForeColor=green,Font=new Font(Font.FontFamily,14,FontStyle.Bold),Bounds=new Rectangle(left,y,w,2*u)});
  y+=2*u;
  picks=new Button[legs.Length];tabs=new WebView2[legs.Length];notes=new string[legs.Length];
  for(int i=0;i<legs.Length;i++){
   int index=i;var l=legs[i];
   if(i>0&&legs[i-1].b!=l.a){
    sidebar.Controls.Add(new Label{Text="异站接驳需另行安排",Bounds=new Rectangle(left,y,w,2*u),ForeColor=Color.SaddleBrown});y+=2*u;
   }
   var btn=new Button{Bounds=new Rectangle(left,y,w,5*u),TextAlign=ContentAlignment.MiddleLeft,FlatStyle=FlatStyle.Flat,Padding=new Padding(u/3),UseMnemonic=false};
   btn.FlatAppearance.BorderSize=0;
   btn.Text=(i+1)+"   "+l.n+"   "+l.seat+"\n"+l.a+" → "+l.b+"\n"+l.d+"   "+(l.t==""?"时刻待核":l.t);
   btn.Click+=(s,e)=>SelectLeg(index);
   sidebar.Controls.Add(btn);picks[i]=btn;y+=5*u+u/2;
  }
  status=new Label{Bounds=new Rectangle(left,y,w,4*u),ForeColor=green};
  sidebar.Controls.Add(status);y+=4*u;
  var browser=new Button{Text="在浏览器打开本段 ↗",Bounds=new Rectangle(left,y,w,2*u),BackColor=Color.White,FlatStyle=FlatStyle.Flat,ForeColor=green};
  browser.Click+=(s,e)=>{try{Process.Start(new ProcessStartInfo(legs[current].Url()){UseShellExecute=true});}catch{Note(current,"浏览器打开失败，请手动前往 12306。");}};
  sidebar.Controls.Add(browser);y+=3*u;
  sidebar.Controls.Add(new Label{Text="请先核对全程余票和接续时间，再逐段购票。\\n\\n席别和票价以官网为准。切换车次不会提交订单。".Replace("\\n","\n"),ForeColor=Color.DimGray,Bounds=new Rectangle(left,y,w,8*u)});
  Shown+=(s,e)=>SelectLeg(0);
 }
 void Note(int i,string text){notes[i]=text;if(i==current&&!IsDisposed)status.Text=text;}
 static bool Official(string url){
  Uri uri;return Uri.TryCreate(url,UriKind.Absolute,out uri)&&uri.Scheme=="https"&&uri.IsDefaultPort&&uri.UserInfo==""&&(uri.Host=="12306.cn"||uri.Host.EndsWith(".12306.cn",StringComparison.OrdinalIgnoreCase));
 }
 internal async void SelectLeg(int i){
  current=i;
  for(int j=0;j<legs.Length;j++){
   picks[j].BackColor=i==j?green:Color.White;picks[j].ForeColor=i==j?Color.White:green;
   if(tabs[j]!=null)tabs[j].Visible=i==j;
  }
  if(tabs[i]!=null){status.Text=notes[i];return;}
  Note(i,"正在打开 12306 官网…");
  try{
   var v=new WebView2{Dock=DockStyle.Fill};tabs[i]=v;panel.Controls.Add(v);v.BringToFront();
   var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShanHaiXing","TicketProfile");
   var env=await CoreWebView2Environment.CreateAsync(null,folder);
   if(IsDisposed)return;
   await v.EnsureCoreWebView2Async(env);
   if(IsDisposed)return;
   var c=v.CoreWebView2;
   c.Settings.IsWebMessageEnabled=false;c.Settings.AreDevToolsEnabled=false;c.Settings.IsPasswordAutosaveEnabled=false;c.Settings.IsGeneralAutofillEnabled=false;
   c.DownloadStarting+=(s,e)=>e.Cancel=true;
   c.NewWindowRequested+=(s,e)=>{e.Handled=true;if(Official(e.Uri))c.Navigate(e.Uri);else Note(i,"此链接需在系统浏览器中处理。");};
   c.NavigationStarting+=(s,e)=>{if(!Official(e.Uri)){e.Cancel=true;Note(i,"仅在窗口打开 12306 官网。其他流程请使用系统浏览器。");}};
   Action resize=()=>{if(!v.IsDisposed&&v.ClientSize.Width>0)v.ZoomFactor=Math.Max(.45,Math.Min(1.0,v.ClientSize.Width/(double)(1240*DeviceScale(v))));};
   v.Resize+=(s,e)=>resize();resize();
   c.NavigationCompleted+=async(s,e)=>{
    if(IsDisposed)return;
    if(!e.IsSuccess){Note(i,"官网加载未完成，可用浏览器打开本段。");return;}
    var uri=new Uri(c.Source);
    if(uri.Host!="kyfw.12306.cn"||uri.AbsolutePath!="/otn/leftTicket/init"){Note(i,"12306 官网 · 请自行核对并操作。");return;}
    string start=c.Source;
    try{
     for(int k=0;k<36;k++){
      if(IsDisposed||c.Source!=start)return;
      string result=await c.ExecuteScriptAsync(match.Replace("__PART__",new JavaScriptSerializer().Serialize(legs[i])));
      if(result=="true"){Note(i,"已标出 "+legs[i].n+"。请在官网核对日期、席别和余票。");return;}
      await System.Threading.Tasks.Task.Delay(500);
     }
     if(!IsDisposed&&c.Source==start)Note(i,"未定位到匹配车次，请核对日期、车站及官网结果。");
    }catch{if(!IsDisposed)Note(i,"请在官网手动核对车次。");}
   };
   c.Navigate(legs[i].Url());
  }catch{if(!IsDisposed)Note(i,"官网窗口未能打开，请用浏览器查询。");}
 }
 static double DeviceScale(Control v){using(var g=v.CreateGraphics())return g.DpiX/96.0;}
 const string match=@"(()=>{
 if(location.origin!=='https://kyfw.12306.cn'||location.pathname!=='/otn/leftTicket/init')return false;
 const p=__PART__,value=id=>document.getElementById(id)?.value;
 if(value('train_date')!==p.d||value('fromStation')!==p.ca||value('toStation')!==p.cb)return false;
 const names=p.n.split('/').map(n=>n.trim());
 for(const row of document.querySelectorAll('#queryLeftTable tr')){
  const n=row.querySelector('.train a')?.textContent.trim().split(/\s/)[0];
  const [a,b]=Array.from(row.querySelectorAll('.cdz strong'),x=>x.textContent.trim());
  const t=row.querySelector('.cds strong')?.textContent.trim();
  if(!names.includes(n)||a!==p.a||b!==p.b||p.t&&p.t!==t||!row.getClientRects().length)continue;
  row.style.outline='3px solid #008566';row.style.outlineOffset='-3px';
  row.scrollIntoView({block:'center'});return true
 }
 return false
})()";
}
