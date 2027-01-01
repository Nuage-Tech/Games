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

  Write-Host "`n[2] Jeux migrés (page + CSS + JS + données JSON)"
  # jeu = nombre d'éléments attendus dans data/<jeu>.json (liste "questions" pour pref, "items" pour les autres)
  $migrated = [ordered]@{ pref=220; quidenous=30; intrus=36; bombe=35; '10secondes'=32; motinterdit=35; lelien=24; personnagemystere=60; plusoumoins=259; quiz=360; cheveux=125; alouche=18; dansordre=13; frise=463; longueur=80; baratin=72; telephone=60; pareil=80; quizeclair=260; quatrequarts=821; echo=300; motsenlair=150; bruitatouille=56 }
  foreach($g in $migrated.Keys){
    Write-Host "  -- $g"
    $p = Get-Http "$g.html"
    Check "$g.html répond 200 (URL publique conservée)" ((Status $p) -eq 200)
    Check "$g.html sans <style> ni script inline" (($p.Content -notmatch '<style') -and ($p.Content -notmatch '<script>\s*\S'))
    $refs = [regex]::Matches($p.Content,'(?:src|href)="([^"]+\.(?:css|js))"') | % { $_.Groups[1].Value }
    foreach($r in $refs){
      if($r -match '^https://cdn\.jsdelivr\.net/'){ Write-Host "  (info)  dépendance externe connue, non testée : $r" -ForegroundColor DarkGray; continue }
      Check "ressource $r" ((Status (Get-Http $r)) -eq 200)
    }
    if($p.Content -match 'shared/css/base\.css'){ $b = Get-Http 'shared/css/base.css'; Check 'base.css en text/css' ((Status $b) -eq 200 -and $b.Headers['Content-Type'] -like 'text/css*') }
    $css = Get-Http "games/$g/$g.css"; Check 'CSS en text/css' ($css.Headers['Content-Type'] -like 'text/css*')
    $js  = Get-Http "games/$g/$g.js";  Check 'JS en text/javascript' ($js.Headers['Content-Type'] -like 'text/javascript*')
    $dj  = Get-Http "data/$g.json";    Check 'JSON en application/json' ($dj.Headers['Content-Type'] -like 'application/json*')
    $doc = $null; try { $doc = $dj.Content | ConvertFrom-Json } catch {}
    $list = if($doc.questions){ $doc.questions } elseif($doc.items){ $doc.items } else { $doc.themes | % { $_.items } }
    Check "data/$g.json valide avec $($migrated[$g]) éléments" ($doc -and @($list).Count -eq $migrated[$g])
    Check 'le JS référence son fichier de données' ($js.Content -match "data/$g\.json")
    Check 'aucune URL absolue' (($p.Content + $js.Content + $css.Content) -notmatch '(?:src|href|url)\(?=?["'']?/[^/]')
  }
  Write-Host "`n[3] Jeux sans fichier de données (page + CSS + JS)"
  foreach($g in 'duel','bonbon','doigts','gobenuages','brasdefer','silence','palet','orage','galopade','menteurs','nuit','equipage','enquete','marche','casse','nuages','bal','allumeciel','mousses','sorciers','abordage','monstres','mallette'){
    $p = Get-Http "$g.html"
    Check "$g.html répond 200" ((Status $p) -eq 200)
    Check "$g.html sans <style> ni script inline" (($p.Content -notmatch '<style') -and ($p.Content -notmatch '<script>\s*\S'))
    foreach($r in "games/$g/$g.css","games/$g/$g.js"){ Check "ressource $r" ((Status (Get-Http $r)) -eq 200) }
  }
  Write-Host "`n[4] Page Statistiques"
  foreach($r in 'statistiques.html','games/statistiques/statistiques.css','games/statistiques/statistiques.js'){ Check "$r répond 200" ((Status (Get-Http $r)) -eq 200) }

  Write-Host "`n[5] Validation des données"
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'validate-data.ps1') | Out-Host
  Check 'validate-data.ps1 : code de sortie 0' ($LASTEXITCODE -eq 0)

} finally {
  if($srv -and -not $srv.HasExited){ Stop-Process -Id $srv.Id -Force }
}
Write-Host ""
if($fail){ Write-Host "ECHEC : $fail test(s) en échec." -ForegroundColor Red; exit 1 }
Write-Host "TOUS LES TESTS AUTOMATIQUES SONT OK." -ForegroundColor Green; exit 0
