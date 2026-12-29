using System;
using System.IO;
using System.Windows.Forms;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Net.Http;
partial class ShanHai {
 static string keyPath=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShanHaiXing","map.bin");
 static string MapKey(){
 if(File.Exists(keyPath))return Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(keyPath),null,DataProtectionScope.CurrentUser));
 return Environment.GetEnvironmentVariable("AMAP_WEB_KEY")??Environment.GetEnvironmentVariable("AMAP_KEY")??"";
 }
 void EditMap(){
 using(var f=new Form{Text="山海行 · 高德 Web 服务",Width=465,Height=205,StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false}){
 var t=new TextBox{Left=18,Top=70,Width=405,UseSystemPasswordChar=true};
 var ok=new Button{Text="保存",Left=340,Top=110,DialogResult=DialogResult.OK};
 f.Controls.AddRange(new Control[]{new Label{Left=18,Top=14,Width=410,Height=50,Text="请输入高德 Web 服务 Key（需要搜索 POI 和公交路径规划权限）。\r\n仅保存在本机，由当前 Windows 账户加密。取消可保留原设置。"},t,ok,new Button{Left=18,Top=110,Width=130,Text="清除本地 Key",Enabled=File.Exists(keyPath),DialogResult=DialogResult.No},new Button{Left=250,Top=110,Text="取消",DialogResult=DialogResult.Cancel}});
 f.AcceptButton=ok;
 for(;;){
 var x=f.ShowDialog(this);
 if(x==DialogResult.No)File.Delete(keyPath);
 if(x!=DialogResult.OK)return;
 if(!Regex.IsMatch(t.Text.Trim(),"^[a-zA-Z0-9]{32}$")){MessageBox.Show("请检查 32 位 Key。");continue;}
 File.WriteAllBytes(keyPath,ProtectedData.Protect(Encoding.UTF8.GetBytes(t.Text.Trim()),null,DataProtectionScope.CurrentUser));return;
 }}}
 static HttpClient http=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(10),MaxResponseContentBufferSize=4194304};
 static string MapUrl(string[] p){
 if(p.Length==5&&p[2]=="poi"&&Regex.IsMatch(p[3],@"^[\u3400-\u9fffA-Za-z0-9]{1,24}$")&&Regex.IsMatch(p[4],@"^[\u3400-\u9fffA-Za-z0-9]{1,24}$"))
 return "place/text?types=150200&citylimit=true&offset=20&city="+Uri.EscapeDataString(p[3])+"&keywords="+Uri.EscapeDataString(p[4]+"站");
 if(p.Length==8&&p[2]=="bus"&&Regex.IsMatch(p[3]+"|"+p[4]+"|"+p[5]+"|"+p[6]+"|"+p[7],@"^\d{2,4}(\|\d{1,3}\.\d{1,6},\d{1,2}\.\d{1,6}){2}\|\d{4}-\d\d-\d\d\|\d\d:\d\d$"))
 return "direction/transit/integrated?nightflag=1&city="+p[3]+"&origin="+p[4]+"&destination="+p[5]+"&date="+p[6]+"&time="+p[7];
 throw new ArgumentException();
 }
 async Task MapMessage(string msg){
 var p=msg.Split('|');if(p.Length<3||!Regex.IsMatch(p[1],@"^\d{1,9}$"))return;
 var js=new JavaScriptSerializer{MaxJsonLength=5000000};
 object data=null;string error=null;
 try{
 if(p[2]=="edit"){await Task.Yield();EditMap();}
 var key=MapKey();
 if(p[2]=="status"||p[2]=="edit")data=key.Length>0;
 else if(key.Length==0)error="请先配置高德 Key";
 else{
 var raw=await http.GetStringAsync("https://restapi.amap.com/v3/"+MapUrl(p)+"&key="+Uri.EscapeDataString(key));
 data=js.DeserializeObject(raw.Replace(key,"***"));
 }
 }catch(Exception){error="高德请求或配置失败，请检查网络及 Key 设置";}
 if(!IsDisposed&&view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsJson(js.Serialize(new{mapId=p[1],data,error}));
 }
}
