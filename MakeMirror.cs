using System;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;
class MakeMirror {
 static void Main(string[] args) {
  if(args.Length!=2)throw new ArgumentException("MakeMirror cache output");
  string root=Path.GetFullPath(args[0]),target=Path.GetFullPath(args[1]);
  var s=new ScheduleStore(root);
  s.Load();s.Github().GetAwaiter().GetResult();
  var data=File.ReadAllBytes(Path.Combine(root,"current.zip"));
  if(Timetable.Digest(data)!=s.Active.Hash)throw new InvalidDataException("cache changed");
  Directory.CreateDirectory(target);
  string doc=Path.Combine(target,"latest.json");
  var json=new JavaScriptSerializer();
  if(File.Exists(doc)){
   var previous=json.Deserialize<System.Collections.Generic.Dictionary<string,string>>(File.ReadAllText(doc));
   if(string.CompareOrdinal(previous["version"],s.Active.Version)>0)throw new InvalidDataException("older release");
  }
  Save(Path.Combine(target,s.Active.Hash+".zip"),data);
  Save(doc,Encoding.UTF8.GetBytes(json.Serialize(new {version=s.Active.Version,sha256=s.Active.Hash})));
  Console.WriteLine("{0} {1} stations={2} trips={3}",s.Active.Version,s.Active.Hash,s.Active.Stations,s.Active.Count);
 }
 static void Save(string path,byte[] data){
  string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
  File.WriteAllBytes(temp,data);
  if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);
 }
}
