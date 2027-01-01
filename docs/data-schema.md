# Schéma des données Nuage Games

Tous les fichiers `data/<jeu>.json` sont en UTF-8, sans BOM, et suivent cette enveloppe :

```json
{
  "schema": "nuage-games/<type>@<version>",
  "game": "<nom du fichier sans .json>",
  "title": "Titre lisible",
  "...": "liste d'éléments selon le type"
}
```

Règles communes à tous les types :

- chaque élément a un `id` **unique** au format `<jeu>-NNN` (3 chiffres minimum), stable : on ne renumérote jamais ;
- les chemins de ressources (`image`, `sound`, `icon`) sont **relatifs à la racine du site** (ex. `assets/cheveux/messi.jpg`) et le fichier doit exister ;
- aucun contenu n'est supprimé sans nécessité : pour retirer une question, ajouter `"disabled": true` plutôt que de la supprimer.

## `pref@1` — Cruel dilemme (implémenté, `data/pref.json`)

```json
{ "schema": "nuage-games/pref@1", "game": "pref", "title": "Cruel dilemme",
  "categories": ["normal", "adultes", "enfants"],
  "questions": [ { "id": "pref-001", "category": "normal", "a": "Pouvoir voler", "b": "Être invisible" } ] }
```
Obligatoires : `id`, `category` (thème, parmi `categories`), `a`, `b` (non vides, différents). Doublon détecté si la même paire existe (ordre indifférent).

## `quiz@1` — Le Grand Défi (implémenté, `data/quiz.json`)

```json
{ "schema": "nuage-games/quiz@1", "game": "quiz", "levels": 10,
  "levelNames": ["Débutant", "..."],
  "categories": ["geo", "hist", "..."],
  "categoryDefs": [ { "id": "geo", "name": "Géographie", "icon": "🌍", "color": "#1e90ff", "fun": 0 } ],
  "challenges": ["Imite un animal pendant 10 secondes", "..."],
  "questions": [ { "id": "quiz-001", "subjectId": "geo-01", "category": "geo", "subtopic": "Capitales", "subject": "Capitales d'Europe",
                   "adult": false, "level": 1, "question": "…", "answer": "…", "explanation": "…" } ] }
```
Obligatoires : `id`, `subjectId`, `category` (parmi `categories`), `subject`, `level` (entier 1..`levels`), `question`, `answer` ; `explanation` facultative.
`subjectId` regroupe les 10 niveaux d'un sujet (1 à 10, sans doublon) et reprend l'identifiant interne historique (`<catégorie>-NN`) pour ne pas invalider les sauvegardes. Chaque catégorie a une définition dans `categoryDefs`.

## `words@1` — listes de mots/catégories/cartes (implémenté : quidenous, intrus, bombe, 10secondes, motinterdit, lelien, personnagemystere, echo)

```json
{ "schema": "nuage-games/words@1", "game": "intrus", "items": [ { "id": "intrus-001", "text": "Pizza", "near": "Burger" } ] }
```
Obligatoires : `id`, `text` (`title` à la place de `text` pour lelien). Champs propres à certains jeux, contrôlés par le validateur :
- `intrus` : `near` (mot proche donné à l'intrus, différent de `text`) ;
- `10secondes` : `target` (entier >= 1) ;
- `motinterdit` : `forbidden` (exactement 5 mots) ;
- `echo` : `level` (1 facile, 2 moyen, 3 difficile), un seul mot sans espace ;
- `lelien` : `title`, `clues` (exactement 4 indices), `answer`.

## `values@1` — valeurs numériques à comparer (implémenté : plusoumoins)

```json
{ "schema": "nuage-games/values@1", "game": "plusoumoins", "themes": [
  { "key": "pop", "title": "Population des pays", "question": "a-t-il plus ou moins d'habitants que", "unit": "millions d'hab.",
    "items": [ { "id": "plusoumoins-001", "name": "France", "value": 68 } ] } ] }
```
Facultatif par thème : `format` = `year` pour afficher les valeurs comme des années (1994, sans séparateur de milliers).

Obligatoires par thème : `key` (unique), `title`, `question`, `unit`, au moins 2 `items` ; par élément : `id` unique, `name`, `value` (nombre >= 0).

## `people@1` — personnes et photos (implémenté : cheveux)

```json
{ "schema": "nuage-games/people@1", "game": "cheveux", "categories": ["Sport", "Fiction"],
  "themes": [ { "category": "Sport", "icon": "⚽" } ],
  "items": [ { "id": "cheveux-001", "category": "Sport", "name": "Lionel Messi", "aliases": ["messi", "leo messi"],
               "image": "assets/cheveux/cheveux-001-coiffure.webp", "photo": "assets/cheveux/cheveux-001.webp",
               "credit": { "author": "…", "license": "CC BY-SA 3.0", "licenseUrl": "https://…", "source": "https://commons.wikimedia.org/wiki/File:…" } } ] }
```
Obligatoires : `id`, `category` (parmi `categories`), `name`, `aliases` (liste, éventuellement vide), `image` (coiffure seule, au format 2,2:1, coupée au-dessus des sourcils), `photo` (photo complète, montrée après la réponse)
et `credit` (`author`, `license`, `source` ; `licenseUrl` vaut `null` pour le domaine public). Les deux fichiers doivent exister dans `assets/cheveux/`.

## `estimate@1` — estimations chiffrées (implémenté : alouche, « À la louche »)

```json
{ "schema": "nuage-games/estimate@1", "game": "alouche", "items": [
  { "id": "alouche-001", "question": "Quelle est la hauteur de la tour Eiffel ?", "unit": "m",
    "min": 100, "max": 600, "step": 5, "answer": 330, "note": "Environ 330 m avec les antennes." } ] }
```
Obligatoires : `id`, `question`, `unit`, `min` < `max`, `step` > 0, `answer` dans [`min` ; `max`] ; `note` facultative.

## `order@1` — classements (implémenté : dansordre, « Dans l'ordre »)

```json
{ "schema": "nuage-games/order@1", "game": "dansordre", "items": [
  { "id": "dansordre-001", "title": "Fleuves", "order": "du plus court au plus long", "unit": "km",
    "items": [ { "name": "Seine", "value": 777 }, "… 5 éléments au total" ] } ] }
```
Obligatoires : `id`, `title`, `order` (consigne affichée), exactement 5 `items` avec `name` unique et `value` numérique, toutes les valeurs différentes. `unit` peut être vide ; `"format": "year"` affiche la valeur comme une année (sans séparateur de milliers).

## `timeline@1` — événements datés (implémenté : frise, « La Frise express »)

```json
{ "schema": "nuage-games/timeline@1", "game": "frise",
  "themes": [ { "key": "histoire", "label": "Histoire", "one": "Histoire", "emoji": "📜" } ],
  "items": [
  { "id": "frise-001", "theme": "histoire", "text": "Prise de la Bastille", "year": 1789, "emoji": "🎆", "explanation": "Le 14 juillet 1789 débute la Révolution française." } ] }
```
Obligatoires : `id`, `theme` (une `key` de `themes`), `text`, `explanation`, `year` (entier ; négatif = avant J.-C., unique dans son thème). `themes` : `label` pour le choix avant la partie, `one` pour la mention sur l'étiquette. Prévoir au moins 25 étiquettes par thème (une partie en utilise jusqu'à 21). Facultatif : `emoji` (illustration de l'étiquette, 📌 par défaut). Le jeu tire les étiquettes une à une, si possible à plus de 3 ans de celles déjà posées sur la frise. Les dates sont des repères courants ; aucune source par événement n'est enregistrée.

## `sounds@1` : sons à imiter (implémenté : bruitatouille, « Bruitatouille »)

```json
{ "schema": "nuage-games/sounds@1", "game": "bruitatouille", "checked": "2027-01-01", "items": [
  { "id": "r01", "name": "Le chat qui réclame", "group": "animaux", "file": "assets/bruits/r01.mp3", "author": "Oneirophile", "source": "https://freesound.org/s/120160/", "license": "CC0" } ] }
```
Obligatoires : `id`, `name`, `group` (`animaux`, `corps`, `objets`, `fabriques`), `file` (MP3 mono de 1 à 4 secondes), `license`. Pour un son qui vient d'ailleurs : `author` et `source`, et seulement la licence **CC0**, vérifiée sur la page d'origine à la date `checked`. Les sons `fabriques` ont été créés par du code pour Nuage Games.

## `scale@1` : échelles entre deux extrêmes (implémenté : longueur, « Même longueur d'onde »)

```json
{ "schema": "nuage-games/scale@1", "game": "longueur", "items": [ { "id": "longueur-001", "left": "Froid", "right": "Chaud" } ] }
```
Obligatoires : `id`, `left`, `right` (différents). Une même paire ne doit apparaître qu'une fois, dans un sens ou dans l'autre. Textes courts : ils tiennent de chaque côté du cadran sur un petit écran.

## `lexicon@1` : mots rares et définitions (implémenté : baratin, « Mytho Dico »)

```json
{ "schema": "nuage-games/lexicon@1", "game": "baratin", "items": [
  { "id": "baratin-001", "word": "Callipyge", "grammar": "adjectif", "definition": "Qui a de belles fesses" } ] }
```
Obligatoires : `id`, `word` (unique), `grammar`, `definition`. La définition est affichée au milieu de celles des joueurs : courte, sans point final, avec une majuscule, et sans reprendre le mot. Les définitions sont écrites de mémoire ; aucune source n'est enregistrée.

## `choice@1` : questions à quatre réponses (implémenté : quizeclair, « Le Quiz éclair »)

```json
{ "schema": "nuage-games/choice@1", "game": "quizeclair",
  "themes": [ { "key": "geo", "name": "Géographie" } ],
  "items": [
  { "id": "quizeclair-001", "theme": "geo", "question": "Quelle est la capitale de l’Australie ?", "answers": ["Canberra", "Sydney", "Melbourne", "Perth"], "source": "https://fr.wikipedia.org/wiki/Canberra" } ] }
```
Obligatoires : `id`, `theme` (une `key` de `themes`), `question` (90 caractères au plus), `answers` (quatre réponses différentes, 28 caractères au plus, **la bonne en premier** : le jeu les mélange), `source` (page où la bonne réponse a été vérifiée). Éviter les faits qui changent, comme les records. L'ordre de `themes` donne aussi l'icône (`ICON` dans `quizeclair.js`). Contrôle : `npm test` dans `server/`.

## `prompts@1` : phrases à compléter (implémenté : motsenlair, « Mots en l'air »)

```json
{ "schema": "nuage-games/prompts@1", "game": "motsenlair", "words": ["moustache"], "items": [
  { "id": "motsenlair-001", "kind": "phrase", "text": "Les chats dominent le monde grâce à ___." },
  { "id": "motsenlair-061", "kind": "replique", "who": "Le serveur", "line": "Vous prendrez quoi ?", "by": "Le client", "text": "___" },
  { "id": "motsenlair-106", "kind": "annonce", "title": "À louer", "text": "Studio 9 m², vue sur ___." } ] }
```
Obligatoires : `id`, `kind` (`phrase`, `replique` ou `annonce`), `text` avec un seul trou `___` (75 caractères au plus). `replique` demande aussi `who`, `line` et `by` ; `annonce` demande `title`. `words` : mots à placer, un seul mot chacun, sans espace ni trait d'union, tous différents. Contrôle : `npm test` dans `server/`.

## Contrôle

```powershell
powershell -ExecutionPolicy Bypass -File tools\validate-data.ps1          # erreurs = code 1
powershell -ExecutionPolicy Bypass -File tools\validate-data.ps1 -Strict  # les doublons deviennent des erreurs
```
