param([string]$Destination="$PSScriptRoot\mirror-site")
Push-Location $PSScriptRoot
try {
 . "$PSScriptRoot\refs.ps1"
 & $compiler @refs /out:MakeMirror.exe MakeMirror.cs Store.cs Timetable.cs
 if($LASTEXITCODE){throw 'Mirror build failed'}
 & .\MakeMirror.exe "$PSScriptRoot\mirror-cache" $Destination
 if($LASTEXITCODE){throw 'Mirror update failed'}
 'GTFS by wensimehrp (Jeremy Gao) | https://github.com/wensimehrp/chinese-railway-gtfs/releases | https://creativecommons.org/licenses/by/4.0/ | Unmodified archive.' | Set-Content -LiteralPath (Join-Path $Destination 'NOTICE.txt') -Encoding UTF8
}finally{Pop-Location}