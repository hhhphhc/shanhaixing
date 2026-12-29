Push-Location $PSScriptRoot
try {
 . "$PSScriptRoot\refs.ps1"
 & "$PSScriptRoot\build.ps1"
 Add-Type -AssemblyName System.IO.Compression
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $payload=Join-Path $PSScriptRoot ('payload-'+[guid]::NewGuid().ToString('N')+'.zip')
 $z=[IO.Compression.ZipFile]::Open($payload,[IO.Compression.ZipArchiveMode]::Create)
 try {
  foreach($n in Get-Content -LiteralPath app-files.txt -Encoding UTF8){
   $src=Join-Path "$PSScriptRoot\app" $n
   [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z,$src,$n)
  }
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z,"$PSScriptRoot\THIRD_PARTY_NOTICES.md","THIRD_PARTY_NOTICES.md")
 }finally{$z.Dispose()}
 & $compiler @refs /target:winexe /platform:x64 /win32icon:app.ico "/resource:$payload,app.zip" "/out:山海行.exe" Launcher.cs
 if($LASTEXITCODE){throw 'Launcher build failed'}
 Remove-Item -LiteralPath $payload
} finally { Pop-Location }
