# עיצובישי — התקנת סוכן ההדפסה (S-209). מריצים פעם אחת במחשב שליד המדפסת:
#   סטודיו → 🖨️ שרשרת הדפסה → "➕ חיבור מחשב הדפסה" → מורידים את קובץ ההתקנה (.cmd, הקוד כבר בתוכו) → לחיצה כפולה.
#   S-236: הפקודה הישנה ב-Win+R נחסמה ב-Windows 11 ע"י Defender (Trojan:Win32/ClickFix) — לא חוזרים אליה.
#   הרצה חוזרת = עדכון הסוכן לגרסה האחרונה (הקוד הקיים נשמר אם לא נותנים חדש).
param([string]$Token = '')
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Base = Join-Path $env:LOCALAPPDATA 'Itzuvishi'
New-Item -ItemType Directory -Force -Path $Base | Out-Null
Write-Host ''
Write-Host '=== Itzuvishi print agent ===' -ForegroundColor Cyan
$cfgFile = Join-Path $Base 'print-agent.json'
$token = $Token.Trim()
if (-not $token -and (Test-Path $cfgFile)) { try { $token = [string](Get-Content $cfgFile -Raw -Encoding UTF8 | ConvertFrom-Json).token; Write-Host 'Updating the existing agent (keeping its code)' } catch {} }
if (-not $token) { $token = (Read-Host 'Paste the computer code from the studio').Trim() }
if ($token -notmatch '^[A-Za-z0-9_-]{24,100}$') { Write-Host 'The code is not valid' -ForegroundColor Red; Read-Host 'Enter'; exit 1 }
$folder = 'C:\Itzuvishi\print'
$cfg = [ordered]@{ token = $token; folder = $folder; sumatra = '' } | ConvertTo-Json
[IO.File]::WriteAllText($cfgFile, $cfg, (New-Object Text.UTF8Encoding $false))
Stop-ScheduledTask -TaskName 'Itzuvishi Print Agent' -ErrorAction SilentlyContinue
Invoke-WebRequest -Uri ('https://www.hoshaya.co.il/tools/print-agent/print-agent.ps1?t=' + [DateTime]::UtcNow.Ticks) -OutFile (Join-Path $Base 'print-agent.ps1') -UseBasicParsing
$haveSumatra = (Test-Path "$env:LOCALAPPDATA\SumatraPDF\SumatraPDF.exe") -or (Test-Path "$env:ProgramFiles\SumatraPDF\SumatraPDF.exe")
if (-not $haveSumatra) {
  Write-Host 'Installing SumatraPDF (free PDF reader used for printing)...'
  try { winget install --id SumatraPDF.SumatraPDF -e --silent --accept-package-agreements --accept-source-agreements | Out-Null }
  catch { Write-Host 'Could not install SumatraPDF automatically - install it from sumatrapdfreader.org' -ForegroundColor Yellow }
}
$script = Join-Path $Base 'print-agent.ps1'
# conhost --headless: on Win11 Windows Terminal ignores -WindowStyle Hidden and shows a black window;
# closing it killed the agent (0xC000013A). Headless conhost = no window at all.
$act = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument ('--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}"' -f $script)
$trgLogon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
# Every 5 minutes: if the agent was killed, start it again (MultipleInstances IgnoreNew skips if running).
$trgRepeat = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 5)
$trg = @($trgLogon, $trgRepeat)
$set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'Itzuvishi Print Agent' -Action $act -Trigger $trg -Settings $set -Force | Out-Null
Start-ScheduledTask -TaskName 'Itzuvishi Print Agent'
Write-Host ''
Write-Host 'Done! The agent runs in the background and starts with Windows.' -ForegroundColor Green
Write-Host 'In the studio press refresh - it will show connected. Files go to C:\Itzuvishi\print'
Read-Host 'Press Enter to close'
