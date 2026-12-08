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

## `pref@1` — Tu préfères ? (implémenté, `data/pref.json`)

```json
{ "schema": "nuage-games/pref@1", "game": "pref", "title": "Tu préfères ?",
  "questions": [ { "id": "pref-001", "a": "Pouvoir voler", "b": "Être invisible" } ] }
```
Obligatoires : `id`, `a`, `b` (non vides, différents). Doublon détecté si la même paire existe (ordre indifférent).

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

## `words@1` — listes de mots/catégories/cartes (implémenté : quidenous, intrus, bombe, 10secondes, motinterdit, lelien, personnagemystere)

```json
{ "schema": "nuage-games/words@1", "game": "intrus", "items": [ { "id": "intrus-001", "text": "Pizza" } ] }
```
Obligatoires : `id`, `text` (`title` à la place de `text` pour lelien). Champs propres à certains jeux, contrôlés par le validateur :
- `10secondes` : `target` (entier >= 1) ;
- `motinterdit` : `forbidden` (exactement 5 mots) ;
- `lelien` : `title`, `clues` (exactement 4 indices), `answer`.

## `values@1` — valeurs numériques à comparer (implémenté : plusoumoins)

```json
{ "schema": "nuage-games/values@1", "game": "plusoumoins", "themes": [
  { "key": "pop", "title": "Population des pays", "question": "a-t-il plus ou moins d'habitants que", "unit": "millions d'hab.",
    "items": [ { "id": "plusoumoins-001", "name": "France", "value": 68 } ] } ] }
```

Obligatoires par thème : `key` (unique), `title`, `question`, `unit`, au moins 2 `items` ; par élément : `id` unique, `name`, `value` (nombre >= 0).

## `people@1` — personnes et photos (implémenté : cheveux)

```json
{ "schema": "nuage-games/people@1", "game": "cheveux", "categories": ["Sport", "Fiction"],
  "themes": [ { "category": "Sport", "icon": "⚽" } ],
  "items": [ { "id": "cheveux-001", "category": "Sport", "name": "Lionel Messi", "aliases": ["messi", "leo messi"],
               "wikipedia": "Lionel Messi", "commons": null } ] }
```
Obligatoires : `id`, `category` (parmi `categories`), `name`, `aliases` (liste, éventuellement vide), et au moins une source de photo : `wikipedia` (titre de page Wikipédia EN) ou `commons` (fichier Wikimedia Commons, commençant par `File:`).
Si un jour les photos sont stockées dans le dépôt, le champ facultatif `image` (chemin relatif à la racine, fichier existant) est déjà contrôlé par le validateur.

## Contrôle

```powershell
powershell -ExecutionPolicy Bypass -File tools\validate-data.ps1          # erreurs = code 1
powershell -ExecutionPolicy Bypass -File tools\validate-data.ps1 -Strict  # les doublons deviennent des erreurs
```
