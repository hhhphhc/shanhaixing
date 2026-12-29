using System;
using System.IO;
using System.Text;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
class TestOrigin:HttpMessageHandler{
 public int github,mirror,downloads;
 public bool noGithub=true,noMirror,corrupt;
 public string source;
 public byte[] data;
 protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r,CancellationToken token){
  var u=r.RequestUri;
  byte[] body;
  if(u.Host=="mirror.invalid"){
   mirror++;
   if(noMirror)throw new HttpRequestException("blocked");
   var name=Path.GetFileName(u.AbsolutePath);
   body=File.ReadAllBytes(Path.Combine(source,name));
   if(name.EndsWith(".zip")){downloads++;if(corrupt)body[0]^=1;}
  }else{
   github++;
   if(noGithub)throw new HttpRequestException("offline");
   if(u.AbsoluteUri==ScheduleStore.Latest){
    var asset=new {name="output_gtfs.zip",digest="sha256:"+Timetable.Digest(data),browser_download_url="https://github.com/wensimehrp/chinese-railway-gtfs/releases/download/test/output_gtfs.zip"};
    body=Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(new {assets=new[]{asset}}));
   }else if(u.Host=="github.com")body=data;
   else throw new InvalidOperationException("unknown host");
  }
  return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new ByteArrayContent(body)});
 }
}
class DistributionTest {
 static void Pass(bool ok,string test){if(!ok)throw new Exception(test); Console.WriteLine("PASS "+test);}
 static void Fail(Action action){try{action();}catch(InvalidDataException){return;}throw new Exception("expected failure");}
 static void Check(ScheduleStore s){s.Check().GetAwaiter().GetResult();}
 static void Main(string[] args){
  string older=args[0],mirror=args[1],root=Path.Combine(Path.GetTempPath(),"shx-"+Guid.NewGuid().ToString("N"));
  var cfg=Path.Combine(root,"starter");Directory.CreateDirectory(cfg);
  var earlier=File.ReadAllBytes(older);
  File.WriteAllBytes(Path.Combine(cfg,"output_gtfs.zip"),earlier);
  File.WriteAllText(Path.Combine(cfg,"sha256.txt"),Timetable.Digest(earlier));
  File.WriteAllText(Path.Combine(cfg,"mirror.txt"),"https://mirror.invalid/rail/");
  var meta=new JavaScriptSerializer().Deserialize<System.Collections.Generic.Dictionary<string,string>>(File.ReadAllText(Path.Combine(mirror,"latest.json")));
  var origin=new TestOrigin{source=mirror,data=File.ReadAllBytes(Path.Combine(mirror,meta["sha256"]+".zip")),noMirror=true};
  var http=new HttpClient(origin);
  var folder=Path.Combine(root,"cache");
  var s=new ScheduleStore(folder,cfg,http);
  s.Load();var before=s.Active.Hash;
  Pass(before==Timetable.Digest(earlier)&&String.CompareOrdinal(s.Active.Version,meta["version"])<0,"cold start "+s.Active.Version);
  Fail(()=>Check(s));Pass(s.Active.Hash==before&&s.Last==default(DateTime),"both offline, starter retained");
  origin.github=0;origin.noMirror=false;
  Check(s);Pass(s.Active.Hash==meta["sha256"]&&origin.github==0&&origin.downloads==1,"mirror-only upgrade "+s.Active.Version);
  Check(s);Pass(origin.downloads==1,"same version no re-download");
  s=new ScheduleStore(folder,cfg,http);s.Load();
  Pass(s.Active.Hash==meta["sha256"]&&s.Last!=default(DateTime),"cache restart");
  origin.noMirror=true;Fail(()=>Check(s));Pass(s.Active.Hash==meta["sha256"],"failed update retains cache");
  Fail(()=>s.Import(older));Pass(s.Active.Hash==meta["sha256"],"downgrade rejected");
  s=new ScheduleStore(Path.Combine(root,"new"),cfg,http);s.Load();
  origin.noMirror=false;origin.corrupt=true;Fail(()=>Check(s));Pass(s.Active.Hash==before,"bad digest rejected");
  origin.noGithub=false;Check(s);Pass(s.Active.Hash==meta["sha256"]&&s.Status.Contains("GitHub"),"GitHub fallback");
  var manual=Path.Combine(root,"manual");
  s=new ScheduleStore(manual,cfg,http);s.Load();s.Import(older);
  s.Import(Path.Combine(mirror,meta["sha256"]+".zip"));Pass(s.Active.Hash==meta["sha256"],"manual import");
  File.WriteAllBytes(Path.Combine(manual,"current.zip"),new byte[3]);s.Load();
  Pass(s.Active.Hash==before&&s.Status.Contains("上一版"),"previous fallback");
  File.WriteAllBytes(Path.Combine(manual,"previous.zip"),new byte[3]);s.Load();
  Pass(s.Active.Hash==before&&s.Status.Contains("内置"),"starter fallback");
  File.WriteAllText(Path.Combine(cfg,"mirror.txt"),"http://invalid.example");
  File.WriteAllText(Path.Combine(cfg,"sha256.txt"),"invalid");
  s=new ScheduleStore(Path.Combine(root,"none"),cfg,http);s.Load();
  Pass(s.Active==null&&s.Source.Contains("无效"),"reject HTTP and invalid seed");
 }
}
