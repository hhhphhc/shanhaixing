using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Globalization;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;

sealed class ScheduleStore {
 internal const string Latest="https://api.github.com/repos/wensimehrp/chinese-railway-gtfs/releases/latest";
 const string Prefix="https://github.com/wensimehrp/chinese-railway-gtfs/releases/download/";
 readonly string dir;
 string Current {get{return Path.Combine(dir,"current.zip");}}
 string Previous {get{return Path.Combine(dir,"previous.zip");}}
 string State {get{return Path.Combine(dir,"checked.txt");}}
 internal Timetable Active;
 internal DateTime Last;
 internal string Status;
 internal static DateTime Now{get{return DateTime.UtcNow.AddHours(8);}}
 readonly string bundle;
 readonly HttpClient transport;
 readonly string mirror;
 readonly bool badConfig;
 internal string Source {
  get {return badConfig?"镜像配置无效，使用 GitHub":mirror==null?"未配置国内镜像 · 使用 GitHub 更新":"更新顺序：国内镜像 "+new Uri(mirror).Host+" → GitHub";}
 }
 internal ScheduleStore(string root,string folder=null,HttpClient client=null){
  dir=root;bundle=folder;transport=client??Net;
  if(folder==null)return;
  try{
   var file=Path.Combine(folder,"mirror.txt");
   if(!File.Exists(file))return;
   var value=File.ReadAllText(file).Trim();
   if(value.Length==0)return;
   Uri u;
   if(value.Length>1024||!Uri.TryCreate(value,UriKind.Absolute,out u)||u.Scheme!="https"||u.UserInfo!=""||u.Query!=""||u.Fragment!=""){badConfig=true;return;}
   mirror=u.AbsoluteUri.TrimEnd('/')+"/";
  }catch(IOException){badConfig=true;}catch(UnauthorizedAccessException){badConfig=true;}
 }
 internal static bool Due(DateTime now,DateTime last,string version){
  if(last.Date!=now.Date||last>now)return true;
  return String.CompareOrdinal(version,now.ToString("yyyyMMdd",CultureInfo.InvariantCulture))<0&&now.Hour>=14&&(now-last).TotalHours>=3;
 }
 static byte[] ReadFile(string file){
  using(var f=File.OpenRead(file)){
   if(f.Length>12000000)throw new InvalidDataException("文件超过 12 MB");
   using(var reader=new BinaryReader(f))return reader.ReadBytes((int)f.Length);
  }
 }
 static void Write(string path,byte[] bytes,string backup){
  var tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
  try{
   using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(bytes,0,bytes.Length);f.Flush(true);}
   if(File.Exists(path))File.Replace(tmp,path,backup);else File.Move(tmp,path);
  }finally{if(File.Exists(tmp))File.Delete(tmp);}
 }
 internal void Load(){
  Active=null;Last=default(DateTime);
  Status="尚无本地同步库，可检查更新或导入可信的 output_gtfs.zip";
  bool fromCurrent=false;
  foreach(var file in new[]{Current,Previous}){
   if(!File.Exists(file))continue;
   try{Active=Timetable.Parse(ReadFile(file));}
   catch(Exception){Status="本地同步库不可用";continue;}
   fromCurrent=file==Current;
   Status=fromCurrent?"已读取本地同步库":"主库损坏或缺失，已读取上一版";
   break;
  }
  if(bundle!=null){
   try{
    var hash=File.ReadAllText(Path.Combine(bundle,"sha256.txt")).Trim();
    if(Active==null||Active.Hash!=hash){
     byte[] bytes=ReadFile(Path.Combine(bundle,"output_gtfs.zip"));
     if(Timetable.Digest(bytes)!=hash)throw new InvalidDataException();
     var starter=Timetable.Parse(bytes);
     if(Active==null||string.CompareOrdinal(starter.Version,Active.Version)>0){
      Active=starter;fromCurrent=false;Status="已加载内置时刻表，可离线查时刻";
     }
    }
   }catch(Exception){Status+=" · 内置库缺失或未通过校验";}
  }
  if(fromCurrent&&File.Exists(State)){
   try{
    var fields=File.ReadAllLines(State);
    if(fields.Length==3&&fields[0]==Active.Hash&&fields[2]==(mirror??"github"))Last=new DateTime(long.Parse(fields[1]));
   }catch(Exception){Last=default(DateTime);}
  }
 }
 static HttpClient Client(){
  ServicePointManager.SecurityProtocol|=SecurityProtocolType.Tls12;
  var c=new HttpClient(new HttpClientHandler{UseCookies=false,MaxAutomaticRedirections=4,AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate});
  c.DefaultRequestHeaders.UserAgent.ParseAdd("ShanHaiXing/1.0.1234");
  c.Timeout=TimeSpan.FromSeconds(15);c.MaxResponseContentBufferSize=12000000;
  return c;
 }
 internal static readonly HttpClient Net=Client();
 internal void Install(byte[] bytes,string hash,string version=null){
  if(hash!=null&&Timetable.Digest(bytes)!=hash)throw new InvalidDataException("下载校验不符");
  Timetable candidate=Timetable.Parse(bytes);
  if(version!=null&&candidate.Version!=version)throw new InvalidDataException("镜像版本与压缩包不符");
  Directory.CreateDirectory(dir);
  using(var guard=File.Open(Path.Combine(dir,"write.lock"),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
   Timetable current=null;
   if(File.Exists(Current)){
    try{var existing=ReadFile(Current);current=Active!=null&&Active.Hash==Timetable.Digest(existing)?Active:Timetable.Parse(existing);}
    catch(InvalidDataException){}catch(FormatException){}catch(ArgumentException){}catch(KeyNotFoundException){}catch(InvalidOperationException){}
   }
   foreach(var prior in new[]{current,Active})if(prior!=null){
    if(string.CompareOrdinal(candidate.Version,prior.Version)<0)throw new InvalidDataException("版本较旧，已阻止降级");
    if(candidate.Count<prior.Count*.8||candidate.Calls<prior.Calls*.8||candidate.Stations<prior.Stations*.9)throw new InvalidDataException("覆盖大幅下降，已保留原库");
   }
   if(current==null||current.Hash!=candidate.Hash)Write(Current,bytes,current==null?null:Previous);
   Active=candidate;
   Status=hash==null?"已导入本机文件，未验证发布方哈希":"已同步并校验铁路时刻表";
  }
 }
 internal void Import(string file){Install(ReadFile(file),null);}
 internal async Task Github(){
  var raw=await transport.GetStringAsync(Latest).ConfigureAwait(false);
  var doc=(Dictionary<string,object>)new JavaScriptSerializer().DeserializeObject(raw);
  var asset=((object[])doc["assets"]).Cast<Dictionary<string,object>>().Single(x=>(string)x["name"]=="output_gtfs.zip");
  string url=(string)asset["browser_download_url"],digest=(string)asset["digest"];
  if(!url.StartsWith(Prefix,StringComparison.Ordinal)||!url.EndsWith("/output_gtfs.zip")||!System.Text.RegularExpressions.Regex.IsMatch(digest??"","^sha256:[a-f0-9]{64}$"))throw new InvalidDataException("发布信息或校验值异常");
  string hash=digest.Substring(7);
  await Fetch(url,hash,null).ConfigureAwait(false);
 }
 static bool MatchesFile(string path,string hash){
  try{return File.Exists(path)&&Timetable.Digest(ReadFile(path))==hash;}catch(Exception){return false;}
 }
 async Task Fetch(string url,string hash,string version){
  if(Active!=null&&Active.Hash==hash){
   if(version!=null&&Active.Version!=version)throw new InvalidDataException("版本不符");
   if(!MatchesFile(Current,hash)){
    var file=new[]{Previous,bundle==null?null:Path.Combine(bundle,"output_gtfs.zip")}.FirstOrDefault(p=>MatchesFile(p,hash));
    if(file!=null)Install(ReadFile(file),hash,version);
    else Install(await transport.GetByteArrayAsync(url).ConfigureAwait(false),hash,version);
   }
   Status="已是该源最新版本";
  }else Install(await transport.GetByteArrayAsync(url).ConfigureAwait(false),hash,version);
 }
 async Task Mirror(){
  var raw=await transport.GetStringAsync(mirror+"latest.json").ConfigureAwait(false);
  if(raw.Length>4096)throw new InvalidDataException("镜像清单过大");
  var doc=(Dictionary<string,object>)new JavaScriptSerializer().DeserializeObject(raw);
  var hash=(string)doc["sha256"];var version=(string)doc["version"];
  if(!System.Text.RegularExpressions.Regex.IsMatch(hash??"",@"\A[a-f0-9]{64}\z")||
     !System.Text.RegularExpressions.Regex.IsMatch(version??"",@"\A[0-9]{8}\z"))throw new InvalidDataException("镜像清单异常");
  if(Active!=null&&String.CompareOrdinal(version,Active.Version)<0)throw new InvalidDataException("镜像版本较旧");
  await Fetch(mirror+hash+".zip",hash,version).ConfigureAwait(false);
 }
 internal async Task Check(){
  bool useGithub=true;
  bool mirrorLoaded=false;
  if(mirror!=null){
   try{
    await Mirror().ConfigureAwait(false);
    mirrorLoaded=true;
    Status="国内镜像 · "+Status;
    useGithub=string.CompareOrdinal(Active.Version,Now.AddDays(-1).ToString("yyyyMMdd",CultureInfo.InvariantCulture))<0;
   }catch(Exception){useGithub=true;}
  }
  if(useGithub){
   try{await Github().ConfigureAwait(false);}
   catch(Exception e){
    if(mirrorLoaded)throw new InvalidDataException("已加载镜像时刻表，版本较早，GitHub 未能取得更新",e);
    throw new InvalidDataException((mirror==null?"GitHub 更新未完成":"国内镜像和 GitHub 均未提供可用的新版本")+(e is InvalidDataException?" · "+e.Message:""),e);
   }
   Status=(mirror==null?"GitHub · ":"已回退 GitHub · ")+Status;
  }
  var stamp=Now;
  Write(State,System.Text.Encoding.ASCII.GetBytes(Active.Hash+"\n"+stamp.Ticks+"\n"+(mirror??"github")),null);
  Last=stamp;
 }
}
