<#
  Tests automatisés (HTTP) du site, sans dépendance : PowerShell 5.1+.
  Lance tools\serve.ps1 en arrière-plan, vérifie le site comme le ferait GitHub Pages, puis l'arrête.

  Usage :  powershell -ExecutionPolicy Bypass -File tools\test-site.ps1 [-Port 8099]
  Code de sortie : 0 = tout est OK, 1 = au moins un test en échec.

  Limites : ce script ne lance pas de navigateur. L'absence d'erreurs JavaScript, l'affichage et le
  comportement sur smartphone sont à vérifier manuellement (voir docs/architecture.md, section Tests).
#>
param([int]$Port = 8099)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$base = "http://localhost:$Port"
$fail = 0
function Check($name,[bool]$ok,$detail=''){
  if($ok){ Write-Host "  OK      $name" -ForegroundColor Green }
  else   { Write-Host "  ECHEC   $name $detail" -ForegroundColor Red; $script:fail++ }
}
function Get-Http($path){
  try { return Invoke-WebRequest "$base/$path" -UseBasicParsing -TimeoutSec 10 }
  catch { return $_.Exception.Response }
}
function Status($r){ if($r -is [Microsoft.PowerShell.Commands.WebResponseObject]){ return [int]$r.StatusCode } elseif($r){ return [int]$r.StatusCode } else { return 0 } }

$srv = Start-Process powershell -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',('"'+(Join-Path $PSScriptRoot 'serve.ps1')+'"'),'-Port',$Port -PassThru -WindowStyle Hidden
try {
  for($i=0;$i -lt 30;$i++){ try { Invoke-WebRequest "$base/index.html" -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Milliseconds 300 } }

  Write-Host "`n[1] Liens depuis index.html"
  $idx = Get-Http 'index.html'
  Check 'index.html répond 200' ((Status $idx) -eq 200)
  $links = [regex]::Matches($idx.Content,'href="([^"#:]+\.html)"') | % { $_.Groups[1].Value } | Sort-Object -Unique
  Check ("{0} liens locaux trouvés" -f @($links).Count) (@($links).Count -ge 10)
  foreach($l in $links){ Check "lien $l" ((Status (Get-Http $l)) -eq 200) }

  Write-Host "`n[2] Jeu pilote : pref.html"
  $p = Get-Http 'pref.html'
  Check 'pref.html répond 200 (URL publique conservée)' ((Status $p) -eq 200)
  Check 'pref.html ne contient plus de <style> ni de gros script inline' (($p.Content -notmatch '<style') -and ($p.Content -notmatch 'const Q\s*='))
  $refs = [regex]::Matches($p.Content,'(?:src|href)="([^"]+)"') | % { $_.Groups[1].Value }
  foreach($r in $refs){
    $resp = Get-Http $r
    Check "ressource $r" ((Status $resp) -eq 200)
  }
  $css = Get-Http 'games/pref/pref.css'; Check 'CSS servi en text/css' ($css.Headers['Content-Type'] -like 'text/css*')
  $js  = Get-Http 'games/pref/pref.js';  Check 'JS servi en text/javascript' ($js.Headers['Content-Type'] -like 'text/javascript*')
  $dj  = Get-Http 'data/pref.json';      Check 'JSON servi en application/json' ($dj.Headers['Content-Type'] -like 'application/json*')
  $doc = $null; try { $doc = $dj.Content | ConvertFrom-Json } catch {}
  Check 'data/pref.json est un JSON valide' ($null -ne $doc)
  Check 'data/pref.json contient 100 questions' ($doc -and @($doc.questions).Count -eq 100)
  Check 'le JS référence data/pref.json' ($js.Content -match "loadJSON\('data/pref\.json'\)")
  Check 'aucune URL absolue (compatible sous-dossier GitHub Pages)' (($p.Content + $js.Content + $css.Content) -notmatch '(?:src|href|url)\(?=?["'']?/[^/]')

  Write-Host "`n[3] Validation des données"
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'validate-data.ps1') | Out-Host
  Check 'validate-data.ps1 : code de sortie 0' ($LASTEXITCODE -eq 0)

  Write-Host "`n[4] Jeux non migrés : toujours servis"
  foreach($g in 'cheveux','plusoumoins','intrus','bombe','quidenous','motinterdit','10secondes','lelien','personnagemystere','quiz'){
    Check "$g.html répond 200" ((Status (Get-Http "$g.html")) -eq 200)
  }
} finally {
  if($srv -and -not $srv.HasExited){ Stop-Process -Id $srv.Id -Force }
}
Write-Host ""
if($fail){ Write-Host "ECHEC : $fail test(s) en échec." -ForegroundColor Red; exit 1 }
Write-Host "TOUS LES TESTS AUTOMATIQUES SONT OK." -ForegroundColor Green; exit 0
