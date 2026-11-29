# עיצובישי — סוכן ההדפסה (S-209). רץ ברקע במחשב שליד מדפסת הסובלימציה (Windows, PowerShell 5+).
# כל ~20 שנ' שואל את השרת (Edge Function print-queue) אם יש עבודה מאושרת. יש → מוריד את ה-PDF לתיקייה של היום,
# ואם "הדפסה אמיתית" דלוקה בסטודיו — מדפיס דרך SumatraPDF למדפסת שנבחרה בסטודיו, בהגדרות הקבועות של הדרייבר
# (גודל נייר, סוג חומר/פרופיל, Printer Manages Colors). בשבת השרת לא נותן עבודות. יומן: %LOCALAPPDATA%\Itzuvishi\print-agent.log
param([switch]$Once)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Base = Join-Path $env:LOCALAPPDATA 'Itzuvishi'
$Cfg = Get-Content -Path (Join-Path $Base 'print-agent.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$EP = 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/print-queue'
$KEY = 'sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz'
$VER = '2'
$LogFile = Join-Path $Base 'print-agent.log'

function Write-Log([string]$m) {
  $line = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $m
  try { Add-Content -Path $LogFile -Value $line -Encoding UTF8 } catch {}
  Write-Host $line
}
function Invoke-Queue($body) {
  $json = $body | ConvertTo-Json -Compress -Depth 6
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  # Invoke-RestMethod ב-PowerShell 5.1 מפענח את התשובה כ-Latin-1 → עברית משובשת. קוראים את הבייטים ומפענחים UTF-8 בעצמנו.
  $resp = Invoke-WebRequest -Method Post -Uri $EP -Headers @{ apikey = $KEY; 'x-print-token' = $Cfg.token } -ContentType 'application/json; charset=utf-8' -Body $bytes -TimeoutSec 60 -UseBasicParsing
  $text = [Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
  if (-not $text.Trim()) { return $null }
  return $text | ConvertFrom-Json
}
# שם קובץ חוקי ב-Windows: קוד ההזמנה כמו 'ST-0046 · 35×10 ס"מ' מכיל גרשיים, שאסורים בשם קובץ.
function Get-SafeName([string]$n) {
  $bad = [IO.Path]::GetInvalidFileNameChars()
  $o = -join ($n.ToCharArray() | Where-Object { $bad -notcontains $_ })
  return $o.Trim().TrimEnd('.')
}
# שם המדפסת מהשרת מול השמות ב-Windows. תור USB של Epson מתחיל לפעמים בתווים בלתי נראים (U+200F) —
# אם אין התאמה מדויקת, מחפשים מדפסת ששמה זהה בלי התווים האלה ומשתמשים בשם המדויק שלה.
function Resolve-Printer([string]$want) {
  $names = @(); try { $names = @(Get-Printer | Select-Object -ExpandProperty Name) } catch {}
  if ($names -contains $want) { return $want }
  $strip = { param($x) ($x -replace '[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]', '').Trim() }
  $w = & $strip $want
  foreach ($n in $names) { if ((& $strip $n) -eq $w) { return $n } }
  return $want
}
function Find-Sumatra {
  $c = @($Cfg.sumatra, "$env:LOCALAPPDATA\SumatraPDF\SumatraPDF.exe", "$env:ProgramFiles\SumatraPDF\SumatraPDF.exe", "${env:ProgramFiles(x86)}\SumatraPDF\SumatraPDF.exe")
  foreach ($p in $c) { if ($p -and (Test-Path $p)) { return $p } }
  return $null
}

New-Item -ItemType Directory -Force -Path $Cfg.folder | Out-Null
Write-Log "start ver $VER · folder $($Cfg.folder)"
$lastHold = ''
while ($true) {
  $wait = 20; $job = $null
  try {
    $printers = @()
    try { $printers = @(Get-Printer | Select-Object -ExpandProperty Name) } catch {}
    $r = Invoke-Queue @{ action = 'poll'; info = @{ printers = $printers; host = $env:COMPUTERNAME; ver = $VER } }
    if ($r.hold) {
      if ($r.hold -ne $lastHold) { Write-Log "hold: $($r.hold) $($r.until)" }
      $lastHold = $r.hold
      if ($r.hold -eq 'shabbat') { $wait = 300 }
    }
    elseif ($r.job) {
      $lastHold = ''
      $job = $r.job
      $day = Join-Path $Cfg.folder (Get-Date -Format 'yyyy-MM-dd')
      New-Item -ItemType Directory -Force -Path $day | Out-Null
      $file = Join-Path $day (Get-SafeName ('{0}-{1}-{2}' -f $job.code, $job.id.Substring(0, 8), $job.file))
      Invoke-WebRequest -Uri $r.url -OutFile $file -UseBasicParsing -TimeoutSec 300
      if ($r.dry_run) {
        Invoke-Queue @{ action = 'report'; id = $job.id; status = 'downloaded' } | Out-Null
        Write-Log "downloaded (no print): $file"
      }
      else {
        $s = Find-Sumatra
        if (-not $s) { throw 'SumatraPDF not installed' }
        $prn = Resolve-Printer ([string]$r.printer)
        $args2 = @('-print-to', ('"{0}"' -f $prn), '-print-settings', ('"noscale,{0}x"' -f $job.copies), '-silent', ('"{0}"' -f $file))
        $p = Start-Process -FilePath $s -ArgumentList $args2 -PassThru -Wait -WindowStyle Hidden
        if ($p.ExitCode -eq 0) {
          Invoke-Queue @{ action = 'report'; id = $job.id; status = 'printed' } | Out-Null
          Write-Log "printed x$($job.copies): $file -> $prn"
        }
        else { throw "SumatraPDF exit code $($p.ExitCode)" }
      }
      $wait = 2
    }
    else { $lastHold = '' }
  }
  catch {
    $msg = $_.Exception.Message
    Write-Log "error: $msg"
    if ($job -and $job.id) { try { Invoke-Queue @{ action = 'report'; id = $job.id; status = 'failed'; error = $msg } | Out-Null } catch {} }
    $wait = 60
  }
  if ($Once) { break }
  Start-Sleep -Seconds $wait
}
