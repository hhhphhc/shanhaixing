using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
partial class ShanHai {
 const string dll="winsqlite3.dll";
 [DllImport(dll,CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_open_v2(byte[] path,out IntPtr db,int flags,IntPtr vfs);
 [DllImport(dll,CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_close(IntPtr db);
 [DllImport(dll,CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_prepare_v2(IntPtr db,string sql,int len,out IntPtr cmd,IntPtr tail);
 [DllImport(dll,CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_step(IntPtr cmd);
 [DllImport(dll,CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_finalize(IntPtr cmd);
 [DllImport(dll,CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_column_count(IntPtr cmd);
 [DllImport(dll,CallingConvention=CallingConvention.Cdecl)] static extern IntPtr sqlite3_column_text16(IntPtr cmd,int col);
 static List<string[]> Rows(IntPtr db,string sql){
 IntPtr cmd;
 if(sqlite3_prepare_v2(db,sql,-1,out cmd,IntPtr.Zero)!=0)throw new InvalidDataException();
 try{
 var list=new List<string[]>();int status;
 while((status=sqlite3_step(cmd))==100){
 var row=new string[sqlite3_column_count(cmd)];
 for(int i=0;i<row.Length;i++)row[i]=Marshal.PtrToStringUni(sqlite3_column_text16(cmd,i));
 list.Add(row);
 }
 if(status!=101)throw new InvalidDataException();
 return list;
 }finally{sqlite3_finalize(cmd);}
 }
 public static string LoadNetwork(string kind,string dir){
 if(kind!="demo"&&kind!="local")throw new ArgumentException();
 IntPtr db;
 int code=sqlite3_open_v2(System.Text.Encoding.UTF8.GetBytes(Path.Combine(dir,kind+".sqlite")+"\0"),out db,1,IntPtr.Zero);
 try{
 if(code!=0)throw new IOException();
 Rows(db,"begin");
 var meta=Rows(db,"select kind,label from metadata where version=1");
 if(meta.Count!=1||meta[0][0]!=kind||Rows(db,"pragma foreign_key_check").Count!=0)throw new InvalidDataException();
 var metro=Rows(db,"select name from sqlite_master where type='table' and name='metro_paths'").Count>0?Rows(db,"select line,relation,stop from metro_paths order by relation,seq"):new List<string[]>();
 bool ready=Rows(db,"select name from sqlite_master where type='table' and name='metro_times'").Count>0;
 var empty=new List<string[]>();
 var data=new{times=ready?Rows(db,"select line,stop,dir,days,first,last,times from metro_times"):empty,
 meters=ready?Rows(db,"select a,b,meters from metro_meters"):empty,
 tariffs=ready?Rows(db,"select city,base,bounds,inc from metro_tariff"):empty,metro,kind,label=meta[0][1],stops=Rows(db,"select id,city,name,buffer from stops order by rowid"),
 lines=Rows(db,"select id,name,mode from lines"),
 services=Rows(db,"select id,line,first,last,headway,days,since,until,fare from services"),
 calls=Rows(db,"select service,seq,stop,arr,dep from calls order by service,seq"),
 walks=Rows(db,"select a,b,mins from walks"),fares=Rows(db,"select service,i,j,price from fares"),
 exceptions=Rows(db,"select service,day,active from exceptions")};
 return new JavaScriptSerializer{MaxJsonLength=67108864}.Serialize(new{network=data});
 }finally{if(db!=IntPtr.Zero)sqlite3_close(db);}
 }
 async Task SendNetwork(string kind){
 string result;
 try{var dir=Path.Combine(ApplicationPath(),"交通库");result=await Task.Run(()=>LoadNetwork(kind,dir));}
 catch{result="{\"network\":{\"error\":true}}";}
 if(!IsDisposed&&view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsJson(result);
 }
 static string ApplicationPath(){return Path.GetFullPath(Path.Combine(System.Windows.Forms.Application.StartupPath,".."));}
}
