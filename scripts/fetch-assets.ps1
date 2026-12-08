# 정령섬 + 가지와 발톱 공식 에셋 로컬 번들링 스크립트
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = "c:\Users\DW-PC\CascadeProjects\spirit-island"
$assetsDir = Join-Path $root "public\assets"

$dirs = @(
  "spirits",
  "tokens",
  "boards",
  "icons",
  "cards\powers",
  "cards\fears",
  "cards\events",
  "cards\blights"
)
foreach ($d in $dirs) {
  New-Item -ItemType Directory -Path (Join-Path $assetsDir $d) -Force | Out-Null
}

function Download-Asset {
  param([string]$Url, [string]$OutPath)
  if ((Test-Path $OutPath) -and ((Get-Item $OutPath).Length -gt 500)) {
    return
  }
  try {
    Invoke-WebRequest -Uri $Url -OutFile $OutPath -UseBasicParsing
  } catch {
    throw "에셋 다운로드 실패 (404/오류): $Url -> $OutPath ($($_.Exception.Message))"
  }
  if (-not (Test-Path $OutPath) -or ((Get-Item $OutPath).Length -le 500)) {
    throw "에셋 다운로드 실패 또는 비정상 크기: $Url -> $OutPath"
  }
}

Write-Output "1. 정령 보드 · 초상화 · 디스크 다운로드 중..."
$pbpBase = "https://raw.githubusercontent.com/nathanj/spirit-island-pbp/master/pbf/static/pbf"
$spiritFiles = @{
  "spirits\earth.jpg"           = "$pbpBase/earth.jpg"
  "spirits\lightning.jpg"       = "$pbpBase/lightning.jpg"
  "spirits\river.jpg"           = "$pbpBase/river.jpg"
  "spirits\fangs.jpg"           = "$pbpBase/fangs.jpg"
  "spirits\icon_earth.png"      = "$pbpBase/spirit-icon-Earth.png"
  "spirits\icon_lightning.png"  = "$pbpBase/spirit-icon-Lightning.png"
  "spirits\icon_river.png"      = "$pbpBase/spirit-icon-River.png"
  "spirits\icon_fangs.png"      = "$pbpBase/spirit-icon-Fangs.png"
  "tokens\disk_earth.png"       = "$pbpBase/disk_brown.png"
  "tokens\disk_lightning.png"   = "$pbpBase/disk_yellow.png"
  "tokens\disk_river.png"       = "$pbpBase/disk_cyan.png"
  "tokens\disk_fangs.png"       = "$pbpBase/disk_orange.png"
}
foreach ($kv in $spiritFiles.GetEnumerator()) {
  Download-Asset -Url $kv.Value -OutPath (Join-Path $assetsDir $kv.Key)
}

Write-Output "2. 공식 말 · 토큰 · 원소 아이콘 22종 다운로드 중..."
$iconBase = "https://raw.githubusercontent.com/spirit-island-builder/spirit-island-builder/main/static/template/_global/images"
$iconFiles = @{
  "icons\explorer.png"    = "$iconBase/board/35px_explorer.png"
  "icons\town.png"        = "$iconBase/board/50px_town.png"
  "icons\city.png"        = "$iconBase/board/75px_city.png"
  "icons\dahan.png"       = "$iconBase/board/50px_dahan.png"
  "icons\blight.png"      = "$iconBase/board/75px_blight.png"
  "icons\beasts.png"      = "$iconBase/25px-Beasticon.png"
  "icons\wilds.png"       = "$iconBase/25px-Wildicon.png"
  "icons\disease.png"     = "$iconBase/board/75px_disease.png"
  "icons\strife.png"      = "$iconBase/board/75px_strife.png"
  "icons\fear.png"        = "$iconBase/board/50px_fear.png"
  "icons\sacred_site.png" = "$iconBase/board/50px_sacred_site.png"
  "icons\fast.png"        = "$iconBase/50px-Fasticon.png"
  "icons\slow.png"        = "$iconBase/50px-Slowicon.png"
  "icons\range.png"       = "$iconBase/50px-Rangeicon.png"
  "icons\sun.png"         = "$iconBase/80px-Sunelement.png"
  "icons\moon.png"        = "$iconBase/80px-Moonelement.png"
  "icons\fire.png"        = "$iconBase/80px-Fireelement.png"
  "icons\air.png"         = "$iconBase/80px-Airelement.png"
  "icons\water.png"       = "$iconBase/80px-Waterelement.png"
  "icons\earth.png"       = "$iconBase/80px-Earthelement.png"
  "icons\plant.png"       = "$iconBase/80px-Plantelement.png"
  "icons\animal.png"      = "$iconBase/80px-Animalelement.png"
}
foreach ($kv in $iconFiles.GetEnumerator()) {
  Download-Asset -Url $kv.Value -OutPath (Join-Path $assetsDir $kv.Key)
}

Write-Output "3. 실물 섬 보드 A · B 다운로드 및 1200x803 RGBA PNG 리사이즈 중..."
$boardSources = @{
  "boards\board_A.png" = "https://steamusercontent-a.akamaihd.net/ugc/2308721072245056835/6AD4A0AD972B5E1E9F068D15564B26CAB74316A5/"
  "boards\board_B.png" = "https://steamusercontent-a.akamaihd.net/ugc/2308721072245059248/465BF72B0A091AFFD64731757DBB55430D574CA0/"
}
foreach ($kv in $boardSources.GetEnumerator()) {
  $outPath = Join-Path $assetsDir $kv.Key
  if ((Test-Path $outPath) -and ((Get-Item $outPath).Length -gt 50000)) {
    continue
  }
  $resp = Invoke-WebRequest -Uri $kv.Value -UseBasicParsing
  $ms = New-Object System.IO.MemoryStream(, $resp.Content)
  $srcImg = [System.Drawing.Image]::FromStream($ms)
  $dstBmp = New-Object System.Drawing.Bitmap(1200, 803, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $gfx = [System.Drawing.Graphics]::FromImage($dstBmp)
  $gfx.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
  $gfx.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $gfx.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $gfx.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $gfx.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $gfx.DrawImage($srcImg, 0, 0, 1200, 803)
  $dstBmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $gfx.Dispose()
  $dstBmp.Dispose()
  $srcImg.Dispose()
  $ms.Dispose()
}

Write-Output "4. 공식 능력 카드 48장 다운로드 중..."
$cardsText = Get-Content (Join-Path $root "src\data\cards.ts") -Raw
$cardBlocks = [regex]::Matches($cardsText, "id:\s*'([^']+)'[\s\S]{1,120}?englishName:\s*(?:'([^']+)'|`"`([^`"]+)`")")
$powerOverrides = @{
  "minor_gold_disease"         = "golds_allure"
  "major_pillars_living_flame" = "pillar_of_living_flame"
}
$sickBase = "https://sick.oberien.de/imgs"
$powerCount = 0
foreach ($m in $cardBlocks) {
  $cid = $m.Groups[1].Value
  $eng = if ($m.Groups[2].Success) { $m.Groups[2].Value } else { $m.Groups[3].Value }
  $slug = if ($powerOverrides.ContainsKey($cid)) {
    $powerOverrides[$cid]
  } else {
    ($eng.ToLower() -replace "[^a-z0-9 ]", "" -replace "\s+", "_")
  }
  $outPath = Join-Path $assetsDir "cards\powers\$cid.webp"
  Download-Asset -Url "$sickBase/powers/$slug.webp" -OutPath $outPath
  $powerCount++
}

Write-Output "5. 공포 카드 12장 · 사건 카드 10장 · 역병 카드 3장 다운로드 중..."
$fearMap = @{
  "fear_dahan_threaten"    = "dahan_threaten"
  "fear_frightful_storms"  = "depart_the_dangerous_land"
  "fear_avoid_approach"    = "avoid_the_dahan"
  "fear_emigration"        = "emigration_accelerates"
  "fear_screeching_beasts" = "panicked_by_wild_beasts"
  "fear_strife_ranks"      = "discord"
  "fear_isolation"         = "isolation"
  "fear_disease_spreads"   = "quarantine"
  "fear_overgrowth"        = "wary_of_the_interior"
  "fear_belief_takes_root" = "belief_takes_root"
  "fear_trade_suffers"     = "trade_suffers"
  "fear_dahan_raid"        = "dahan_raid"
}
foreach ($kv in $fearMap.GetEnumerator()) {
  Download-Asset -Url "$sickBase/fears/$($kv.Value).webp" -OutPath (Join-Path $assetsDir "cards\fears\$($kv.Key).webp")
}

$eventMap = @{
  "event_rising_interest"      = "rising_interest_in_the_island"
  "event_new_species"          = "new_species_spread"
  "event_outpaced"             = "outpaced"
  "event_years_of_little_rain" = "years_of_little_rain"
  "event_war_touches_shores"   = "war_touches_the_islands_shores"
  "event_farmers_seek_dahan"   = "farmers_seek_the_dahan_for_aid"
  "event_heavy_fog"            = "strange_tales_attract_explorers"
  "event_foreign_dignitaries"  = "invested_aristocracy"
  "event_sacred_sites_flourish"= "sacred_sites_under_threat"
  "event_temporary_truce"      = "temporary_truce"
}
foreach ($kv in $eventMap.GetEnumerator()) {
  Download-Asset -Url "$sickBase/events/$($kv.Value).webp" -OutPath (Join-Path $assetsDir "cards\events\$($kv.Key).webp")
}

$blightMap = @{
  "blight_back_against_wall" = "back_against_the_wall"
  "blight_downward_spiral"   = "downward_spiral"
  "blight_memory_fades"      = "memory_fades_to_dust"
}
foreach ($kv in $blightMap.GetEnumerator()) {
  Download-Asset -Url "$sickBase/blights/$($kv.Value).webp" -OutPath (Join-Path $assetsDir "cards\blights\$($kv.Key).webp")
}

$allFiles = Get-ChildItem -Path $assetsDir -Recurse -File
$badFiles = $allFiles | Where-Object { $_.Length -le 500 }
$totalMB = [math]::Round((($allFiles | Measure-Object -Property Length -Sum).Sum / 1MB), 2)
Write-Output "완료! 총 에셋 파일: $($allFiles.Count)개 (능력카드 $powerCount 장), 총 용량: ${totalMB}MB, 손상 파일: $($badFiles.Count)개"
if ($badFiles.Count -gt 0) {
  $badFiles | Format-Table Name, Length
  exit 1
}
