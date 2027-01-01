<#
  Validation des fichiers de données data\*.json (Nuage Games).
  Aucune dépendance (PowerShell 5.1+). Code de sortie : 0 = OK, 1 = erreurs.

  Usage :  powershell -ExecutionPolicy Bypass -File tools\validate-data.ps1 [-Root .] [-Strict]
    -Strict : les avertissements (doublons de texte) deviennent des erreurs.

  Contrôles :
   - JSON valide, schéma connu ("nuage-games/<type>@<version>"), champ "game" cohérent avec le fichier
   - identifiants uniques (dans le fichier ET dans tout le dépôt), au format <jeu>-NNN
   - champs obligatoires présents et non vides, selon le type de jeu
   - catégories valides (liste "categories" déclarée dans le fichier)
   - niveaux de difficulté entiers entre 1 et "levels" (10 par défaut)
   - doublons de contenu (texte normalisé, ordre indifférent pour "pref")
   - ressources référencées (champs image / sound / icon) existantes dans le dépôt
#>
param([string]$Root = (Join-Path $PSScriptRoot '..'), [switch]$Strict)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path $Root).Path
$errors = New-Object System.Collections.ArrayList
$warns  = New-Object System.Collections.ArrayList
function Err($f,$m){ [void]$errors.Add("ERREUR  [$f] $m") }
function Warn($f,$m){ [void]$warns.Add("AVERT.  [$f] $m") }
function Norm([string]$s){
  $d = $s.ToLowerInvariant().Normalize([Text.NormalizationForm]::FormD)
  $sb = New-Object Text.StringBuilder
  foreach($c in $d.ToCharArray()){ if([Globalization.CharUnicodeInfo]::GetUnicodeCategory($c) -ne 'NonSpacingMark'){ [void]$sb.Append($c) } }
  return (($sb.ToString() -replace '[^a-z0-9]+',' ').Trim())
}
function IsText($v){ return ($v -is [string]) -and ($v.Trim().Length -gt 0) }

# Champs obligatoires par type de jeu (schéma standardisé : voir docs/data-schema.md)
$schemas = @{
  'pref'  = @{ list='questions'; required=@('id','category','a','b'); categories=$true }
  'quiz'  = @{ list='questions'; required=@('id','category','subject','level','question','answer'); categories=$true; levels=$true }
  'words' = @{ list='items';     required=@('id','text') }
  'people'= @{ list='items';     required=@('id','category','name'); categories=$true }
  'values'= @{ list='themes';    required=@('key','title','question','unit') }
  'estimate'= @{ list='items';   required=@('id','question','unit') }
  'order'   = @{ list='items';   required=@('id','title','order') }
  'sounds'  = @{ list='items';   required=@('id','name','group','file','license') }
  'scale'   = @{ list='items';   required=@('id','left','right') }
  'lexicon' = @{ list='items';   required=@('id','word','grammar','definition') }
  'choice'  = @{ list='items';   required=@('id','theme','question','answers','source') }
  'prompts' = @{ list='items';   required=@('id','kind','text') }
  'timeline'= @{ list='items';   required=@('id','text','explanation') }
}
# Particularités de certains jeux (type "words" partagé) : champs obligatoires et contrôles de forme
$gameReq   = @{ 'lelien' = @('id','title','answer','clues'); 'motinterdit' = @('id','text','forbidden'); '10secondes' = @('id','text','target'); 'intrus' = @('id','text','near'); 'echo' = @('id','text','level') }
$gameShape = @{ 'lelien' = @{ field='clues'; count=4 }; 'motinterdit' = @{ field='forbidden'; count=5 }; 'quizeclair' = @{ field='answers'; count=4 } }
$allIds = @{}
$files = Get-ChildItem (Join-Path $Root 'data') -Filter *.json -File -ErrorAction SilentlyContinue
if(-not $files){ Err 'data' 'aucun fichier .json trouvé'; }
foreach($file in $files){
  $f = $file.Name
  try { $doc = [IO.File]::ReadAllText($file.FullName,[Text.Encoding]::UTF8) | ConvertFrom-Json } catch { Err $f "JSON invalide : $($_.Exception.Message)"; continue }
  if($doc.schema -notmatch '^nuage-games/([a-z]+)@(\d+)$'){ Err $f "champ 'schema' manquant ou mal formé (attendu : nuage-games/<type>@<n>)"; continue }
  $type = $Matches[1]
  if(-not $schemas.ContainsKey($type)){ Err $f "type de schéma inconnu : $type"; continue }
  $sch = $schemas[$type]
  $expected = [IO.Path]::GetFileNameWithoutExtension($f)
  if($doc.game -ne $expected){ Err $f "champ 'game' ('$($doc.game)') différent du nom de fichier ('$expected')" }
  if($type -eq 'values'){
    # thèmes contenant des éléments { id, name, value } (jeu "Plus ou moins ?")
    $themes = @($doc.themes); if(-not $themes.Count){ Err $f "liste 'themes' absente ou vide"; continue }
    $keys = @{}; $vids = @{}; $total = 0
    foreach($th in $themes){
      foreach($r in $sch.required){ if(-not (IsText $th.$r)){ Err $f "thème '$($th.key)' : champ manquant ou vide '$r'" } }
      if($null -ne $th.format -and $th.format -ne 'year'){ Err $f "thème '$($th.key)' : format inconnu '$($th.format)' (attendu : year)" }
      if($th.key -and $keys.ContainsKey([string]$th.key)){ Err $f "clé de thème en double : $($th.key)" } else { $keys[[string]$th.key]=1 }
      $its = @($th.items); if($its.Count -lt 2){ Err $f "thème '$($th.key)' : au moins 2 éléments requis" }
      $names = @{}
      foreach($it in $its){
        $total++; $id=[string]$it.id; $w="thème '$($th.key)' ($id)"
        if($id -notmatch "^$([regex]::Escape($expected))-\d{3,}$"){ Err $f "$w identifiant mal formé" }
        if($vids.ContainsKey($id)){ Err $f "$w identifiant en double" } else { $vids[$id]=1 }
        if($allIds.ContainsKey($id) -and $allIds[$id] -ne $f){ Err $f "$w identifiant déjà utilisé dans $($allIds[$id])" } else { $allIds[$id]=$f }
        if(-not (IsText $it.name)){ Err $f "$w nom manquant ou vide" }
        elseif($names.ContainsKey((Norm $it.name))){ $m="$w doublon de nom dans le thème"; if($Strict){ Err $f $m } else { Warn $f $m } } else { $names[(Norm $it.name)]=1 }
        $v=$it.value
        if(-not ($v -is [int] -or $v -is [long] -or $v -is [double] -or $v -is [decimal])){ Err $f "$w valeur numérique manquante ou invalide : '$v'" }
        elseif($v -lt 0){ Err $f "$w valeur négative : $v" }
      }
    }
    Write-Host ("{0,-14} type={1,-6} éléments={2}" -f $f,$type,$total)
    continue
  }
  $items = $doc.($sch.list)
  if($null -eq $items -or @($items).Count -eq 0){ Err $f "liste '$($sch.list)' absente ou vide"; continue }
  $cats = @(); if($sch.categories){ $cats = @($doc.categories); if(-not $cats.Count){ Err $f "liste 'categories' absente" } }
  $maxLevel = 10; if($doc.levels){ $maxLevel = [int]$doc.levels }
  $ids = @{}; $texts = @{}; $n = 0; $subjects = @{}; $years = @{}
  if($type -eq 'quiz'){
    # categoryDefs : une définition (id, name, icon, color) par catégorie déclarée
    $defIds = @($doc.categoryDefs | % { $_.id })
    foreach($c in $cats){ if($defIds -notcontains $c){ Err $f "catégorie '$c' sans définition dans 'categoryDefs'" } }
    if(@($doc.levelNames).Count -ne $maxLevel){ Err $f "'levelNames' doit contenir $maxLevel noms" }
    if(@($doc.challenges).Count -lt 1){ Err $f "liste 'challenges' absente ou vide" }
  }
  foreach($it in @($items)){
    $n++; $where = "#$n"
    $req = $sch.required; if($gameReq.ContainsKey($expected)){ $req = $gameReq[$expected] }
    foreach($r in $req){
      $v = $it.$r
      if($v -is [array]){ if($v.Count -eq 0 -or ($v | ? { -not (IsText $_) })){ Err $f "$where liste vide ou contenant une valeur vide : '$r'" } }
      elseif($r -eq 'level'){ }   # entier : contrôlé plus bas (bloc "levels")
      elseif($r -eq 'target'){ if(-not (($v -is [int] -or $v -is [long]) -and $v -ge 1)){ Err $f "$where objectif invalide : '$v' (entier >= 1 attendu)" } }
      elseif(-not (IsText $v)){ Err $f "$where champ manquant ou vide : '$r'" }
    }
    if($gameShape.ContainsKey($expected)){ $sh = $gameShape[$expected]; $arr = @($it.($sh.field)); if($arr.Count -ne $sh.count){ Err $f "$where '$($sh.field)' doit contenir $($sh.count) éléments (trouvé : $($arr.Count))" } }
    $id = [string]$it.id
    if($id){
      $where = "#$n ($id)"
      if($id -notmatch "^$([regex]::Escape($expected))-\d{3,}$"){ Err $f "$where identifiant mal formé (attendu : $expected-NNN)" }
      if($ids.ContainsKey($id)){ Err $f "$where identifiant en double" } else { $ids[$id]=1 }
      if($allIds.ContainsKey($id) -and $allIds[$id] -ne $f){ Err $f "$where identifiant déjà utilisé dans $($allIds[$id])" } else { $allIds[$id]=$f }
    }
    if($sch.categories -and (IsText $it.category) -and ($cats -notcontains $it.category)){ Err $f "$where catégorie invalide : '$($it.category)'" }
    if($sch.levels){
      $lv = $it.level
      if(-not (($lv -is [int] -or $lv -is [long]) -and $lv -ge 1 -and $lv -le $maxLevel)){ Err $f "$where niveau de difficulté invalide : '$lv' (attendu : entier 1..$maxLevel)" }
    }
    if($type -eq 'quiz'){
      # contrôles propres au quiz : sujet rattaché, 10 niveaux par sujet (vérifiés après la boucle)
      if(-not (IsText $it.subjectId)){ Err $f "$where 'subjectId' manquant" }
      else {
        if(-not $subjects.ContainsKey($it.subjectId)){ $subjects[$it.subjectId] = @{ cat=$it.category; subject=$it.subject; levels=@{} } }
        $sj = $subjects[$it.subjectId]
        if($sj.cat -ne $it.category -or $sj.subject -ne $it.subject){ Err $f "$where incohérent avec le sujet $($it.subjectId)" }
        if($sj.levels.ContainsKey([int]$it.level)){ Err $f "$where niveau $($it.level) en double dans le sujet $($it.subjectId)" } else { $sj.levels[[int]$it.level] = 1 }
      }
    }
    if($expected -eq 'cheveux'){
      # chaque personnage doit avoir ses deux photos dans le dépôt (coiffure et photo complète), leur crédit et des alias en liste
      foreach($k in 'image','photo'){
        if(-not (IsText $it.$k)){ Err $f "$where champ '$k' manquant" }
        elseif(-not (Test-Path (Join-Path $Root $it.$k) -PathType Leaf)){ Err $f "$where ressource inexistante ($k) : $($it.$k)" }
      }
      foreach($k in 'author','license','source'){ if(-not (IsText $it.credit.$k)){ Err $f "$where crédit photo incomplet : '$k' manquant" } }
      if($null -eq $it.aliases){ Err $f "$where champ 'aliases' absent (liste, éventuellement vide)" }
    }
    if($type -eq 'estimate'){
      # À la louche : bornes du curseur cohérentes et réponse dans l'intervalle
      $nums = $true; foreach($k in 'min','max','step','answer'){ if(-not ($it.$k -is [int] -or $it.$k -is [long] -or $it.$k -is [double] -or $it.$k -is [decimal])){ Err $f "$where champ numérique manquant ou invalide : '$k'"; $nums=$false } }
      if($nums){
        if($it.min -ge $it.max){ Err $f "$where 'min' doit être inférieur à 'max'" }
        if($it.step -le 0){ Err $f "$where 'step' doit être positif" }
        if($it.answer -lt $it.min -or $it.answer -gt $it.max){ Err $f "$where la réponse ($($it.answer)) est hors de l'intervalle [$($it.min) ; $($it.max)]" }
      }
    }
    if($type -eq 'order'){
      # Dans l'ordre : exactement 5 éléments nommés, valeurs numériques toutes différentes
      $oi = @($it.items)
      if($oi.Count -ne 5){ Err $f "$where 'items' doit contenir 5 éléments (trouvé : $($oi.Count))" }
      $vals=@{}; $nms=@{}
      foreach($o in $oi){
        if(-not (IsText $o.name)){ Err $f "$where élément sans nom" }
        elseif($nms.ContainsKey((Norm $o.name))){ Err $f "$where nom en double : $($o.name)" } else { $nms[(Norm $o.name)]=1 }
        if(-not ($o.value -is [int] -or $o.value -is [long] -or $o.value -is [double] -or $o.value -is [decimal])){ Err $f "$where valeur invalide pour '$($o.name)'" }
        elseif($vals.ContainsKey([string]$o.value)){ Err $f "$where deux éléments ont la même valeur ($($o.value)) : classement ambigu" } else { $vals[[string]$o.value]=1 }
      }
    }
    if($type -eq 'timeline'){
      # La Frise express : thème déclaré, année entière, unique dans le thème
      if(@($doc.themes | % { $_.key }) -notcontains $it.theme){ Err $f "$where thème inconnu : '$($it.theme)'" }
      $yk = "$($it.theme)|$($it.year)"
      if(-not ($it.year -is [int] -or $it.year -is [long])){ Err $f "$where 'year' doit être un entier" }
      elseif($years.ContainsKey($yk)){ Err $f "$where année en double dans le thème : $yk" } else { $years[$yk]=1 }
    }    foreach($res in 'image','sound','icon'){
      $p = $it.$res
      if(IsText $p){ if(-not (Test-Path (Join-Path $Root $p) -PathType Leaf)){ Err $f "$where ressource inexistante ($res) : $p" } }
    }
    # doublons de contenu
    $key = $null
    if($type -eq 'pref' -and (IsText $it.a) -and (IsText $it.b)){
      $pair = @((Norm $it.a),(Norm $it.b)) | Sort-Object
      $key = $pair -join '|'
      if((Norm $it.a) -eq (Norm $it.b)){ Err $f "$where les deux options sont identiques" }
    } elseif($type -eq 'quiz' -and (IsText $it.question)){ $key = Norm $it.question }
    elseif($type -eq 'words' -and (IsText $it.text)){
      $key = Norm $it.text
      if($expected -eq 'intrus' -and (Norm $it.near) -eq $key){ Err $f "$where le mot proche est identique au mot" }
    }
    elseif($type -eq 'words' -and (IsText $it.title)){ $key = Norm $it.title }
    elseif($type -eq 'people' -and (IsText $it.name)){ $key = Norm $it.name }
    elseif($type -eq 'estimate' -and (IsText $it.question)){ $key = Norm $it.question }
    elseif($type -eq 'order' -and (IsText $it.title)){ $key = (Norm $it.title)+'|'+(Norm $it.order) }
    elseif($type -eq 'timeline' -and (IsText $it.text)){ $key = Norm $it.text }
    elseif($type -eq 'lexicon' -and (IsText $it.word)){ $key = Norm $it.word }
    elseif($type -eq 'scale' -and (IsText $it.left) -and (IsText $it.right)){
      $key = (@((Norm $it.left),(Norm $it.right)) | Sort-Object) -join '|'
      if((Norm $it.left) -eq (Norm $it.right)){ Err $f "$where les deux extrêmes sont identiques" }
    }
    if($key){
      if($texts.ContainsKey($key)){ $m = "$where doublon de contenu avec $($texts[$key])"; if($Strict){ Err $f $m } else { Warn $f $m } }
      else { $texts[$key] = $id }
    }
  }
  if($type -eq 'quiz'){
    $i = 0
    foreach($k in $subjects.Keys){ $i++; $sj=$subjects[$k]; if($sj.levels.Count -ne $maxLevel){ Err $f "sujet $k : $($sj.levels.Count) niveau(x) au lieu de $maxLevel" } }
  }
  Write-Host ("{0,-14} type={1,-6} éléments={2}" -f $f,$type,@($items).Count)
}
$warns | % { Write-Host $_ -ForegroundColor Yellow }
$errors | % { Write-Host $_ -ForegroundColor Red }
if($errors.Count){ Write-Host "`nÉCHEC : $($errors.Count) erreur(s), $($warns.Count) avertissement(s)." -ForegroundColor Red; exit 1 }
Write-Host "`nOK : aucune erreur ($($warns.Count) avertissement(s))." -ForegroundColor Green
exit 0
