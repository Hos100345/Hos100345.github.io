# עיצובישי — סוכן ההדפסה (S-209). רץ ברקע במחשב שליד מדפסת הסובלימציה (Windows, PowerShell 5+).
# כל ~20 שנ' שואל את השרת (Edge Function print-queue) אם יש עבודה מאושרת. יש → מוריד את ה-PDF לתיקייה של היום,
# ואם "הדפסה אמיתית" דלוקה בסטודיו — מדפיס דרך SumatraPDF למדפסת שנבחרה בסטודיו, בהגדרות הקבועות של הדרייבר
# (סוג חומר/פרופיל, Printer Manages Colors). v3: גודל הנייר נקבע לפי גודל ה-PDF לפני כל הדפסה, בלי סיבוב. בשבת השרת לא נותן עבודות. יומן: %LOCALAPPDATA%\Itzuvishi\print-agent.log
param([switch]$Once)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Base = Join-Path $env:LOCALAPPDATA 'Itzuvishi'
$Cfg = Get-Content -Path (Join-Path $Base 'print-agent.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$EP = 'https://sccivxenkyzxolpraexf.supabase.co/functions/v1/print-queue'
$KEY = 'sb_publishable_Ctloh48bIY2Lxm_YmTiSGA_1ADr5FDz'
$VER = '3.1'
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
# גודל הנייר לפי ה-PDF: הדרייבר של Epson מדפיס על גודל ברירת המחדל שלו (A4) וחותך. לפני כל הדפסה קובעים
# נייר בגודל העמוד + 6 מ"מ (השוליים של המדפסת), ומונעים מ-SumatraPDF לסובב את העמוד.
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class ItzPaper {
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool OpenPrinter(string name, out IntPtr h, IntPtr def);
  [DllImport("winspool.drv", SetLastError = true)]
  static extern bool ClosePrinter(IntPtr h);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern int DocumentProperties(IntPtr hwnd, IntPtr h, string name, IntPtr outDm, IntPtr inDm, int mode);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool SetPrinter(IntPtr h, int level, IntPtr buf, int cmd);

  const int DM_OUT_BUFFER = 2, DM_IN_BUFFER = 8;
  // DEVMODEW offsets
  const int OFF_FIELDS = 72, OFF_ORIENT = 76, OFF_PSIZE = 78, OFF_PLEN = 80, OFF_PWID = 82;
  const int DM_ORIENTATION = 0x1, DM_PAPERSIZE = 0x2, DM_PAPERLENGTH = 0x4, DM_PAPERWIDTH = 0x8;

  // Sets the per-user default paper of a printer to a custom size (tenths of mm). Returns resulting "WxL".
  public static string Set(string printer, int widthTenthMm, int lengthTenthMm) {
    IntPtr h;
    if (!OpenPrinter(printer, out h, IntPtr.Zero)) throw new Exception("OpenPrinter failed " + Marshal.GetLastWin32Error());
    try {
      int size = DocumentProperties(IntPtr.Zero, h, printer, IntPtr.Zero, IntPtr.Zero, 0);
      IntPtr dm = Marshal.AllocHGlobal(size);
      try {
        if (DocumentProperties(IntPtr.Zero, h, printer, dm, IntPtr.Zero, DM_OUT_BUFFER) < 0) throw new Exception("get devmode failed");
        int f = Marshal.ReadInt32(dm, OFF_FIELDS);
        Marshal.WriteInt32(dm, OFF_FIELDS, f | DM_ORIENTATION | DM_PAPERSIZE | DM_PAPERLENGTH | DM_PAPERWIDTH);
        Marshal.WriteInt16(dm, OFF_ORIENT, 1);
        Marshal.WriteInt16(dm, OFF_PSIZE, 256);
        Marshal.WriteInt16(dm, OFF_PLEN, (short)lengthTenthMm);
        Marshal.WriteInt16(dm, OFF_PWID, (short)widthTenthMm);
        if (DocumentProperties(IntPtr.Zero, h, printer, dm, dm, DM_IN_BUFFER | DM_OUT_BUFFER) < 0) throw new Exception("merge devmode failed");
        IntPtr pi9 = Marshal.AllocHGlobal(IntPtr.Size);
        try {
          Marshal.WriteIntPtr(pi9, dm);
          if (!SetPrinter(h, 9, pi9, 0)) throw new Exception("SetPrinter failed " + Marshal.GetLastWin32Error());
        } finally { Marshal.FreeHGlobal(pi9); }
        return Marshal.ReadInt16(dm, OFF_PSIZE) + ":" + Marshal.ReadInt16(dm, OFF_PWID) + "x" + Marshal.ReadInt16(dm, OFF_PLEN);
      } finally { Marshal.FreeHGlobal(dm); }
    } finally { ClosePrinter(h); }
  }
}

"@
function Get-PdfSizeMm([string]$path) {
  $t = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($path))
  $m = [regex]::Match($t, '/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]')
  if (-not $m.Success) { return $null }
  $c = [Globalization.CultureInfo]::InvariantCulture
  $w = [double]::Parse($m.Groups[3].Value, $c) - [double]::Parse($m.Groups[1].Value, $c)
  $h = [double]::Parse($m.Groups[4].Value, $c) - [double]::Parse($m.Groups[2].Value, $c)
  return @{ w = $w * 25.4 / 72; h = $h * 25.4 / 72 }
}
function Find-Sumatra {
  $c = @($Cfg.sumatra, "$env:LOCALAPPDATA\SumatraPDF\SumatraPDF.exe", "$env:ProgramFiles\SumatraPDF\SumatraPDF.exe", "${env:ProgramFiles(x86)}\SumatraPDF\SumatraPDF.exe")
  foreach ($p in $c) { if ($p -and (Test-Path $p)) { return $p } }
  return $null
}

# v3.1: הדפסה שלא נגמרת תוך 2 דק' (למשל המדפסת כבויה והדרייבר של Epson פתח חלון) לא עוצרת את הסוכן — הוא ממשיך לדבר עם השרת
# (אחרת הסטודיו מראה "לא מחובר"), ובודק כל סבב אם ההדפסה נגמרה. אחרי 10 דק' בלי תשובה — "נכשל" עם הסבר, לפני שהשרת מחזיר
# את העבודה לתור (15 דק') ומדפיס אותה פעמיים.
# שימו לב: כש-Windows מקבל את העבודה לתור של המדפסת (גם כשהיא כבויה) — SumatraPDF מסיים, והעבודה מסומנת "הודפס".
$Pending = New-Object System.Collections.ArrayList
function Update-Pending {
  foreach ($q in @($Pending)) {
    $st = $null; $err = $null
    if ($q.proc.HasExited) {
      if ($q.proc.ExitCode -eq 0) { $st = 'printed' } else { $st = 'failed'; $err = "SumatraPDF exit code $($q.proc.ExitCode)" }
    }
    elseif (((Get-Date) - $q.since).TotalMinutes -ge 10) {
      try { $q.proc.Kill() } catch {}
      $st = 'failed'; $err = 'המדפסת לא ענתה 10 דקות — לבדוק שהיא דלוקה ומחוברת, ואז 🔁 שוב'
    }
    if ($st) {
      try {
        if ($st -eq 'printed') { Invoke-Queue @{ action = 'report'; id = $q.job.id; status = 'printed' } | Out-Null; Write-Log "printed (late) x$($q.job.copies): $($q.file) -> $($q.prn)" }
        else { Invoke-Queue @{ action = 'report'; id = $q.job.id; status = 'failed'; error = $err } | Out-Null; Write-Log "failed (late): $($q.file) - $err" }
        $Pending.Remove($q)
      } catch { Write-Log "report later: $($_.Exception.Message)" }
    }
  }
}

New-Item -ItemType Directory -Force -Path $Cfg.folder | Out-Null
Write-Log "start ver $VER · folder $($Cfg.folder)"
$lastHold = ''
while ($true) {
  $wait = 20; $job = $null
  try { Update-Pending } catch { Write-Log "pending check: $($_.Exception.Message)" }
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
        $orient = 'portrait'
        $sz = Get-PdfSizeMm $file
        if ($sz) {
          $orient = if ($sz.w -ge $sz.h) { 'landscape' } else { 'portrait' }
          # dmPaperWidth/Length הם int16 בעשיריות מ"מ — עד ~3.2 מ'. הסטודיו מחלק גלילים ל-1.5 מ' לכל היותר.
          $pw = [math]::Min(32000, [int][math]::Ceiling(($sz.w + 6) * 10)); $pl = [math]::Min(32000, [int][math]::Ceiling(($sz.h + 6) * 10))
          $res = [ItzPaper]::Set($prn, $pw, $pl)
          Write-Log ("paper {0:N0}x{1:N0}mm -> {2}" -f $sz.w, $sz.h, $res)
        }
        $args2 = @('-print-to', ('"{0}"' -f $prn), '-print-settings', ('"noscale,{0},{1}x"' -f $orient, $job.copies), '-silent', ('"{0}"' -f $file))
        $p = Start-Process -FilePath $s -ArgumentList $args2 -PassThru -WindowStyle Hidden
        $null = $p.Handle # בלי זה ExitCode יוצא ריק אחרי שהתהליך נגמר
        if (-not $p.WaitForExit(120000)) {
          Write-Log "still waiting for the printer: $file -> $prn"
          [void]$Pending.Add(@{ proc = $p; job = $job; file = $file; prn = $prn; since = (Get-Date).AddMinutes(-2) })
          $job = $null
        }
        elseif ($p.ExitCode -eq 0) {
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
