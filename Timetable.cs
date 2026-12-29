using System;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Linq;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Security.Cryptography;
using System.Net;
using System.Net.Http;
using System.Threading.Tasks;

sealed class Timetable {
 internal string Version,Hash,Json;
 internal int Count,Stations,Calls,Skipped;
 internal static string Digest(byte[] data){
  using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(data)).Replace("-","").ToLowerInvariant();
 }
 static void Require(bool ok,string message){if(!ok)throw new InvalidDataException(message);}
 static IEnumerable<string[]> Csv(ZipArchive zip,string name,string fields){
  var file=zip.GetEntry(name+".txt");
  Require(file!=null&&file.Length>0&&file.Length<24000000,"缺少数据或文件过大 "+name);
  using(var r=new StreamReader(file.Open(),new UTF8Encoding(false,true))){
   var h=r.ReadLine().Split(',');
   int[] map=fields.Split(',').Select(k=>Array.IndexOf(h,k)).ToArray();
   Require(!map.Contains(-1),"字段不匹配 "+name);
   int n=0;string line;
   while((line=r.ReadLine())!=null){
    Require(++n<=300000&&line.Length<1200,"记录过多或过长");
    var v=line.Split(',');
    Require(v.Length==h.Length,"不支持的 CSV 格式 "+name);
    var cols=new string[map.Length];
    for(int i=0;i<map.Length;i++)cols[i]=v[map[i]];
    yield return cols;
   }
  }
 }
 static DateTime Day(string value){
  return DateTime.ParseExact(value,"yyyyMMdd",CultureInfo.InvariantCulture);
 }
 static int Minute(string t){
  if(t.Length!=8||t[2]!=':'||t[5]!=':'||t[6]!='0'||t[7]!='0')return -1;
  int n=0;
  foreach(int i in new[]{0,1,3,4}){
   if(t[i]<'0'||t[i]>'9')return -1;
   n=n*10+t[i]-'0';
  }
  return n%100>=60?-1:n/100*60+n%100;
 }
 class Trip {
  internal string id,route,service;
  internal int last=-1,n;
  internal bool bad,structural;
  internal int valid=0;
  internal StringBuilder part=new StringBuilder();
  internal List<string> parts=new List<string>();
  internal void Cut(){
   if(valid>=2)parts.Add(part.ToString());
   part.Clear();valid=0;
  }
  internal StringBuilder times=new StringBuilder();
 }
 internal static Timetable Parse(byte[] data){
  Require(data.Length<12000000,"压缩包过大");
  using(var stream=new MemoryStream(data))
  using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
   Require(zip.Entries.Count<50&&zip.Entries.Sum(x=>x.Length)<48000000&&zip.Entries.Select(x=>x.FullName).Distinct().Count()==zip.Entries.Count,"压缩包目录异常");
   var version=Csv(zip,"feed_info","feed_version").Single()[0];
   var stamp=Day(version);
   Require(stamp<=DateTime.UtcNow.AddHours(8).Date.AddDays(1),"版本日期异常");
   var stations=new Dictionary<string,int>();
   var names=new List<string[]>();
   var stationCode=new Regex(@"^[A-Z]{3}/?$");
   var stationName=new Regex(@"^[\u3400-\u9fffA-Za-z0-9]{1,24}$");
   foreach(var r in Csv(zip,"stops","stop_id,stop_name")){
    Require(stationCode.IsMatch(r[0])&&stationName.IsMatch(r[1]),"车站格式异常");
    stations.Add(r[0],names.Count);names.Add(r);
   }
   Require(names.Count>=2600&&names.Count<=8000,"车站覆盖异常");
   var cal=new Dictionary<string,List<string>>();
   foreach(var r in Csv(zip,"calendar_dates","service_id,date,exception_type")){
    Require(r[2]=="1"&&Regex.IsMatch(r[0],@"^S[0-9]{1,8}$")&&Math.Abs((Day(r[1])-stamp).TotalDays)<=185,"运行日历不兼容");
    if(!cal.ContainsKey(r[0]))cal.Add(r[0],new List<string>());
    cal[r[0]].Add(r[1]);
   }
   foreach(var d in cal.Values)Require(d.Count<=190&&d.Count==d.Distinct().Count(),"日历重复或跨度异常");
   var trips=new Dictionary<string,Trip>();
   var no=new Regex(@"^[A-Za-z0-9]{12}$");
   var route=new Regex(@"^[A-Z]?[0-9]{1,6}(/[A-Z]?[0-9]{1,6}){0,5}$");
   foreach(var r in Csv(zip,"trips","trip_id,route_id,service_id")){
    Require(no.IsMatch(r[0])&&route.IsMatch(r[1])&&cal.ContainsKey(r[2]),"列车或日历标识异常");
    trips.Add(r[0],new Trip{id=r[0],route=r[1],service=r[2]});
   }
   Require(trips.Count>=8500&&trips.Count<=35000,"列车覆盖异常");
   foreach(var r in Csv(zip,"stop_times","trip_id,stop_id,arrival_time,departure_time,stop_sequence")){
    Trip t=trips[r[0]];
    int a=Minute(r[2]),d=Minute(r[3]);
    if(int.Parse(r[4])!=t.n+1||t.n>=250||t.n==0&&d>=1440)t.structural=t.bad=true;
    if(a<0||d<a||d-a>720){t.bad=true;t.Cut();}
    else{
     if(t.valid>0&&a<t.last){t.bad=true;t.Cut();}
     t.part.Append(',').Append(stations[r[1]]).Append(',').Append(a).Append(',').Append(d);
     t.valid++;
    }
    t.times.Append(',').Append(stations[r[1]]).Append(',').Append(a).Append(',').Append(d);
    t.n++;t.last=d;
   }
   var counts=new Dictionary<string,int>();
   var result=new Timetable{Version=version,Stations=stations.Count,Hash=Digest(data)};
   var j=new JavaScriptSerializer{MaxJsonLength=12000000};
   var b=new StringBuilder(2600000);
   b.Append("{\"version\":\"").Append(version).Append("\",\"stations\":").Append(j.Serialize(names)).Append(",\"calendar\":").Append(j.Serialize(cal)).Append(",\"trips\":[");
   foreach(var t in trips.Values){
    if(t.bad||t.n<2){result.Skipped++;continue;}
    foreach(var d in cal[t.service])counts[d]=counts.ContainsKey(d)?counts[d]+1:1;
    if(result.Count++>0)b.Append(',');
    result.Calls+=t.n;
    b.Append("[\"").Append(t.id).Append("\",\"").Append(t.route).Append("\",\"").Append(t.service).Append('"').Append(t.times).Append(']');
   }
   Require(result.Skipped*20<trips.Count&&result.Calls>=80000,"缺失或异常行程过多");
   for(int i=0;i<7;i++){
    string d=stamp.AddDays(i).ToString("yyyyMMdd",CultureInfo.InvariantCulture);
    Require(counts.ContainsKey(d)&&counts[d]>=8000,"近期运行日历覆盖不足");
   }
   // Keep valid islands out of the through-service catalog. Never infer
   // stop times at a broken boundary, or join the two sides as one ride.
   b.Append("],\"fragments\":[");
   int fragments=0;
   foreach(var t in trips.Values){
    if(!t.bad||t.structural)continue;
    t.Cut();
    foreach(string part in t.parts){
     if(fragments++>0)b.Append(',');
     b.Append("[\"").Append(t.id).Append("\",\"").Append(t.route).Append("\",\"").Append(t.service).Append('"').Append(part).Append(']');
    }
   }
   result.Json=b.Append("],\"calls\":").Append(result.Calls).Append(",\"skipped\":").Append(result.Skipped).Append('}').ToString();
   return result;
  }
 }
}
