# Nuage Games — architecture

Statut : **migration progressive**. Migrés : le pilote `pref.html`, le **lot B** (`plusoumoins`), le **lot C** (CSS et fonctions communes) et le **lot A** (`quidenous`, `intrus`, `bombe`,
`10secondes`, `motinterdit`, `lelien`, `personnagemystere`). Les **lots D** (`quiz`) et **E** (`cheveux`) sont faits. Reste inchangé : `index`.

## 1. Diagnostic initial (audit du dépôt)

| Jeu | Fichier | Taille | Données intégrées au HTML | Volume |
|---|---|---|---|---|
| Haircut | `cheveux.html` | 27 Ko, 2 scripts | `PEOPLE` (nom, alias, 6 thèmes) | 100 personnes |
| Cruel dilemme | `pref.html` | 17 Ko | `Q` | 100 questions (paires A/B) |
| Qui de nous ? | `quidenous.html` | 6 Ko | `S` | 30 affirmations |
| L'Intrus | `intrus.html` | 5 Ko | `W` | 36 mots |
| La Bombe | `bombe.html` | 6 Ko | `C` | 35 catégories |
| Mot interdit | `motinterdit.html` | 6 Ko | `D` | 35 cartes (1 mot + 5 interdits) |
| 10 secondes chrono | `10secondes.html` | 5 Ko | `C` | 32 catégories |
| Plus ou moins ? | `plusoumoins.html` | 7 Ko | `T` | 3 thèmes, 63 valeurs |
| Le lien | `lelien.html` | 6 Ko | `D` | 24 énigmes (4 indices) |
| Personnage mystère | `personnagemystere.html` | 6 Ko | `D` | 60 personnages (liste brute) |
| Le Grand Défi | `quiz.html` | 79 Ko, 1 240 lignes | `RAW` | 360 questions (36 sujets x 10 niveaux) |
| Accueil | `index.html` | 23 Ko | illustrations SVG animées | — |

Constats :

1. **Données dans le HTML** : 100 % des questions sont dans le JavaScript de chaque page. Total : environ 880 éléments de contenu.
2. **Images Base64** : aucune (0 occurrence `data:image/...;base64`). Les illustrations sont des SVG inline.
3. **Dépendances externes** (seulement `cheveux.html`) : `face-api.js` et ses modèles depuis `cdn.jsdelivr.net`, puis
   l'API Wikipedia/Wikimedia Commons pour les photos. Ce jeu ne fonctionne donc pas hors connexion.
4. **Fonctions dupliquées** : `shuffle` (5 copies : lelien, motinterdit, personnagemystere, plusoumoins, quidenous, et pref),
   saisie des joueurs `chips` (3 copies : bombe, intrus, quidenous), bips WebAudio (bombe, quiz), compte à rebours (motinterdit, 10secondes, personnagemystere, pref).
5. **CSS dupliqué** : les 8 jeux récents partagent le même squelette (`body`, `header`, `.card`, `button`, `input`, `.chips`, `.hide`) copié 8 fois (environ 25 lignes chacun).
6. **Dépendances entre fichiers** : aucune entre jeux. `index.html` pointe vers 11 pages par des liens relatifs.
7. **Persistance** : `localStorage` utilisé par `plusoumoins.html` (record) et `quiz.html` (partie, préférences). `pref.html` n'enregistre aucun score.
8. **Risques de régression** : liens publics (`pref.html`, etc.) à conserver ; `fetch()` impossible en `file://` (voir 5) ;
   chemins relatifs à respecter sur GitHub Pages (sous-dossier du dépôt) ; `quiz.html` volumineux, à migrer en dernier.

## 2. Architecture cible

```
/
├── index.html                  accueil (URL inchangée)
├── pref.html, cheveux.html …   une page par jeu : URL publique conservée, simple coquille HTML
├── games/<jeu>/<jeu>.js|.css   moteur et styles propres à un jeu
├── data/<jeu>.json             questions / contenus, un fichier par jeu, schéma versionné
├── shared/
│   ├── js/common.js            chargement JSON, erreurs, shuffle, saisie des joueurs, échappement HTML
│   └── css/base.css            squelette CSS commun des 8 jeux « arcade » (variables CSS pour les variantes)
├── assets/<jeu>/               images, sons, icônes (photos de Haircut)
├── tools/
│   ├── validate-data.ps1       contrôle qualité des données
│   ├── serve.ps1               serveur HTTP local (comme GitHub Pages)
│   └── test-site.ps1           tests HTTP automatisés
└── docs/                       cette documentation et le schéma des données
```

Principes : pas de backend, pas de base de données, pas de dépendance (ni npm ni CDN), sauf pour le mode « Chacun son téléphone » (voir « Salons ») ;
chemins **relatifs** (compatible GitHub Pages sous `https://<user>.github.io/<repo>/`) ;
une page HTML par jeu reste l'URL publique, seul son contenu est allégé.

## 3. Schéma de données

Chaque fichier `data/<jeu>.json` commence par `schema` (`nuage-games/<type>@<version>`) et `game` (= nom du fichier).
Chaque élément a un `id` unique `<jeu>-NNN`. Détail et types prévus : `docs/data-schema.md`.

## 4. Jeu pilote migré : `pref.html`

| Avant | Après |
|---|---|
| `pref.html` : 325 lignes (HTML + CSS + JS + 100 questions) | `pref.html` : coquille HTML (~60 lignes) |
| CSS en `<style>` | `games/pref/pref.css` (identique, ligne à ligne) |
| JS en `<script>` | `games/pref/pref.js` (identique, sauf 2 changements ci-dessous) |
| `const Q = [[a, b], …]` | `data/pref.json` (100 questions avec `id`), converties sans modification de texte |
| — | `shared/js/common.js` : `NuageGames.loadJSON`, `NuageGames.showError` |

Changements dans le JavaScript (les seuls) :

1. `const Q = [...]` devient `let Q = []`, rempli après `fetch('data/pref.json')` ; `start()` est appelé à la fin du chargement.
2. `choose()` ignore les clics tant que le jeu n'est pas chargé (`!deck.length`).
3. En cas d'échec de chargement, un message lisible s'affiche au lieu d'une page vide.

Règles, interface, animations, raccourcis clavier et URL (`pref.html`) sont inchangés.

## 5. Tests

Automatisés (`powershell -ExecutionPolicy Bypass -File tools\test-site.ps1`) :
liens depuis `index.html` (11 pages en HTTP 200), `pref.html` et ses 4 ressources, types MIME,
JSON valide à 100 questions, absence d'URL absolue, validation des données, autres jeux toujours servis.

Validation des données (`tools\validate-data.ps1`) : JSON valide, schéma, `id` uniques et bien formés (dans le fichier et dans le dépôt),
champs manquants, catégories invalides, niveaux hors 1..10, doublons de contenu, ressources inexistantes.

Vérifications faites dans un navigateur pendant la migration (non automatisées dans le dépôt, pas de navigateur sans tête disponible) :
empreinte identique (43 éléments, positions, tailles, styles calculés) entre l'ancienne et la nouvelle `pref.html` à 1 280 px et à 375 px,
aucun message dans la console, choix / suivante / mélanger / clavier OK, 100 questions uniques dans le tirage, message d'erreur si le JSON est absent.

**À vérifier manuellement** : rendu sur un vrai smartphone (tactile, orientation), Safari/iOS, publication réelle sur GitHub Pages
(chemin du dépôt, cache), ouverture en `file://` (désormais impossible : utiliser `tools\serve.ps1`).
`pref.html` n'a pas de score à sauvegarder : ce point ne s'applique pas à ce jeu.

## 5 bis. Lot A (7 jeux simples)

Pour chaque jeu : `<jeu>.html` (URL conservée, coquille HTML), `games/<jeu>/<jeu>.css` (CSS identique), `games/<jeu>/<jeu>.js`,
`data/<jeu>.json` (schéma `words@1`, id `<jeu>-NNN`). Le JS est l'original ; seul le tableau de données est remplacé par
un chargement via `NuageGames.boot('data/<jeu>.json', …)` (la page reste invisible quelques millisecondes pendant le chargement ;ensuite tout est identique). Les 7 jeux : 252 éléments migrés sans modification de texte.

| Jeu | Données | Champs JSON |
|---|---|---|
| quidenous | 30 | `text` |
| intrus | 36 | `text`, `near` |
| bombe | 35 | `text` |
| 10secondes | 32 | `text`, `target` |
| motinterdit | 35 | `text`, `forbidden` (5 mots) |
| lelien | 24 | `title`, `clues` (4), `answer` |
| personnagemystere | 60 | `text` (le doublon éventuel reste filtré par le JS, comme avant) |

Vérification avant/après (navigateur, ancienne et nouvelle page chargées côte à côte avec le même `Math.random` initialisé) :
données identiques (comparaison du tableau JS d'origine et du tableau chargé), mise en page et styles calculés identiques à 1 000 px et 375 px,
parcours de jeu scripté identique étape par étape, aucune erreur JavaScript.

## 5 ter. Lot B (`plusoumoins`)

`plusoumoins.html` (URL conservée), `games/plusoumoins/plusoumoins.css|js`, `data/plusoumoins.json` (schéma `values@1` : 3 thèmes,
63 valeurs `{id, name, value}` ; les clés `pop`/`haut`/`long` et l'ordre sont conservés). Le JS est l'original ; `T` est reconstruit à partir du JSON
au chargement (`NuageGames.boot(…, 'themes')`). La clé `localStorage` `pm_best` (record) est inchangée : les records existants restent valables.
Vérifié : tableau `T` identique à l'original, mise en page identique (1 000 px et 375 px), parcours scripté identique, aucune erreur JS, record écrit sous `pm_best`.
Le validateur contrôle les clés de thème, les ids, les noms, les valeurs numériques positives et les doublons de nom.

## 5 quater. Lot C (CSS et fonctions communes)

- `shared/css/base.css` : reset, `body` (police, couleur), `header`, `main`, `.card`, `button`, `button.alt`, `.hide`. Les petites variantes entre jeux
  (largeur 720/760 px, marges, remplissage des boutons) sont portées par des variables CSS déclarées en tête du CSS de chaque jeu (`:root{--card-pad:24px;…}`).
  Utilisé par quidenous, intrus, bombe, 10secondes, motinterdit, lelien, personnagemystere, plusoumoins ; `pref` (mise en page différente) ne l'utilise pas.
  Environ 55 lignes de CSS dupliquées supprimées.
- `NuageGames.shuffle` remplace 6 copies de la fonction (même algorithme, même résultat avec le même générateur aléatoire).
- `NuageGames.playerSetup` remplace 3 copies de la saisie des joueurs (quidenous, intrus, bombe). Seul changement de comportement : les prénoms sont
  désormais échappés avant d'être insérés dans la page (un prénom contenant du HTML ne peut plus casser l'affichage).
- Non mutualisé : les bips audio (seul `bombe` les utilise parmi les jeux migrés ; `quiz` en a une autre version, non fusionnée au lot D : le code de `quiz` est repris à l'identique)
  et les comptes à rebours (4 variantes différentes de rythme et d'affichage).
- Vérification : les 9 jeux concernés, ancienne page (branche `main`) et nouvelle page côte à côte : mise en page et styles calculés identiques à 1 000 px et 375 px,
  données identiques, parcours scripté identique, aucune erreur JS.

## 5 quinquies. Lot D (quiz)

- `quiz.html` devient une coquille (en-tête, structure de la page, 2 scripts). CSS dans `games/quiz/quiz.css`, moteur dans `games/quiz/quiz.js` (code repris à l'identique, simplement enveloppé dans `NuageGames.boot`).
- `data/quiz.json` (schéma `quiz@1`) : 360 questions à plat (`id` `quiz-NNN`, `subjectId`, `category`, `subtopic`, `subject`, `adult`, `level`, `question`, `answer`, `explanation` facultative),
  plus `categoryDefs` (18 catégories : nom, icône, couleur, drapeau « fun »), `challenges` (12 défis) et `levelNames` (10 niveaux).
- `subjectId` conserve les anciens identifiants internes (`geo-01`, …) : les parties sauvegardées (`gd_save`) et l'historique (`gd_seen`) restent valides. Les clés `gd_*` sont inchangées.
- Le validateur contrôle en plus : sujet rattaché à chaque question, 10 niveaux distincts par sujet, définition de chaque catégorie, 10 noms de niveaux, défis présents. Il corrige au passage un contrôle `level` qui exigeait un texte au lieu d'un entier.
- Vérification : anciennes et nouvelles pages côte à côte (générateur aléatoire fixé) : données identiques (catégories, 360 questions, défis, niveaux), parcours scripté identique pour les 5 modes, mise en page et styles identiques à 1 000 px et 375 px, aucune erreur JS.

## 5 sexies. Lot E (cheveux / Haircut)

- `cheveux.html` devient une coquille ; CSS dans `games/cheveux/cheveux.css`, logique dans `games/cheveux/cheveux.js` (code repris à l'identique, enveloppé dans `NuageGames.boot`).
- `data/cheveux.json` (schéma `people@1`) : 100 personnages (`id` `cheveux-NNN`, `category`, `name`, `aliases`, `wikipedia` = titre de page Wikipédia EN ou `null`,
  `commons` = fichier Wikimedia Commons ou `null`) et 6 `themes` (catégorie + icône). Les photos ne sont pas stockées dans le dépôt : elles sont récupérées à l'exécution, comme avant.
- **Décision CDN : conservée.** `face-api` (et ses modèles) reste chargé depuis `cdn.jsdelivr.net` : l'embarquer ajouterait plusieurs Mo de fichiers tiers au dépôt et modifierait
  le comportement de chargement, ce qui sort du périmètre « sans changement ». À reconsidérer si le jeu doit fonctionner hors connexion ou si la disponibilité du CDN devient un risque (voir limites).
- Le validateur exige pour chaque personnage une source de photo (`wikipedia` ou `commons`), un `commons` commençant par `File:` et une liste `aliases`. `test-site.ps1` ne teste pas la disponibilité du CDN.
- Vérification : données identiques (100 personnages, 6 thèmes) ; accueil et écran des thèmes identiques à 1 000 px et 375 px ; partie réelle jouée sur l'ancienne et la nouvelle page
  (photos chargées, détection de visage, réponse acceptée, score 1/1, aucune erreur JS). Les API Wikimedia limitent parfois les requêtes rapprochées : un message d'erreur « Impossible de charger les photos » peut alors apparaître, sur l'ancienne comme sur la nouvelle page.

**Mise à jour (photos stockées).** Haircut n'utilise plus ni `face-api` ni les API Wikimedia. Les photos, choisies une par une sur Wikimedia Commons pour leur coiffure, sont recadrées et rangées dans
`assets/cheveux/` : `<id>-coiffure.webp` (cheveux et front) et `<id>.webp` (photo complète). `data/cheveux.json` compte 125 personnages ; `wikipedia` et `commons` sont remplacés par `image`, `photo` et `credit`.
Les identifiants des personnages conservés n'ont pas changé, les nouveaux commencent à `cheveux-101`. L'auteur et la licence s'affichent après chaque réponse et dans « Crédits photos » (écran des thèmes).
Pour ajouter un personnage : une photo Commons sous licence libre, ses deux fichiers WebP, son crédit, puis `tools\validate-data.ps1`.

## 6. Problèmes restants / limites

- **`file://`** : `pref.html`, `plusoumoins.html` et les 7 jeux du lot A ne fonctionnent plus en double-clic (le navigateur bloque `fetch`). Sur GitHub Pages aucun impact.
- Le validateur est en PowerShell (pas de Node ni Python sur le poste) : à porter en Node si une CI GitHub Actions est souhaitée.
- Le CSS commun n'est pas encore extrait (voir plan).

## 7. Plan de migration des autres jeux (après validation)

| Lot | Jeux | Travail | Risque |
|---|---|---|---|
| A | `quidenous`, `intrus`, `bombe`, `10secondes`, `motinterdit`, `lelien`, `personnagemystere` | **Fait** (JSON, CSS et JS extraits). Reste à mutualiser `shuffle`, la saisie des joueurs et les sons dans `shared/` (lot C). | Faible |
| B | `plusoumoins` | **Fait** (JSON `values@1`, clé `pm_best` conservée). | Faible |
| C | `shared/css/base.css` | **Fait** (voir 5 quater). | Moyen |
| D | `quiz` | **Fait** (voir 5 quinquies). | Moyen |
| E | `cheveux` | **Fait** (voir 5 sexies). Depuis, photos stockées dans `assets/cheveux/`, sans CDN ni API. | Élevé |
| F | `index.html` | Générer la grille depuis `data/games.json` (optionnel). | Faible |

Chaque lot : branche dédiée, empreinte visuelle avant/après, `tools\test-site.ps1` et `tools\validate-data.ps1` au vert, aucune URL cassée.

## Nouveaux jeux (alouche, dansordre, frise)

Trois jeux issus des propositions de l'audit suivent la même architecture que les autres : coquille `<jeu>.html` (`alouche.html`, `dansordre.html`, `frise.html`), `games/<jeu>/<jeu>.css|js`, données dans `data/<jeu>.json`
(schémas `estimate@1`, `order@1`, `timeline@1`, voir `docs/data-schema.md`), `base.css` et `common.js` partagés (saisie des joueurs, panneau « Aide et réglages »), mise en page compacte en paysage, carte animée sur `index.html`.
Le validateur (`tools/validate-data.ps1`) et les tests (`tools/test-site.ps1`) les couvrent.

**La Frise express en 3D** : les joueurs construisent une seule frise en y glissant une étiquette chacun leur tour, sur un ou plusieurs thèmes au choix. Une étiquette ratée passe au joueur suivant sans que sa date soit dévoilée. La scène est en CSS 3D, sans bibliothèque ni WebGL : la frise est enroulée sur un cylindre
(`put3d` convertit une abscisse `s` en angle), la bande est faite de facettes fixes dont seul le motif défile, et la boucle d'animation s'arrête dès que plus rien ne bouge.
On peut aussi jouer sans glisser (toucher un emplacement puis « Poser ici », ou flèches et Entrée), et `prefers-reduced-motion` supprime les animations.
Trois modes : **Standard** ; **Revanche** (la date reste cachée, le joueur suivant peut replacer l'étiquette : +2 s'il a raison, −2 sinon ; si le précédent avait raison il garde son point ; si les deux se trompent, l'étiquette passe au joueur d'après) ;
**No Limit** (la n-ième bonne réponse d'affilée met n points en jeu, encaissés en s'arrêtant et perdus au premier raté). La « Vue d'en haut » (`drawOver`) déroule toute la frise en lacets sur un plan incliné, ajusté à l'écran.

## Fonctions communes ajoutées (amélioration Top 10)

`shared/js/common.js` fournit désormais, en plus de `loadJSON`, `boot`, `esc`, `shuffle`, `playerSetup` et `showError` :

- `NuageGames.panel({rules, roles, options, onChange})` : les deux boutons de l'en-tête, « ? » (règles) et curseurs (réglages). Voir « Règles, réglages et rôles ».
- `NuageGames.signal(texte)` : signal de fin de chrono (bandeau, annonce pour lecteur d'écran, bips, vibration) ; `NuageGames.beep`, `NuageGames.announce`, `NuageGames.soundOn`.
- `NuageGames.keepAwake(true|false)` : empêche la mise en veille pendant une manche (Wake Lock, repli silencieux).
- `playerSetup` rend les pastilles de joueurs accessibles au clavier et étiquette le champ « Prénom ».

## Fonctions communes ajoutées (amélioration Top 10)

`shared/js/common.js` fournit désormais, en plus de `loadJSON`, `boot`, `esc`, `shuffle`, `playerSetup` et `showError` :

- `NuageGames.panel({rules, roles, options, onChange})` : les deux boutons de l'en-tête, « ? » (règles) et curseurs (réglages). Voir « Règles, réglages et rôles ».
- `NuageGames.signal(texte)` : signal de fin de chrono (bandeau, annonce pour lecteur d'écran, bips, vibration) ; `NuageGames.beep`, `NuageGames.announce`, `NuageGames.soundOn`.
- `NuageGames.keepAwake(true|false)` : empêche la mise en veille pendant une manche (Wake Lock, repli silencieux).
- `playerSetup` rend les pastilles de joueurs accessibles au clavier et étiquette le champ « Prénom ».

`shared/css/base.css` contient la mise en page compacte pour smartphone en paysage (hauteur = 520 px) ; chaque jeu complète avec son propre bloc `@media` en fin de fichier CSS.

## Choix du mode de jeu

`NuageGames.modes(conteneur, {id, label, def, choices:[[valeur, libellé, explication]], keep, onChange})` affiche les modes ou thèmes d'un jeu sous forme de boutons radio et rend `{value()}`. Le dernier choix est mémorisé sur l'appareil (`opt`), sauf si `keep(valeur)` rend `false`, comme pour le thème Adultes de Cruel dilemme. Utilisé par Cruel dilemme, Mot interdit et À la louche.

## Joueurs enregistrés et statistiques

Tout est dans `localStorage`, sur l'appareil : `ng.players` (joueurs connus), `ng.group` (dernier groupe, repris d'office dans chaque jeu), `ng.who` (dernier joueur choisi dans les jeux sans liste) et `ng.log`
(une entrée par partie, 3 000 au plus). Rien n'est envoyé sur Internet. Le format est décrit dans `shared/js/common.js`.

- `NuageGames.playerSetup` enregistre les joueurs et propose ceux déjà connus. `NuageGames.who(conteneurs, {label, keep, many, onChange})` affiche un choix de joueur dans les jeux qui n'ont pas de liste ; avec `many`, on choisit plusieurs joueurs (`names()`), repris de `ng.group`.
- **Cruel dilemme** : la personne qui répond est tirée au sort à chaque question (`draw` dans `pref.js`). Tout le monde passe une fois avant un nouveau tour ; à trois joueurs ou plus, jamais deux fois de suite la même personne.
- `NuageGames.saveGame(jeu, scores, mesures)` enregistre une partie terminée et désigne les gagnants. `NuageGames.session(jeu)` sert aux jeux qui s'enchaînent en manches : `add(nom, mesures)` puis `end()`.
- Une mesure est un nombre additionné d'une partie à l'autre ; le préfixe `^` garde le maximum, et `ok@Thème` / `ko@Thème` donnent la réussite par thème.
- `statistiques.html` (`games/statistiques/`) lit ces données. Pour un nouveau jeu, ajouter une ligne à `GAMES` dans `statistiques.js`. La page permet aussi de renommer ou supprimer un joueur, et d'enregistrer ou de rouvrir une sauvegarde.
- Les noms par défaut (« Joueur 1 ») ne sont pas enregistrés.

## Refonte visuelle (décembre 2026)

Chaque jeu a son univers (couleurs, police de titre, décor) sur un socle commun. Les règles, les données et les clés `localStorage` n'ont pas changé.

- **Polices** : `shared/css/fonts.css` déclare toutes les polices, servies depuis `assets/fonts/` (WOFF2, licences dans `LICENCES.txt`). Le navigateur ne télécharge que celles utilisées par la page. La feuille est liée avant `base.css` sur toutes les pages.
- **Thème d'un jeu** : `shared/css/base.css` lit des variables déclarées dans le `:root` du CSS du jeu : `--bg`, `--ink`, `--display` et `--title` (titres), `--paper`, `--paper-ink`, `--paper-lip` (cartes), `--btn`, `--btn-ink`, `--btn-lip` et leurs équivalents `--alt…` (boutons), `--chip`, `--hot`, `--hot-ink` (accent), `--w` (largeur maximale). Les panneaux « Règles » et « Réglages » les reprennent.
- **Blocs communs** : `.actions` (bouton principal collé en bas de l'écran, `.two` et `.duo` pour deux boutons), `.fill` (occupe la hauteur libre), `.handoff` et `.who-big` (passage du téléphone), `.rows` et `.rw` (classements).
- **Joueurs** : `NuageGames.avatar(nom)` et `NuageGames.color(nom)` donnent à chacun la même couleur dans tous les jeux. Son numéro `c` est enregistré dans `ng.players`.
- **Animations** : `NuageGames.fx` (Web Animations), `tap` (vibration), `confetti` et `roll` (nombre qui défile). `NuageGames.calm` est vrai quand l'appareil demande moins d'animations ; ces fonctions s'y adaptent. Animer de préférence `transform` et `opacity`.
- **Accueil** : les illustrations hors écran sont mises en pause.
- **Dans l'ordre** : les étiquettes se glissent, ou se déplacent avec les boutons ▲▼ et le clavier.
- **La Frise express** : la préparation est répartie en trois onglets, et la teinte du décor suit l'époque affichée.

### Compléments (fin décembre 2026)

- **Pictogrammes** : `shared/js/icons.js` fournit `NuageGames.icon('🎬')`, le dessin au trait qui remplace un émoji de l'interface. Les fichiers de `data/` gardent leurs émojis ; un émoji sans dessin s'affiche tel quel. Pour un nouveau thème, ajouter une ligne dans ce fichier. Page à charger après `common.js`.
- **Confettis dessinés** : `NuageGames.confetti(couleurs, nombre, dessin)` accepte une fonction `dessin(couleur)` qui rend un SVG (mèches de cheveux dans Haircut).
- **L'Intrus** : le mot ne s'affiche que pendant l'appui sur le dessin du dossier (doigt, Entrée ou Espace). « Au suivant » s'active après une première lecture. Le mot s'affiche au-dessus du dossier, pour ne pas être caché par le doigt.
- **10 secondes chrono** : écran `#count`, décompte de trois fois 700 ms avant les 10 secondes.
- **Dans l'ordre** : au corrigé, `sortOut` part du meilleur classement de la manche et déplace les blocs un par un.
- **Accueil** : nombre de joueurs et durée (estimation) sont écrits à la main dans chaque tuile de `index.html`.

## Huit nouveaux jeux et accueil réorganisé (27 décembre 2026)

| Jeu | Page | Joueurs | Données | Univers et police |
|---|---|---|---|---|
| Duel éclair | `duel.html` | 2 | aucune | deux moitiés orange et bleue, Russo One |
| Le Bonbon piégé | `bonbon.html` | 2 | aucune | confiserie lilas, Titan One |
| Doigts emmêlés | `doigts.html` | 2 | aucune | tapis à pastilles, Baloo 2 |
| Matriochka (ancien Gobe-nuages) | `gobenuages.html` | 2 | aucune | laque russe et poupées peintes, Ruslan Display |
| Bras de fer | `brasdefer.html` | 2 | aucune | affiche de cirque, Alfa Slab One |
| Même longueur d'onde | `longueur.html` | 2 à 12 | `data/longueur.json` (`scale@1`) | radio des années 70, Righteous |
| Mytho Dico | `baratin.html` | 3 à 8 | `data/baratin.json` (`lexicon@1`) | dictionnaire surligné, Abril Fatface |
| Silence radio | `silence.html` | 2 à 5 | aucune | nuit, Sora |

- **`playerSetup({duo: true})`** : pour les jeux à deux. La paire est mémorisée dans `ng.duo`, sans toucher au dernier groupe (`ng.group`).
- **`NuageGames.quit(bouton, action)`** : sortie en deux appuis pour les écrans sans en-tête, où un doigt peut toucher la croix par erreur.
- **`.flat`** (`base.css`) : écran plein cadre pour le téléphone posé à plat entre les joueurs (Duel éclair, Doigts emmêlés, Silence radio). `.pips` : manches gagnées sous forme de ronds.
- **Duel éclair** : une micro-épreuve est une entrée de `GAMES` dans `duel.js` (`name`, `how`, `start`).
- **Doigts emmêlés** : deux doigts par joueur, un seul si l'écran en reconnaît moins de quatre (`navigator.maxTouchPoints`). Si le système annule les appuis, la manche recommence sans perdant.
- **Records** : `ng.doigts.record` (secondes tenues ensemble) et `ng.silence.record` (niveau atteint).

**Accueil** : les tuiles restent écrites à la main dans `index.html`, rangées en étagères (six depuis les sept jeux ci-dessous). Pour ajouter un jeu, copier une tuile dans son étagère et renseigner `data-min` et `data-max`.

- « Combien êtes-vous ? » filtre les tuiles sur ces deux attributs ; le choix dure le temps de la visite (`ng.nb`, `sessionStorage`).
- « Rejouer » reprend les quatre derniers jeux de `ng.log`. Le dé ouvre un jeu au hasard parmi ceux affichés.
- La classe `new` affiche la pastille « Nouveau » : la retirer quand le jeu ne l'est plus.

## Sept autres jeux (27 décembre 2026)

| Jeu | Page | Joueurs | Données | Univers et police |
|---|---|---|---|---|
| Palet givré | `palet.html` | 2 | aucune | patinoire, Racing Sans One |
| Ne réveille pas le dragon (ancien Jusqu'à l'orage) | `orage.html` | 2 à 8 | aucune | grotte au trésor, New Rocker |
| La Grande Galopade | `galopade.html` | 2 à 8 | aucune | hippodrome de village, Chango |
| Téléphone dessiné | `telephone.html` | 4 à 8 | `data/telephone.json` (`words@1`) | cahier et crayons, Caveat Brush |
| Pareil ! | `pareil.html` | 3 à 8 | `data/pareil.json` (`words@1`) | corde à linge, Shrikhand |
| Les Dés menteurs | `menteurs.html` | 2 à 6 | aucune | taverne de pirates, Pirata One |
| La Nuit la plus courte | `nuit.html` | 4 à 10 | aucune | conte en papier découpé, Berkshire Swash |

- **Palet givré** : table de 400 unités de large, physique à pas fixe (au moins 300 pas par seconde), dessin sur `canvas`. En paysage, les axes sont échangés (`axes`) et le joueur 0 est à droite.
- **Ne réveille pas le dragon** : chaque attente passe par une promesse, et `run` change à chaque manche pour abandonner la précédente. Le fond et les paupières du dragon lisent `--k`, le risque de doublon calculé sur les cartes restantes.
- **La Grande Galopade** : `simulate` calcule toute la course avant l'animation. Les caractères des animaux (`A`) ont été équilibrés par simulation : sans carte ciblée, chacun gagne entre 7 et 23 % des courses. À refaire si on change une vitesse.
- **Téléphone dessiné** : les dessins sont gardés en traits (720 × 720), en mémoire seulement. `souvenir` fabrique l'image de la chaîne sur l'appareil, partagée ou téléchargée ; rien n'est envoyé.
- **Pareil !** : `key` ignore accents, articles, majuscules et pluriels ; le groupe corrige le reste à la main.
- **Les Dés menteurs** : dans les deux modes, seul le joueur suivant peut crier « menteur » ou « pile-poil » (annonce exacte : un dé regagné, sans dépasser le nombre de départ ; sinon un dé perdu). Les règles existent en double, dans `games/menteurs/menteurs.js` (un téléphone) et `server/src/jeux/menteurs.js` (salon) : modifier les deux.
- **La Nuit la plus courte** : `mine` garde les cartes reçues, `now` les cartes après la nuit, les trois dernières places étant au centre. Le mode « Yeux fermés » utilise la synthèse vocale du navigateur (`speechSynthesis`) ; sans voix, le texte s'affiche et la nuit continue. En mode « De main en main », les échanges sont appliqués après le tour de table, et l'Insomniaque est remplacé par un villageois.

## Salons : une partie, plusieurs téléphones (29 décembre 2026)

Jeux : Les Dés menteurs, L'Équipage, Téléphone dessiné, Mytho Dico, L'Intrus, La Nuit la plus courte, L'Enquête, Le Grand Marché, Le Casse, La Guerre des toits, Le Quiz éclair, Quatre-quarts, Un seul écho, Pare-feu, Bal masqué, Mots en l'air, Allume-ciel, Les Mousses de l'espace, Les Sorciers rivaux, Abordage !, Monstres en ville, La Mallette. Le site reste statique ; un petit serveur (`server/`, Cloudflare Workers et Durable Objects) relie les téléphones. Le mode à un seul téléphone n'en dépend pas.

- **Activation** : `SERVER`, en tête de `shared/js/salon.js`, contient l'adresse du serveur. Vide, le mode n'apparaît nulle part.
- **`server/src/index.js`** : ouvre un salon (`POST /salons?jeu=…`) et y connecte un téléphone (`/salons/<CODE>`, WebSocket). Seules les pages du site et de `localhost` sont acceptées.
- **`server/src/salon.js`** : un salon par partie. Joueurs, absences, personne qui mène, effacement (30 minutes sans personne, 2 heures sans jeu, ou dès que tout le monde a quitté).
- **`server/src/jeux/<jeu>.js`** : règles d'un jeu, sans réseau : `min`, `max`, `options`, `start`, `act`, `waitsFor`, `drop`, `view`. `view` décide de ce que chaque joueur a le droit de voir : ne jamais y mettre un secret des autres.
- **`shared/js/salon.js`** : `NuageGames.salon({game, min, setup, show, options, describe, onState, onLeave})`, côté téléphone : entrée, QR code, salle d'attente, reconnexion. `shared/js/qrcode.js` (Kazuhiko Arase, licence MIT) n'est chargé que dans la salle d'attente.
- **Échanges** : le téléphone envoie un geste, le serveur le vérifie puis renvoie à chacun l'état complet qu'il peut voir. Un téléphone coupé retrouve donc sa partie sans rattrapage, grâce à un jeton secret gardé dans `ng.salon`.
- **Absences** : place gardée ; après une minute, si c'est son tour, les autres peuvent continuer sans ce joueur. On n'entre pas dans une partie commencée.
- **Statistiques** : enregistrées une seule fois, sur le téléphone qui a créé la partie.

Mise en ligne : Cloudflare est relié au dépôt, dossier racine `server`, projet `nuage-games-salons` (même nom que dans `wrangler.jsonc`). Chaque fusion dans `main` le met à jour.

Essais : dans `server/`, `npm install`, `npm test` (règles), puis `npm run dev` et `npm run test:salon` (téléphones simulés, site servi sur le port 8080 ; demande Playwright). Sur `localhost`, l'adresse du serveur se règle avec `localStorage["ng.salon.serveur"] = '"http://localhost:8787"'`.


### Quatre jeux où tout le monde joue en même temps

Téléphone dessiné, Mytho Dico, L'Intrus et La Nuit la plus courte se jouent à un seul téléphone (inchangé) ou chacun le sien. Règles : `server/src/jeux/{telephone,baratin,intrus,nuit}.js` ; affichage : `onState` dans `games/<jeu>/<jeu>.js`, où `net` est l'état du salon (`null` à un seul téléphone).

- **Mots** : le serveur importe `data/<jeu>.json`, donc un seul fichier à modifier. La pioche (`deck`) continue d'une partie à l'autre dans un même salon.
- **Absents** (`server/src/jeux/commun.js`) : attendus 20 secondes, puis la partie continue sans eux ; ils reprennent leur place en revenant. Si plus personne n'est connecté, tout se met en pause.
- **Réponses de `act`** : en plus de `true`, `false` et `"moi"`, un jeu peut renvoyer `{ say }` (réponse à ce seul téléphone), `{ keep }` (fichiers à ranger) ou `{ give, id }` (fichier demandé). `m.boss` dit si le geste vient de la personne qui mène.
- **Dessins** : quatre caractères par point, 32 Ko au plus, rangés à part de l'état (clé `pic<numéro>`) et envoyés seulement à qui a le droit de les voir. L'état échangé à chaque geste reste donc léger.
- **Téléphone dessiné** : une chaîne par joueur ; à l'étape s, le joueur i s'occupe de la chaîne i − s. Dessin non rendu : feuille blanche à inventer ; texte non rendu : le dessinateur suivant reprend la dernière phrase.
- **L'Intrus** : manches enchaînées, points `PTS`, mot deviné vérifié par `matches` (article, pluriel ou une faute acceptés).
- **La Nuit la plus courte** : `mine`, `moves` et `now` restent sur le serveur jusqu'à la fin. Pendant la nuit, seul le nombre de joueurs prêts est montré.
- **Essai complet** : `npm run test:simultanes` (cinq téléphones simulés, environ trois minutes).

### Mode conseillé (30 décembre 2026)

Dans les dix jeux qui ont les deux modes, `best: "un"` ou `best: "salon"` (option de `NuageGames.salon`) dit lequel est le plus adapté : la page s'ouvre dessus et son bouton porte la mention « Conseillé ». Aujourd'hui, « Un seul téléphone » pour L'Intrus, « Chacun son téléphone » pour les neuf autres. Une partie à reprendre passe avant : la page s'ouvre alors sur le mode de cette partie.

### Un seul téléphone pour un jeu de salon (30 décembre 2026)

Un seul écho, Mots en l'air, Quatre-quarts, Les Mousses de l'espace et La Guerre des toits se jouent aussi à un seul téléphone. `shared/js/solo.js` charge dans la page les mêmes règles que le serveur (`server/src/jeux/<jeu>.js`, importées à la demande) et donne à `onState` le même état qu'en salon, avec `solo: true`. Aucune règle n'est écrite deux fois, et `server/` n'a pas changé.

- **`NuageGames.solo({salon, min, max, turn, …})`** remplace `NuageGames.salon` dans la page et renvoie le même objet : `send`, `leave` et `once` vont au mode en cours. La liste des joueurs est ajoutée à l'écran de départ.
- **`turn(partie, …)`** dit qui regarde l'écran. Avec `key`, un écran « Prends le téléphone » passe d'abord ; sans `i`, tout le monde regarde et `s.me` vaut -2. Une validation (`ok`, `next`, `ready`) compte pour tous ceux qui regardent.
- **Temps** : limité seulement si `timed` est vrai (Quatre-quarts, négociation des toits), sinon `g.left` vaut `null`. Il s'arrête pendant le passage du téléphone et quand la page est cachée.
- **Reprise** : la partie est gardée deux heures dans `ng.solo.<jeu>` et proposée sur l'écran de départ.
- **Adaptations** : Mots en l'air, 6 joueurs au plus. Quatre-quarts, un seul auteur par manche (les autres gâteaux, vides, sont sautés). Mousses, on touche un visage pour prendre son vaisseau, les comètes sont visibles par tous. Toits, 2 ou 3 joueurs, négociation à voix haute ; à deux, la carte de trois sans le troisième clan, et pas de négociation.
- **Navigateurs** : Un seul écho, Mots en l'air et Quatre-quarts importent leur fichier JSON (`with { type: "json" }`) : Safari 17.2, Chrome 123 ou Firefox 138 au minimum. Le mode à plusieurs téléphones n'a pas cette limite.
- **Changer une règle** dans `server/src/jeux/` change donc les deux modes : lancer aussi `npm run test:solo` (parties entières, sans serveur de salons).

## L'Équipage (29 décembre 2026)

`equipage.html`, 4 à 8 joueurs, uniquement à plusieurs téléphones (`only: true` dans `NuageGames.salon`). Univers : dirigeable Belle Époque, police Limelight. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/equipage.js`. Phases `role`, `brief`, `fly`, `report`, `vote`, `final`, `end`. Chaque phase a une limite de temps, donc un absent ne bloque jamais la partie.
- **Contenus** : `server/src/jeux/equipage-postes.js`, huit postes de huit commandes. Les noms et les phrases doivent rester uniques (vérifié par `npm test`) et courts.
- **Temps réel** : un jeu peut définir `tick(g, heure)`, `due(g)` (prochaine échéance), `live(g)` (état enregistré toutes les 3 secondes au plus) et `presence(g, i, connecté)`. `server/src/salon.js` programme alors un réveil avec `setTimeout`. Un jeu qui ne les définit pas n'est pas concerné. `act` peut renvoyer `"moi"` : seul ce téléphone est mis à jour.
- **Secrets** : un incident dû au saboteur est identique à un incident dû au hasard. `view` ne donne jamais sa cause, ni le rôle des autres, avant la phase `end`.
- **Équilibrage** : `node test/equipage.sim.mjs [parties] [difficulté]` fait voler des équipages simulés. À relancer si on change une constante en tête de `equipage.js`.
- **Essai complet** : `npm run test:equipage` (cinq téléphones simulés, environ deux minutes).


## L'Enquête (29 décembre 2026)

`enquete.html`, 4 à 8 joueurs, uniquement à plusieurs téléphones. Univers : velours prune, clés dorées et saphir, police Yeseva One. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/enquete.js`. Phases `dossier`, puis trois manches de `search`, `talk`, `vote` et `ask`, puis `accuse` et `end`. Chaque phase a une limite de temps, donc un absent ne bloque jamais la partie.
- **Contenus** : `server/src/jeux/enquete-affaires.js`, trois affaires (hôtel, paquebot, théâtre). Pour en ajouter une : même structure, puis un dessin par lieu dans `PIC` (`games/enquete/enquete.js`), une ligne dans `CASES`, et `npm test`, qui vérifie que chaque tirage a une seule solution.
- **Tirage** : voleur, heure, méthode, cachette, signes et emplois du temps sont mélangés à chaque partie. Quatre indices par joueur, dont deux pour chaque élément de la solution. Un faux indice contredit toujours la solution.
- **Secrets** : `view` ne donne jamais le voleur, les indices gardés par les autres, ni si un indice montré est faux, avant la phase `end`. Le faux emploi du temps du voleur s'affiche comme un vrai.
- **Équilibrage** : `node test/enquete.sim.mjs [parties]` mesure ce que les innocents peuvent déduire.
- **Essai complet** : `npm run test:enquete` (cinq téléphones simulés, moins d'une minute).

## Le Grand Marché (29 décembre 2026)

`marche.html`, 3 à 8 joueurs, uniquement à plusieurs téléphones. Univers : port en azulejos, auvents rayés et pièces d'or, police Rakkas. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/marche.js`. Phases `goals`, puis six journées de `rumor`, `trade`, `order` et `open`, puis `end`. Chaque phase a une limite de temps ; les absents sont gérés par `commun.js`.
- **Contenus** : `server/src/jeux/marche-nouvelles.js`, cinq marchandises et douze nouvelles chacune (deux par sens et par force). Ne pas écrire de chiffre dans une nouvelle : l'effet est ajouté par le jeu. Objectifs : `GOALS` dans `marche.js`.
- **Quantités signées** : du côté du joueur, + il reçoit ou achète, − il donne ou vend. Une offre modifiée change de numéro : on ne peut donc pas accepter une offre qui vient de changer.
- **Prix** : `market` applique ancien + nouvelle + achats − ventes, entre 1 et 12, puis paie tous les ordres au nouveau prix. Une nouvelle fait plus souvent remonter un prix bas et redescendre un prix haut (`news`). Bourse trop courte : on achète ce qu'on peut. Au-delà de dix marchandises, les moins chères sont perdues.
- **Secrets** : `view` ne donne jamais la bourse, la réserve, les objectifs, la rumeur du jour ni les ordres d'un autre avant leur révélation. Le contenu d'un échange n'est connu que des deux joueurs.
- **Équilibrage** : `node test/marche.sim.mjs [parties]` mesure les prix, les fortunes et les objectifs réussis.
- **Essai complet** : `npm run test:marche` (cinq téléphones simulés, moins d'une minute).


## Le Casse (29 décembre 2026)

`casse.html`, 3 à 5 joueurs, uniquement à plusieurs téléphones. Univers : affiche de film de cambriole en papier découpé, vermillon, noir et crème, police Londrina Solid. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/casse.js`. Trois nuits de `brief`, `night` et `report`, puis `end`. Les gardes et les caméras n'avancent que dans `pas`, appelé quand un cambrioleur agit.
- **Bâtiments** : `server/src/jeux/casse-batiments.js` tire au hasard murs, décor, gardes, caméras, objets et coffre. Deux salles ne sont jamais identiques, et `route` vérifie qu'un trajet sans alarme existe. Le numéro d'un décor (`d`) renvoie à la même place dans `DECOR` (`games/casse/casse.js`) : modifier les deux ensemble. De même pour les gravures (`ANIMAL`) et les poignées (`HANDLE`).
- **Rôles** : `cast` donne un joueur par rôle ; `owner` dit qui le tient en ce moment. Un absent met la nuit en pause 30 secondes, puis son rôle passe à un autre (`COVER`) jusqu'à son retour. La partie continue à deux si quelqu'un quitte.
- **Secrets** : `view` n'envoie que ce que voient les rôles du joueur. Le numéro de la salle du cambrioleur n'est envoyé à personne avant le bilan de la nuit, et le code du coffre jamais.
- **À cinq** : pas multipliés par 1,5, temps par 1,25, quatre alarmes. Le cambrioleur dont ce n'est pas le tour est caché.
- **Équilibrage** : `node test/casse.sim.mjs [parties] [niveau]` fait jouer des bandes simulées qui se trompent plus ou moins.
- **Essai complet** : `npm run test:casse` (quatre téléphones simulés, environ une minute) ; `node test/casse.mjs "" 3` ou `5` pour les autres nombres de joueurs.


## La Guerre des toits (29 décembre 2026)

> Appelée La Guerre des nuages jusqu'au 30 décembre 2026. Le code garde les anciens mots : nuage = toit, flotte = chat, éclair = sardine, orage = averse, pirate = chat de gouttière.

`nuages.html`, 3 à 6 joueurs, à un ou plusieurs téléphones. Univers : clans de chats sur les toits de Paris la nuit, police Amarante. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/nuages.js`. Phases `brief`, puis à chaque tour `talk`, `orders`, `reveal` et, un tour sur deux, `build`, enfin `end`. Chaque phase a une limite de temps ; une flotte sans ordre tient sa place.
- **Combats** : `resolve(voisins, flottes, propriétaires, ordres, orage)` est une fonction pure, sans hasard. Un soutien va à une flotte, quoi qu'elle fasse. Il est annulé dès qu'un autre joueur attaque celle qui soutient. Un autre mode (tours et dés, par exemple) peut la remplacer en gardant la carte et les renforts.
- **Carte** : `server/src/jeux/nuages-carte.js` donne les nuages et leurs voisins, identiques vus de chaque capitale ; `games/nuages/carte.js` donne leur place à l'écran, en trois proportions (la page prend celle où les nuages sont les plus grands). Changer les voisins oblige à refaire les positions (`npm test` vérifie qu'aucun chemin n'en croise un autre).
- **Secrets** : `view` ne donne que ses propres ordres, renforts et messages. Les ordres de tous arrivent ensemble, avec la phase `reveal`.
- **Départ d'un joueur** : ses flottes disparaissent et ses nuages redeviennent libres.
- **Équilibrage** : `node test/nuages.sim.mjs [parties] [joueurs]` fait jouer des parties entières à des joueurs simulés.
- **Essai complet** : `npm run test:nuages` (six téléphones simulés).


## Le Quiz éclair (29 décembre 2026)

`quizeclair.html`, 3 à 10 joueurs, uniquement à plusieurs téléphones. Univers : bande dessinée, trame de points et trait noir, police Bangers. À ne pas confondre avec Le Grand Défi (`quiz`).

- **Règles** : `server/src/jeux/quizeclair.js`. Phases `bet` (thème, mise, sabotage), `ask`, `show`, puis `end`. Chaque phase a une limite de temps. Un téléphone coupé est attendu cinq secondes (`WAIT`), et ne perd pas de points.
- **Points** : `worth` va de 100 à 50 selon le temps mesuré par le serveur. En double : ×2, et −50 pour une erreur ou une absence de réponse (sinon le double serait toujours gagnant). Tout est multiplié par deux à la dernière question. Le score peut être négatif.
- **Sabotages** : `flou` ou `melange`, un seul par cible et par question. La cible l'apprend quand la question s'affiche. Visé mais absent : le sabotage n'est pas décompté.
- **Secrets** : `view` n'envoie la question qu'à la phase `ask`, et la bonne réponse qu'à la phase `show`. Chacun reçoit les réponses dans un ordre différent (`mix`).
- **Mélange** : les boutons changent de place par la propriété CSS `order`, sans être recréés, pour ne pas perdre un appui en cours.
- **Questions** : `data/quizeclair.json` (`choice@1`), 13 thèmes de 20 questions, avec une source par question. La pioche se vide thème par thème et continue d'une partie à l'autre dans un même salon.
- **Essai complet** : `npm run test:quizeclair` (quatre téléphones simulés et six joueurs automatiques, environ une minute).

## Trois jeux changent d'univers (30 décembre 2026)

Gobe-nuages devient Matriochka, Jusqu'à l'orage devient Ne réveille pas le dragon, La Guerre des nuages devient La Guerre des toits. Seuls le nom, le visuel et les mots changent. Les adresses, les dossiers, les clés `localStorage` (`orage.*`, `nuages.*`), les noms de mesures dans `ng.log` et l'identifiant du salon (`nuages`) restent les anciens : ne pas les renommer, sinon les statistiques et les liens déjà partagés sont perdus. Les noms des toits viennent du serveur (`nuages-carte.js`) : publier le site et le serveur ensemble.

## Quatre-quarts (30 décembre 2026)

`quatrequarts.html`, 3 à 6 joueurs, à un ou plusieurs téléphones, coopératif. Univers : pâtisserie, nappe vichy pistache, police Sansita Swashed.

- **Règles** : `server/src/jeux/quatrequarts.js`. Phases `write` (quatre étiquettes chacun), puis pour chaque gâteau `guess` et `show`, enfin `end`. Chaque phase a une limite de temps ; un gâteau sans aucune étiquette est sauté.
- **Géométrie** : côtés 0 haut, 1 droite, 2 bas, 3 gauche ; places 0 à 3 en tournant depuis le haut à gauche, 4 pour la part en trop. L'étiquette du côté s relie les places s et s + 1. `part` (page) et `side` (serveur) lisent les mots de la même façon : modifier les deux.
- **Gestes** : ils nomment les parts, pas les places, donc plusieurs joueurs peuvent toucher au gâteau en même temps. Le gâteau est jugé quand plus de la moitié des joueurs présents (sans l'auteur) est d'accord ; tout changement annule les accords (`ver`).
- **Points** : 6 du premier coup, sinon 1 par part juste après le second essai (`BEST`, `PART`).
- **Secrets** : `view` n'envoie la solution (`good`, `parts`) qu'à l'auteur avant la phase `show`.
- **Mots** : `data/quatrequarts.json` (`words@1`), 821 mots d'au plus 11 lettres, sans espace. Une étiquette est refusée si elle reprend un mot du gâteau ou son début (`refusal`).
- **Essai complet** : `npm run test:quatrequarts` (quatre téléphones simulés, moins d'une minute).


## Un seul écho (30 décembre 2026)

`echo.html`, 3 à 8 joueurs, coopératif, à un ou plusieurs téléphones. Univers : grotte ornée (calcaire, ocre rouge, charbon), police Finger Paint. Images : `assets/echo/`, `paroi.webp` (dessins originaux) et `roche.webp` (texture répétée).

- **Règles** : `server/src/jeux/echo.js`. À chaque salle, phases `pick` (galerie), `write`, `check`, `guess`, `show`, puis `end`. Chaque phase a une limite de temps, doublée si `x` vaut 2. Absents gérés par `commun.js`.
- **Indices** : `key` compare sans accent, majuscule ni pluriel. Deux indices de même `key` sont barrés (`cut`) ; seuls ceux écrits à l'identique ne peuvent pas être rétablis (`fix`). `near` refuse un indice trop proche du mot. Le reste (même famille, traduction) est jugé par les joueurs ; tout changement efface les validations.
- **Deux indices chacun** (`per`) quand il n'y a que deux joueurs pour aider.
- **Réponse** : `matches` accepte un article, un pluriel ou une faute. Si elle est refusée à tort, un autre joueur peut l'accepter (`yes`).
- **Cristaux** : `GAIN` par niveau, `FALL` pour une erreur, jamais sous zéro. Records par nombre de salles dans `ng.echo.record`.
- **Explorateur absent** : après 20 secondes, la salle est rejouée avec un autre, sans compter.
- **Secrets** : `view` n'envoie pas le mot à l'explorateur avant `show`, ni les indices avant `guess`, ni les indices barrés. Pendant `write`, les autres ne voient que qui a fini.
- **Mots** : `data/echo.json` (`words@1`), 300 mots, 100 par `level` (1 facile, 2 moyen, 3 difficile). La pioche continue d'une partie à l'autre dans un même salon.
- **Essai complet** : `npm run test:echo` (quatre téléphones simulés et quatre joueurs automatiques, environ deux minutes).


## Pare-feu, à l'origine Coupe-circuit (30 décembre 2026)

`coupecircuit.html`, 4 à 8 joueurs, uniquement à plusieurs téléphones. Univers : piratage informatique, terminal noir à phosphore vert, police VT323. L'adresse, le dossier, l'identifiant du salon et la clé de statistiques gardent l'ancien nom (`coupecircuit`). Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/coupecircuit.js`. Phases `role`, puis à chaque cycle `scan` (scanner un fichier d'un autre poste et publier un rapport), `vote` (vote secret) et `open` (ouverture), enfin `end`. Quatre fichiers fixes par poste, sept cycles au plus. Trois virus ouverts : les taupes gagnent. `CODE`, `STOCK` et `MOLES` règlent la difficulté selon le nombre de joueurs.
- **Infection** : une fois par partie, une taupe change en virus le fichier sain qu'elle vient de scanner, à la fin de la phase `scan`. Tous les téléphones ont le même bouton « Console », pour ne pas trahir les taupes.
- **Absents** : leurs fichiers restent en jeu. La phase continue sans eux après 20 secondes (`commun.js`). La partie s'arrête à moins de trois joueurs, ou si un camp entier est parti.
- **Secrets** : `view` n'envoie que les fichiers ouverts, et à chacun le résultat de son propre scan. Rapports et votes partent tous ensemble. Les taupes connaissent les autres taupes ; les hackers n'apprennent les camps et les infections qu'à la phase `end`.
- **Équilibrage** : `node test/coupecircuit.sim.mjs [parties] [attention]`. Avec des joueurs simulés attentifs à 60 %, les hackers gagnent dans 48 à 65 % des parties.
- **Essai complet** : `npm run test:coupecircuit` (cinq téléphones simulés, environ deux minutes) ; `node test/coupecircuit.mjs "" 8` ajoute trois joueurs automatiques.


## Bal masqué (30 décembre 2026)

`bal.html`, 4 à 8 joueurs, uniquement à plusieurs téléphones. Univers : palais vénitien au crépuscule, lagune émeraude et masques de porcelaine, police Elsie Swash Caps. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/bal.js`. Phase `role`, puis à chaque tour `move`, `act`, `letter`, `duel`, `clash`, `hit`, `rest` (seulement celles qui servent), ou `loge` pour un joueur au masque brisé, enfin `end`. Chaque phase a une limite de temps ; les absents sont gérés par `commun.js`.
- **Contenus** : personnages, objets, billets et surprises ont leurs règles dans `bal.js`, leurs textes dans `games/bal/invites.js` et leurs dessins dans `games/bal/dessins.js`, sous le même identifiant. `npm test` vérifie que règles et textes correspondent.
- **Fin assurée** : à partir du tour de table choisi, minuit fêle de 1, puis 2, puis 3 chaque joueur encore masqué, au début de son tour (`toll`). Ceux qui se sont démasqués n'ont rien. Deux, trois ou cinq tours de table après minuit (réglage `dawn`, 3 par défaut), l'aube arrête la partie : le clan qui a le plus de masques entiers gagne, puis celui dont les masques sont les moins fêlés. Avec `dawn: 0`, pas d'aube : la partie dure jusqu'à ce qu'un clan tombe ou que la Voleuse ait son butin.
- **Se démasquer** : tous les personnages le peuvent, à tout moment après la phase `role` (`unmask`), même pendant le tour d'un autre ; le geste `open` ne dépend donc ni de la phase ni de l'étape. L'Horloger peut aussi arrêter le temps à tout moment hors duel (`freeze`). Le Faussaire démasqué ne ment plus.
- **Secrets** : `view` ne donne jamais l'identité d'un autre avant qu'il se démasque ou que son masque se brise, ni le nombre d'éclats de son masque, ni la question d'un billet, ni le geste d'un duel en cours. Le jeu répond aux billets à la place du destinataire ; seul le Faussaire choisit sa réponse.
- **Récit** : `g.log` est public et lu par tous. Ce qu'un seul joueur sait va dans `g.know[i]`. Le carnet de soupçons reste sur le téléphone (`ng.bal.carnet`).
- **Équilibrage** : `node test/bal.sim.mjs [parties] [joueurs] [tour de minuit]` donne la durée, les victoires par clan et par personnage. À relancer si on change un nombre.
- **Essai complet** : `npm run test:bal` (six téléphones simulés, environ quatre minutes) ; `node test/bal.mjs "" 8` pour huit.

## Mots en l'air (30 décembre 2026)

`motsenlair.html`, 3 à 8 joueurs, à un ou plusieurs téléphones. Univers : une cour en plein soleil et sa corde à linge (façade citron, volets verts, pinces rouges), police Boogaloo. Tous les dessins sont en SVG dans `games/motsenlair/motsenlair.js`.

- **Règles** : `server/src/jeux/motsenlair.js`. Phases `write`, `vote`, `show`, puis `end`, chacune limitée dans le temps (doublé si `x` vaut 2). Absents gérés par `commun.js`.
- **Votes** : trois pinces par joueur, jamais sur sa réponse, deux au plus sur la même (`cap`), sauf s'il n'y en a qu'une à juger. Une pince vaut 1 point. Points doublés à la dernière phrase.
- **Mot à placer** : un mot secret par joueur et par phrase ; `BONUS` points si la réponse le contient (`placed` : sans accent, majuscule ni pluriel) et reçoit au moins une pince.
- **« Je sèche »** : pas de réponse, mais on vote. Avec moins de deux réponses, on passe directement à `show`.
- **Secrets** : `view` n'envoie les auteurs, les mots des autres et leurs pinces qu'à la phase `show`. La forme du linge dépend du texte et de sa place, jamais de l'auteur.
- **Textes** : `data/motsenlair.json` (`prompts@1`), 60 phrases, 45 répliques, 45 annonces et 112 mots, écrits pour ce jeu. La page ne lit pas ce fichier. Les deux pioches continuent d'une partie à l'autre dans un même salon.
- **Essai complet** : `npm run test:motsenlair` (quatre téléphones simulés et quatre joueurs automatiques, environ une minute).


## Allume-ciel (30 décembre 2026)

`allumeciel.html`, 2 à 5 joueurs, coopératif, uniquement à plusieurs téléphones. Univers : atlas du ciel en cyanotype, bleu de Prusse et encre blanche, police Fondamento ; l'horizon rosit quand l'aube approche (`--dawn`). Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/allumeciel.js`. Soixante nombres uniques. Phases `turn`, puis `rise` quand une étoile monte (6 secondes pour l'arrêter avec une comète), enfin `end`. Tout se paie en tours (`left`) ; une étoile éteinte en coûte trois.
- **Constellations** : `allumeciel-ciel.js`, quinze formes tirées des positions réelles des étoiles. Un trait `[a, b]` impose un nombre plus grand en b ; le sens est inversé une fois sur deux (`flip`). `span` donne les nombres acceptés à une place.
- **Pioche** : une étoile éteinte, remplacée ou laissée y retourne, donc une place n'est jamais condamnée. Remplacer une étoile allumée débloque une place trop serrée.
- **Indices** : `compare` (tout un jeu, avant ou après une étoile allumée) et `point` (une étoile a sa place dans une constellation). `can` garde les nombres encore possibles d'après les indices, et rien d'autre.
- **Secrets** : `view` met à zéro les nombres du joueur lui-même, et celui de son étoile qui monte.
- **Absents** : leur tour passe au suivant après 20 secondes (`commun.js`), sans avancer l'aube. Un départ rend ses étoiles à la pioche.
- **Équilibrage** : `node test/allumeciel.sim.mjs [parties] [prudence] [joueurs]`. Les équipes simulées, qui comptent sans se tromper, terminent le ciel dans environ 80 à 100 % des nuits longues, 75 à 95 % des normales et 30 à 85 % des courtes.
- **Essai complet** : `npm run test:allumeciel` (quatre téléphones simulés, environ quatre minutes) ; `node test/allumeciel.mjs "" 2` pour un autre nombre de joueurs.

## Les Mousses de l'espace (30 décembre 2026)

`mousses.html`, 2 à 5 joueurs, coopératif, à un ou plusieurs téléphones. Univers : ciel de chocolat, étoiles en vermicelles, planètes à croquer et créatures d'écume, police Sniglet. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/mousses.js`. Phases `brief` (métiers), puis chaque jour `day` et `night`, enfin `end`. Le jour, tout le monde agit en même temps ; chaque geste porte le numéro `k` du vaisseau, donc un double appui ne compte pas. Chaque phase a une limite de temps ; les absents sont gérés par `commun.js`.
- **Écarts voulus avec Pandemic** (ne pas les réduire) : pas de tour de jeu, pas de cartes à collectionner ni de remède, pas de seuil de propagation en chaîne. On transporte les créatures chez elles. Les planètes ont des réserves qui s'épuisent, la reproduction se fait par paires et se prévoit, et les orbites tournent.
- **Carte** : douze planètes sur trois orbites de quatre. `turn` donne la rotation de chaque orbite ; `near` et `dist` existent aussi dans la page : modifier les deux ensemble.
- **Nuit** : `dusk` applique repas, fuite, petits, comètes et rotation, et garde chaque étape dans `g.film`, que les téléphones rejouent (`play`). Aucun hasard à ce moment-là : les comètes sont tirées le matin.
- **Secrets** : `view` n'envoie à chacun que les comètes de son radar (`sig`), et seulement qui voit les autres (`eyes`).
- **Contenus** : métiers, cadeaux et météos ont leurs règles dans `mousses.js`, leurs textes et dessins dans `games/mousses/dessins.js`, sous le même identifiant et dans le même ordre (vérifié par `npm test`).
- **Équilibrage** : `node test/mousses.sim.mjs [parties] [attention]`. À relancer si on change un nombre en tête de `mousses.js`.
- **Essai complet** : `npm run test:mousses` (quatre téléphones simulés, environ deux minutes) ; `node test/mousses.mjs "" 2` ou `5` pour les autres nombres de joueurs.

## Les Sorciers rivaux (30 décembre 2026)

`sorciers.html`, 4 à 6 joueurs en deux équipes, trois téléphones dans la même pièce. Première tuile de l'étagère « Plateau » de l'accueil, réservée aux jeux joués autour d'un téléphone posé au milieu de la table. Univers : cour de pierre moussue et laiton, grimoires de parchemin, police Grenze Gotisch. Aucun fichier dans `data/`.

- **Places** : les téléphones ne sont pas des joueurs. Un jeu qui exporte `names` donne un nom à chaque place du salon ; l'option `table` de `NuageGames.salon` retire le prénom à l'entrée. La place 0 est le plateau, les places 1 et 2 les équipes. Les prénoms sont saisis ensuite (phase `equipes`) et servent aux rôles et aux statistiques.
- **Règles** : `server/src/jeux/sorciers.js`. Phases `equipes`, `pret`, `duel` (temps réel), puis `pret` ou `end`. Si un téléphone s'absente, tout se met en pause et les échéances sont décalées.
- **Secrets** : `view` n'envoie jamais aux grimoires les sorts en vol, leur signe, ni l'état des tours. Le jeu repose là-dessus : il faut regarder le plateau pour se défendre.
- **Sur le grimoire seulement** : le mélange et le tracé. Le serveur ne reçoit que le sort lancé et sa qualité (`cast`), le signe reconnu (`shield`) et la fin d'un effet (`clean`).
- **Tracés** : `games/sorciers/traces.js`, sans dépendance ni page, donc testé par `npm test`. Compare le trait à des modèles, dans les deux sens. Seuils `NET` et `MOYEN` selon le niveau.
- **Fichiers** : `dessins.js` (noms, dessins, sons fabriqués sur place), `plateau.js` (arène en canvas, lisible des deux côtés), `grimoire.js` (chaudron, page, effets reçus), `sorciers.js` (choix de l'écran). Sorts et ingrédients : mêmes numéros que le serveur.
- **Tête en bas** : le grimoire est retourné en CSS ; `spot` et le lancer en tiennent compte.
- **Équilibrage** : `node test/sorciers.sim.mjs [parties]`. À relancer si on change un nombre en tête de `sorciers.js`.
- **Essai complet** : `npm run test:sorciers` (trois téléphones simulés, environ trois minutes) ; `node test/sorciers.mjs "" paysage` pour les écrans couchés.

## Abordage ! (31 décembre 2026)

`abordage.html`, 4 à 6 joueurs en deux équipages, trois téléphones dans la même pièce : la place 0 est la mer, posée au milieu, les places 1 et 2 les navires. Univers : mer pétrole sous la brume, entreponts peints, police Trade Winds. Aucun fichier dans `data/`.

- **Règles** : `server/src/jeux/abordage.js`. Phases `equipes`, `pret`, `mer` (temps réel), puis `pret` ou `end`.
- **Temps de la partie** : `g.clock` avance par pas de 50 ms (`pas`), rattrapés par `tick`. Toutes les échéances sont comptées sur cette horloge : une pause l'arrête, il n'y a rien à décaler. `tick` ne renvoie vrai, donc n'envoie l'état, que s'il y a du nouveau, et au moins une fois par seconde.
- **Marche des navires** : `games/abordage/mer.js`, chargé par le serveur et par la page. Le serveur décide ; les téléphones refont le même calcul entre deux nouvelles (`Flotte` dans `dessins.js`) et corrigent en douceur. Changer une constante change donc les deux : publier le site et le serveur ensemble.
- **Secrets** : `view` n'envoie jamais à un navire les boulets, les caisses, ni l'eau ou les canons de l'autre. La position de l'ennemi est envoyée, car on le voit par les sabords.
- **Canon** : `load` (poudre, munition, tasser), `aim`, `fire`. La même hausse donne le point de chute sur la mer (`Mer.cible`) et dans le sabord (`yOf` dans `navire.js`).
- **Brèches** : `hold` au début et à la fin de l'appui ; le serveur compte `HOLD` millisecondes. Perdre la connexion relâche le doigt.
- **Abordage** : les navires qui se touchent se rangent bord à bord (`openFight`), et `jette` fait passer un marin d'un téléphone à l'autre.
- **Fin assurée** : après `ROUND`, la tempête remplit les deux navires et les pompes ne servent plus.
- **Fichiers** : `dessins.js` (noms, dessins, sons), `plateau.js` (la mer), `navire.js` (l'intérieur du navire), `abordage.js` (choix de l'écran).
- **Équilibrage** : `node test/abordage.sim.mjs [parties]`. À relancer si on change un nombre en tête de `abordage.js` ou de `mer.js`.
- **Essai complet** : `npm run test:abordage` (trois téléphones simulés, environ quatre minutes) ; `node test/abordage.mjs "" paysage une` pour les écrans couchés, en une manche, niveau Capitaines.

## Monstres en ville (31 décembre 2026)

`monstres.html`, 4 à 6 joueurs en deux équipes, trois téléphones dans la même pièce. Étagère « Plateau ». Univers : affiche de film catastrophe, ville miniature en 3D, police Gasoek One. Aucun fichier dans `data/`. Places et prénoms comme Les Sorciers rivaux : la place 0 est la ville, les places 1 et 2 les monstres.

- **Règles** : `server/src/jeux/monstres.js`. Le serveur calcule tout le combat (pas de 40 ms, un envoi toutes les 80 ms) : positions, bâtiments, projectiles, hélicoptères. Les téléphones d'équipe n'envoient que des gestes (`go`, `hit`, `guard`, `grab`, `throw`, `jump`, `charge`, `beam`, `swat`, `up`).
- **Moins de messages** : `tick` répond `"plateau"` quand rien n'a changé pour les équipes, et `act` répond `"muet"` pour un déplacement. `salon.js` ne prévient alors que la place 0, ou personne.
- **Secrets** : `view` n'envoie aux équipes ni positions, ni énergie, ni gestes adverses. Il faut regarder la ville.
- **Côtés** : le côté 0 est en bas de la ville. « En haut » sur la télécommande éloigne toujours le monstre de son équipe.
- **Monstre inventé** : une équipe décrit son monstre (140 caractères, huit essais par partie). `act` répond `{ later }`, `salon.js` appelle alors `later` sans bloquer la partie, puis `done`. `server/src/jeux/monstres-inventeur.js` interroge l'IA de Cloudflare (`env.AI`, Gemma, puis Llama en secours, 13 secondes en tout), qui choisit des pièces dans des listes et invente nom, cri et attaque. IA absente, en panne, trop lente ou au-delà de `PAR_JOUR` appels par jour : `deviner` fait le même travail avec les mots de la phrase. Rien de la réponse n'est affiché sans passer par `verifier`. Une recette compte 1 lettre par famille de pièces, la force ne change jamais.
- **Pièces** : listes dans `games/monstres/pieces.js`, lues par le serveur et par la page ; formes dans `games/monstres/atelier.js`. Pour ajouter une pièce : à la fin de sa liste (jamais au milieu, les téléphones gardent leur dernier monstre), sa forme dans `atelier.js`, ses mots dans `monstres-inventeur.js`. Publier le site et le serveur ensemble.
- **Essai de l'IA** : `npm run dev` coupe l'IA (le jeu devine avec les mots) ; `npm run dev:ia` l'utilise, avec un compte Cloudflare connecté.
- **Moteur 3D** : `games/monstres/scene.js`, WebGL 2 sans bibliothèque. Cinq formes instanciées, une ombre portée, des halos. La taille de l'image baisse seule si le téléphone peine. Sans WebGL 2, la ville demande un autre téléphone ; la télécommande reste jouable sans décor.
- **Adversaire de face** : `view` ajoute `foe` (distance, direction, posture) à un téléphone d'équipe quand l'adversaire est devant lui et à moins de `SIGHT`. Plus loin ou derrière, `foe` est nul et seule la ville le montre. Les énergies n'y sont jamais. Dessin : `rival` dans `manette.js`.
- **Peau des monstres** : `peau.js` dessine une fois le monstre au repos (`repos`, bras écartés) et fond en un seul maillage les boules tracées sous `S.chair(true)`. Ensuite ces boules ne se dessinent plus : elles servent d'os, dans le même ordre à chaque image, et `S.etape(i)` recale ce compte pendant la naissance. Un membre qui pivote doit passer un axe à `chain` ou `limb`, sinon il s'amincit. Genres de peau (verrues, écailles, fourrure, carapace, gelée, os, métal) : `PEAU` dans `atelier.js`, dessin dans `PF` de `scene.js`. La fourrure est le genre le plus lourd : 6 couches sur les téléphones d'équipe, 4 sur le plateau et quand le téléphone ralentit.
- **Fichiers** : `monde.js` (monstres, bâtiments, véhicules), `plateau.js` (mise en scène, caméra, débris), `manette.js` (gestes et monstre vu de dos), `dessins.js` (noms, icônes, sons), `monstres.js` (choix de l'écran).
- **Portraits** : `assets/monstres/*.webp` sont rendus par le moteur. Après un changement dans `monde.js` : `node test/monstres-images.mjs`.
- **Clavier** : flèches ou ZQSD, F et J (poings), E (bloquer), G (arracher), T (lancer), B (bond), R (souffle), H (hélicoptère).
- **Équilibrage** : `node test/monstres.sim.mjs [parties]`. À relancer si on change un nombre en tête de `monstres.js`.
- **Essai complet** : `npm run test:monstres` (trois téléphones simulés, environ quatre minutes) ; `node test/monstres.mjs "" paysage` pour les écrans couchés.

## La Mallette (31 décembre 2026)

`mallette.html`, 4 à 6 joueurs en deux équipes, trois téléphones dans la même pièce. Étagère « Plateau ». Premier jeu de cette étagère fondé sur la réflexion : ordres secrets et simultanés, bluff, déduction. Univers : grande gare la nuit, police Federo. Aucun fichier dans `data/`. Places et prénoms comme Les Sorciers rivaux : la place 0 est la gare, les places 1 et 2 les carnets.

- **Calcul d'un tour** : `games/mallette/gare.js`, sans hasard, chargé par le serveur (qui décide), par les carnets (coups permis) et par le simulateur. Ordre fixe : fouilles, échanges, marche. Changer une règle change donc les trois : publier le site et le serveur ensemble.
- **Règles** : `server/src/jeux/mallette.js`. Phases `equipes`, `pret` (choix du porteur), `ordres`, `revel` (film du tour), puis `ordres`, `pret` ou `end`. La durée du film vient de `FILM`, envoyé avec le tour.
- **Brouillon** : le carnet envoie ses ordres à chaque changement (`plan`, réponse `"muet"`). Si le temps s'arrête, le serveur joue le dernier brouillon reçu. `done` valide, `undo` reprend.
- **Secrets** : pendant une manche, `view` n'envoie ni le porteur, ni les ordres, ni la vérité d'un échange à la gare et à l'adversaire. `last.log`, le vrai trajet, ne part que vers la gare, une fois la manche finie. Les soupçons (« ? » et croix) restent sur le carnet.
- **Question** : une par manche et par équipe ; elle arrête le chrono. La réponse est libre et reste affichée.
- **Fichiers** : `dessins.js` (agents, train, sons, `placeAgents`, `rolesOf`), `plateau.js` (la gare et ses films), `carnet.js` (le carnet), `mallette.js` (choix de l'écran). La gare est faite d'éléments déplacés par `transform` : rien n'est redessiné pendant la réflexion. Tous les dessins sont les mêmes vus de l'autre côté de la table.
- **Équilibrage** : `node test/mallette.sim.mjs [manches]` ; `node test/mallette.sim.mjs 1500 seuil 2 2` compare les façons de fouiller. Sans pénalité, fouiller au hasard dès le début battait toutes les autres façons : d'où le point donné à l'adversaire pour une fouille ratée.
- **Essai complet** : `npm run test:mallette` (trois téléphones simulés, environ deux minutes) ; `node test/mallette.mjs "" paysage une` pour les écrans couchés, en une manche.

## Bruitatouille (1er janvier 2027)

Imiter un son avec sa voix, 3 à 8 joueurs, un seul téléphone. Aucun serveur : `games/bruitatouille/`, sons dans `data/bruitatouille.json` (`sounds@1`) et `assets/bruits/`, chargés un par manche.

- **`note.js`** : ressemblance entre le modèle et la prise. `analyse` retire le silence et rend un tracé de 64 points (force, hauteur par la méthode YIN, brillance) ; `compare` aligne les deux tracés avec un peu de souplesse, puis note rythme, mélodie (à une transposition près) et grain. Le poids de la mélodie dépend de la part chantée du modèle ; `muet` l'ignore (manche « En chuchotant »). `PALIERS` transforme le total en 0 à 5.
- **Réglage** : `node test/bruitatouille.sim.mjs` (dans `server/`, demande ffmpeg) fait imiter les 56 sons par des voix simulées. Les seuils viennent de là, pas encore de vraies voix : les reprendre si les joueurs trouvent la note injuste.
- **`micro.js`** : échantillons bruts par AudioWorklet, sans réduction de bruit ni gain automatique, qui effaceraient souffles et sifflements. Le micro est ouvert pour chaque prise puis refermé (sur iPhone, un micro ouvert baisse le haut-parleur). `joue` sert à la réécoute : `vitesse` déguise la voix, `radio` brouille le vrai son parmi les faux.
- **Voix** : en mémoire seulement, jamais envoyées ni écrites dans `localStorage`. La prise d'or reste sur l'écran de fin, puis s'efface. C'est écrit dans `donnees.html` : à changer si une version à plusieurs téléphones les fait passer par le serveur.
- **`gen`** (dans `bruitatouille.js`) change à chaque écran : toute suite d'une promesse vérifie qu'on n'a pas quitté l'écran entre-temps.
- **Manches spéciales** : `RULES` et `plan`. Par défaut, celle du milieu et la dernière.
- **Essais** : `npm test` (note et données), `npm run test:bruitatouille` (parties entières avec un faux micro, environ deux minutes et demie, sur des sons courts).

## « Une idée, un bug ? » (30 décembre 2026)

Les joueurs signalent un bug, proposent une amélioration ou un nouveau jeu. Chaque message devient un ticket dans un dépôt GitHub **privé** ; rien n'est visible sur le site.

- **`shared/js/avis.js`** : le formulaire, dans un Shadow DOM pour que le style des jeux ne l'atteigne pas. Il s'ouvre depuis l'accueil (`[data-avis]`), par un lien en bas des écrans de départ et de fin, et par le panneau « ? » pendant une partie. Il est chargé juste après `common.js` ; l'accueil le charge seul.
- **`server/src/avis.js`** : `POST /avis`. Vérifie le message, neutralise la mise en forme, compose le titre et les étiquettes (`bug`, `amélioration`, `nouveau jeu` ; `bloquant`, `majeur`, `mineur` ; `jeu : …` ou `site`), puis crée le ticket.
- **Nouveau jeu** : l'ajouter à `JEUX` dans `server/src/avis.js` et charger `avis.js` dans sa page ; `npm test` échoue sinon.
- **Réglages Cloudflare** : `AVIS_DEPOT` est dans `wrangler.jsonc`. `AVIS_CLE` est un secret à renseigner dans Cloudflare, jamais dans ce dépôt public : une clé GitHub limitée à ce seul dépôt et au droit « Issues ». Sans elle, ou si elle a expiré, le joueur voit que son message n'est pas parti et garde son texte.
- **Abus** : 8 messages par heure et par connexion, 150 par jour en tout, comptés dans un Durable Object `Salon` nommé « avis » (une classe de plus demanderait une migration). L'adresse Internet n'est gardée que sous forme d'empreinte. Un champ invisible piège les robots.
- **Données jointes, pour un bug seulement** : écran en cours, appareil, navigateur, taille de l'écran, dernières erreurs. Le joueur peut les lire avant d'envoyer.
- **Essai complet** : `npm run test:avis` (voir l'en-tête de `test/avis.mjs`).

## Statistiques centrales, code joueur et notes (31 décembre 2026)

Trois choses séparées : un comptage anonyme pour l'auteur, une note par jeu, et un code facultatif pour retrouver ses statistiques sur un autre téléphone.

- **`shared/js/mesures.js`**, chargé par chaque page juste après `common.js` (`npm test` le vérifie). Il lit le début et la fin d'une partie sur les écrans : `#setup` ou `#home` = départ, `#end`, `#over` ou `#win` = fin, le reste = en cours. Un jeu sans écran de fin figure dans `SANS_FIN` (terminée après tant de manches) ; un jeu aux écrans différents appelle `NG.mesure.debut(n)` et `NG.mesure.fin()` (Matriochka, Le Grand Défi). Dans un salon, seul le téléphone du créateur compte.
- **File d'attente** `ng.envoi` : gardée sans connexion, puis envoyée. Chaque envoi a un numéro au hasard, à usage unique, pour qu'une répétition ne compte pas deux fois. En local, rien ne part sans `ng.salon.serveur`, et un navigateur piloté n'envoie jamais rien au vrai serveur.
- **La note** : cinq étoiles sur l'écran de fin, trois demandes au plus par jeu et par téléphone, puis toujours dans « ? ». Le serveur ne garde que le nombre de votes par étoile. Seul l'auteur voit la moyenne (choix de David).
- **Code joueur**, `shared/js/codes.js` : 12 signes, tirés par le serveur, qui n'en garde que l'empreinte SHA-256. Les téléphones échangent les parties du joueur, sans le nom des autres. Un joueur qui a un code sur son téléphone y garde aussi son résultat des salons créés par quelqu'un d'autre (`once` dans `salon.js`), avec le même identifiant de partie, donc sans doublon.
- **Serveur** : `server/src/registre-regles.js` (règles, tables SQL, limites) et `registre.js` (Durable Object `Registre`, un seul objet, séparé des salons). `POST /mesures`, `/joueurs`, `/joueurs/lire`, `/joueurs/effacer`, `/tableau`. Un code sans activité depuis 24 mois est effacé chaque semaine.
- **Limites** : 300 requêtes et 10 000 lignes par heure et par connexion, 60 000 lignes par jour en tout. L'offre gratuite de Cloudflare en permet 100 000 par jour, salons compris : au-delà, le comptage attend le lendemain et les salons continuent.
- **`tableau.html`** : tableau de bord de l'auteur, fermé tant que le secret `TABLEAU_CLE` (12 caractères au moins) n'est pas renseigné dans Cloudflare.
- **`donnees.html`** : ce qui est gardé, refus du comptage, effacement d'un code. **Toute donnée ajoutée au serveur doit y être écrite.**
- **Essai complet** : `npm run test:registre` (voir l'en-tête de `test/registre.mjs`).

## Performances et sobriété (31 décembre 2026)

Règles à garder en ajoutant un jeu ou une animation :

- **Animer `transform` et `opacity` en CSS**, jamais `background-position`, `left`, `width` ni une variable `@property` en boucle. Le navigateur peut les animer sans recalculer la page à chaque image.
- **Pas d'animation SVG `<animate…>` (SMIL)** : une seule, sur la tuile Monstres en ville, obligeait le navigateur à recalculer toutes les animations de l'accueil sur le fil principal, même hors de l'écran.
- **Accueil** : la classe `.off` coupe les animations d'une tuile hors de l'écran (`animation:none`, car une animation en pause garde son calque en mémoire).
- **Chronos** : `NG.text(el, t)` n'écrit dans la page que si le texte a changé, et `NG.mmss(n)` donne « m:ss ». Un chrono relu toutes les 100 ms n'écrit donc qu'une fois par seconde.
- **Historique des parties** : `NG.session` garde la dernière version lue de `ng.log` et ne la décode à nouveau que si le texte enregistré a changé, au lieu d'une fois par joueur et par manche.
- **Contenu long et rarement ouvert** (crédits de Haircut) : construit à la première ouverture.

## Mise en ligne (30 décembre 2026)

- **Deux publications séparées** à chaque fusion sur `main` : le site par GitHub Pages (tâche « pages build and deployment » de l'onglet Actions), le serveur de salons par Cloudflare. L'une peut réussir sans l'autre.
- **Vérifier** : la page du jeu doit répondre 200 sur le site, puis `SITE=<adresse du site> API=<adresse du serveur> node test/<jeu>.mjs` depuis `server/` joue une partie sur la vraie version.
- **Publication du site bloquée** en file d'attente : une nouvelle fusion la remplace et contient tout ce qui précède. Relancer une publication annulée avant d'avoir démarré peut la figer : GitHub refuse alors de l'annuler (erreur 409).

## Règles, réglages et rôles (31 décembre 2026)

`NuageGames.panel` (`shared/js/common.js`) construit un seul panneau à trois vues.

- **Règles** (bouton « ? ») : `rules: {but, pas, plus}`. `but` est une phrase, `pas` la liste des étapes numérotées `[titre, texte]` (titre vide permis), `plus` les cas particuliers. Au-delà de 110 mots en tout, `plus` se replie. Le panneau s'ouvre toujours en haut.
- **Réglages** (bouton aux curseurs, `.ng-gear`) : `options` du jeu, son, grands caractères, note, « Une idée, un bug ? », statistiques. Le bouton n'est visible qu'avant la partie (`#setup`, `#home` ou salle d'attente), et jamais à côté d'un score sur un écran étroit ; un bouton « Réglages » apparaît alors au bas des règles.
- **Rôles** : `roles: {label, title, faces, tabs}`, dans La Nuit la plus courte, Bal masqué, Le Casse, L'Équipage et Pare-feu. Les textes viennent des constantes du jeu. La liste est la même pour tous et ne signale jamais le rôle de celui qui regarde : un voisin peut voir l'écran. `panel` renvoie `{open}` ; `open("roles")` l'ouvre depuis le jeu.
- Le Grand Défi garde ses propres paramètres.
- Essai : `npm run test:aide` (dans `server/`, site servi sur le port 8080).
