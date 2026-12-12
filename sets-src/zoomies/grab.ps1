# Move the Gemini download for a letter (saved as Gemini_Generated_Image_zm_<L>.png) into raw\zm_<L>.png
param([string]$Letter)
$dl = Join-Path $env:USERPROFILE 'Downloads'
for ($i = 0; $i -lt 30; $i++) {
  $f = Get-ChildItem $dl -Filter "Gemini_Generated_Image_zm_$Letter*.png" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($f) { break }
  Start-Sleep 2
}
if (-not $f) { Write-Output "no new download"; exit 1 }
$dest = Join-Path $PSScriptRoot "raw\zm_$Letter.png"
Move-Item $f.FullName $dest -Force
Get-ChildItem $dl -Filter "Gemini_Generated_Image_zm_$Letter*.png" | Remove-Item
Write-Output "$Letter <- $($f.Name) ($($f.Length) bytes)"
