Push-Location $PSScriptRoot
try {
 . "$PSScriptRoot\refs.ps1"
 $dir='app\山海行桌面版'
 & $compiler @refs /target:winexe /platform:x64 "/win32icon:app.ico" "/out:$dir\山海行追车版.exe" "/reference:$dir\Microsoft.Web.WebView2.Core.dll" "/reference:$dir\Microsoft.Web.WebView2.WinForms.dll" host.cs Feed.cs Timetable.cs Store.cs Booking.cs Map.cs Ticket.cs Chase.cs
 if($LASTEXITCODE){throw 'Compilation failed'}
} finally { Pop-Location }
