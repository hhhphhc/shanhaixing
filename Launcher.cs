using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Reflection;
using System.Diagnostics;
using System.Windows.Forms;
class Launcher {
 static bool Matches(string dir,Dictionary<string,byte[]> files){
  if(!Directory.Exists(dir))return false;
  foreach(var pair in files){
   var path=Path.Combine(dir,pair.Key);
   if(!File.Exists(path)||new FileInfo(path).Length!=pair.Value.Length||!File.ReadAllBytes(path).SequenceEqual(pair.Value))return false;
  }
  return true;
 }
 [STAThread] static int Main(string[] args){
  try{
   string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShanHaiXing","Desktop");
   var files=new Dictionary<string,byte[]>(StringComparer.OrdinalIgnoreCase);
   string id;
   using(var data=Assembly.GetExecutingAssembly().GetManifestResourceStream("app.zip")){
    using(var sha=SHA256.Create())id=BitConverter.ToString(sha.ComputeHash(data)).Replace("-","").Substring(0,24);
    data.Position=0;
    using(var zip=new ZipArchive(data,ZipArchiveMode.Read,false,Encoding.UTF8)){
     foreach(var e in zip.Entries){
      if(e.Name=="")continue;
      string name=e.FullName.Replace('/','\\');
      if(Path.IsPathRooted(name)||name.Contains(":")||name.Split('\\').Any(n=>n==".."||n=="."||n==""))throw new InvalidDataException();
      using(var stream=e.Open())using(var m=new MemoryStream()){stream.CopyTo(m);files.Add(name,m.ToArray());}
     }
    }
   }
   string root=Path.Combine(home,id);
   if(Directory.Exists(root)&&!Matches(root,files)){
    root=Directory.GetDirectories(home,id+"-*").FirstOrDefault(x=>Matches(x,files))??root;
   }
   if(!Matches(root,files)){
    Directory.CreateDirectory(home);
    string stage=Path.Combine(home,id+"-"+Guid.NewGuid().ToString("N"));
    Directory.CreateDirectory(stage);
    foreach(var pair in files){
     var path=Path.Combine(stage,pair.Key);
     Directory.CreateDirectory(Path.GetDirectoryName(path));File.WriteAllBytes(path,pair.Value);
    }
    if(!Directory.Exists(root)){
     try{Directory.Move(stage,root);}catch(IOException){root=stage;}
    }else root=stage;
   }
   if(!Matches(root,files))throw new IOException("应用文件不完整");
   if(args.Length==1&&args[0]=="--verify")return 0;
   string app=Path.Combine(root,"山海行桌面版","山海行追车版.exe");
   Process.Start(new ProcessStartInfo(app){WorkingDirectory=Path.GetDirectoryName(app),UseShellExecute=false});
   return 0;
  }catch(Exception e){
   MessageBox.Show("无法启动山海行。请确认本机有可写空间，并重新获取完整文件。\n"+e.Message,"山海行");return 1;
  }
 }
}
