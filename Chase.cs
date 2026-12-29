using System;
using System.Text.RegularExpressions;
using System.Net;
using System.Net.Http;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Globalization;
partial class ShanHai {
 static readonly HttpClient railHttp=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate}){Timeout=TimeSpan.FromSeconds(9),MaxResponseContentBufferSize=2000000};
 async Task<object> TimetableGet(string url){
  using(var result=await railHttp.GetAsync(url)){
   if(result.StatusCode!=HttpStatusCode.OK)throw new Exception();
   var raw=await result.Content.ReadAsStringAsync();
   var doc=new JavaScriptSerializer().DeserializeObject(raw) as Dictionary<string,object>;
   if(doc==null||!object.Equals(doc["status"],true))throw new Exception();
   return doc["data"];
  }
 }
 async Task TrainLookup(string msg){
  ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;var m=Regex.Match(msg,@"\Achase\|(\d{1,10})\|([A-Z]?\d{1,6})\|(\d{4}-\d{2}-\d{2})\z");
  if(!m.Success)return;
  string id=m.Groups[1].Value,n=m.Groups[2].Value,d=m.Groups[3].Value;
  object response=new {chase=id,error=true};
  try{
   DateTime when=DateTime.ParseExact(d,"yyyy-MM-dd",CultureInfo.InvariantCulture);
   var ds=when.ToString("yyyyMMdd",CultureInfo.InvariantCulture);
   var rows=await TimetableGet("https://search.12306.cn/search/v1/train/search?keyword="+n+"&date="+ds) as object[];
   response=new {chase=id,empty=true};
   if(rows!=null)foreach(Dictionary<string,object> r in rows){
    if((string)r["station_train_code"]!=n||(string)r["date"]!=ds)continue;
    var no=(string)r["train_no"];
    if(!Regex.IsMatch(no,@"\A[A-Za-z0-9]{12}\z"))continue;
    var body=await TimetableGet("https://kyfw.12306.cn/otn/queryTrainInfo/query?leftTicketDTO.train_no="+no+"&leftTicketDTO.train_date="+d+"&rand_code=") as Dictionary<string,object>;
    var calls=body["data"] as object[];
    if(calls==null||calls.Length<2||calls.Length>250)break;
    var list=new List<object>();
    foreach(Dictionary<string,object> row in calls)
     list.Add(new object[]{row["station_name"],row["arrive_time"],row["start_time"],row["arrive_day_diff"],row["station_train_code"],row["station_no"]});
    response=new {chase=id,day=d,origin=r["from_station"],destination=r["to_station"],calls=list};break;
   }
  }catch{response=new {chase=id,error=true};}
  if(!IsDisposed&&view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(response));
 }
}




