# Ghi 2 secret con thieu vao apps/api/.env tu clipboard. Khong in gia tri ra man hinh.
# Chay: powershell -ExecutionPolicy Bypass -File scripts\dien-secret.ps1  roi bam nut Copy tren Cloudinary va Pusher.
$envFile = Join-Path $PSScriptRoot '..\apps\api\.env'
if (-not (Test-Path $envFile)) { Write-Host 'Chua co apps\api\.env. Chep tu .env.example truoc.'; exit 1 }

function Get-Value($name) {
  $m = Select-String -Path $envFile -Pattern "^$name=(.*)$" | Select-Object -First 1
  if ($m) { $m.Matches[0].Groups[1].Value.Trim() } else { '' }
}
function Set-Value($name, $value) {
  $lines = @(Get-Content $envFile | Where-Object { $_ -notmatch "^$name=" }) + "$name=$value"
  [IO.File]::WriteAllLines((Resolve-Path $envFile), [string[]]$lines, (New-Object Text.UTF8Encoding $false))
  Write-Host "Da ghi $name"
}

$last = Get-Clipboard -Raw
while (-not (Get-Value 'CLOUDINARY_API_SECRET') -or -not (Get-Value 'PUSHER_SECRET')) {
  $missing = @('CLOUDINARY_API_SECRET', 'PUSHER_SECRET') | Where-Object { -not (Get-Value $_) }
  Write-Host ("Dang cho Copy: " + ($missing -join ', '))
  do { Start-Sleep -Milliseconds 500; $clip = Get-Clipboard -Raw } while ($clip -eq $last)
  $last = $clip
  $v = "$clip".Trim()
  if ($v -cmatch '^[0-9a-f]{20}$' -and $v -ne (Get-Value 'PUSHER_KEY')) { Set-Value 'PUSHER_SECRET' $v }
  elseif ($v -match '^[A-Za-z0-9_-]{27}$') { Set-Value 'CLOUDINARY_API_SECRET' $v }
  else { Write-Host 'Noi dung vua copy khong giong secret nao, bo qua.' }
}
Set-Clipboard -Value ' '
Write-Host 'Du 2 secret. Chay: npm run dev:memory'
