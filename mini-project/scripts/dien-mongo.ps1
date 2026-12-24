# Ghi MONGODB_URI vao apps/api/.env va apps/api/.env.render. Mat khau lay tu clipboard, khong in ra man hinh.
# Vi du: powershell -ExecutionPolicy Bypass -File scripts\dien-mongo.ps1 -User ten_db_user -HostName cluster0.abcde.mongodb.net
# Roi bam nut Copy canh Password tren MongoDB Atlas.
param([Parameter(Mandatory)][string]$User, [Parameter(Mandatory)][string]$HostName)

# Bo qua moi thu khong giong mat khau Atlas (chu va so) va cho tiep, toi da 5 phut.
$last = Get-Clipboard -Raw
$deadline = (Get-Date).AddMinutes(5)
Write-Host 'Dang cho ban bam Copy canh o Password...'
$pass = ''
while (-not $pass) {
  if ((Get-Date) -gt $deadline) { Write-Host 'Het 5 phut, chua nhan duoc mat khau.'; exit 1 }
  Start-Sleep -Milliseconds 500
  $clip = Get-Clipboard -Raw
  if ($clip -eq $last) { continue }
  $last = $clip
  $v = "$clip".Trim()
  if ($v -cmatch '^[A-Za-z0-9]{12,64}$') { $pass = $v }
  elseif ($v) { Write-Host 'Noi dung vua copy khong phai mat khau, van dang cho...' }
}

$uri = "mongodb+srv://${User}:$([Uri]::EscapeDataString($pass))@$HostName/s3t-pulse?retryWrites=true&w=majority"
foreach ($name in '.env', '.env.render') {
  $file = Join-Path $PSScriptRoot "..\apps\api\$name"
  if (-not (Test-Path $file)) { continue }
  $lines = @(Get-Content $file | Where-Object { $_ -notmatch '^MONGODB_URI=' }) + "MONGODB_URI=$uri"
  [IO.File]::WriteAllLines((Resolve-Path $file), [string[]]$lines, (New-Object Text.UTF8Encoding $false))
  Write-Host "Da ghi MONGODB_URI vao apps\api\$name"
}
Set-Clipboard -Value ' '
