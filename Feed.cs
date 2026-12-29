using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
partial class ShanHai{
 readonly ScheduleStore schedules=new ScheduleStore(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShanHaiXing","Timetable-v1"),Path.GetFullPath(Path.Combine(Application.StartupPath,"..","时刻表")));
 readonly Timer poll=new Timer{Interval=15*60000};
 bool checking,loaded;
 DateTime retry;
 string displayed;
 void Tell(string text,bool working){
  if(IsDisposed||view.CoreWebView2==null)return;
  var active=schedules.Active;
  var json=new JavaScriptSerializer().Serialize(new {sync=true,note=text,distribution=schedules.Source,working=working,last=schedules.Last==default(DateTime)?"":schedules.Last.ToString("yyyy-MM-dd HH:mm")});
  if(active!=null&&displayed!=active.Hash){
   json=json.Substring(0,json.Length-1)+",\"data\":"+active.Json+"}";
   displayed=active.Hash;
  }
  view.CoreWebView2.PostWebMessageAsJson(json);
 }
 async Task Refresh(string action){
  if(checking||IsDisposed)return;
  if(action=="tick"&&(ScheduleStore.Now<retry||!ScheduleStore.Due(ScheduleStore.Now,schedules.Last,schedules.Active==null?"":schedules.Active.Version)))return;
  checking=true;
  try{
   if(!loaded){
    await Task.Run(()=>schedules.Load());
    loaded=true;poll.Tick+=async(s,e)=>await Refresh("tick");poll.Start();
    FormClosed+=(s,e)=>poll.Dispose();
   }
   if(action=="ready"){
    displayed=null;
    Tell(schedules.Status,false);
    if(!ScheduleStore.Due(ScheduleStore.Now,schedules.Last,schedules.Active==null?"":schedules.Active.Version))return;
   }
   if(action=="import"){
    using(var picker=new OpenFileDialog{Filter="铁路时刻表 ZIP|*.zip",Title="导入可信的 output_gtfs.zip",RestoreDirectory=true}){
     if(picker.ShowDialog(this)!=DialogResult.OK)return;
     string file=picker.FileName;
     Tell("正在校验导入文件…",true);
     await Task.Run(()=>schedules.Import(file));
    }
   }else{
    Tell("正在检查最新铁路时刻表…",true);
    await Task.Run(()=>schedules.Check());
   }
   retry=DateTime.MinValue;
   Tell(schedules.Status,false);
  }catch(Exception ex){
   var reason=ex is InvalidDataException?ex.Message:ex is TaskCanceledException?"连接超时":ex is System.Net.Http.HttpRequestException?"暂时无法连接时刻表数据源":ex is IOException||ex is UnauthorizedAccessException?"文件被占用或无法读写":"文件格式或服务异常";
   if(action!="import")retry=ScheduleStore.Now.AddMinutes(45);
   Tell(reason+(schedules.Active==null?"。暂无可用同步库，可用「导入 ZIP」载入可信时刻表。":"，继续使用已加载时刻表，请核对日期范围。")+(action=="import"?"":"运行期间稍后自动重试。"),false);
  }finally{checking=false;}
 }
}


