$ErrorActionPreference='Stop'
$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$refs=@('/nologo','/codepage:65001','/reference:System.IO.Compression.dll','/reference:System.Web.Extensions.dll','/reference:System.Security.dll','/reference:System.Net.Http.dll')
