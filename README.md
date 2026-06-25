# 🃏 Yu-Gi-Oh! Draft

Application web de **draft Yu-Gi-Oh! en temps réel** — sans build, sans
dépendance npm. Front en HTML/CSS/JS vanilla, serveur en Node natif.

## Lancer
```bash
node server.mjs
```
Puis ouvre **http://localhost:3001**. Node 18+ requis (utilise `fetch` natif).

Pour jouer à plusieurs : partage le lien `?code=XXXXXX` (chaque joueur ouvre
l'app dans son navigateur). Le temps réel est assuré par du *polling* HTTP (1 s).

## Architecture
| Fichier | Rôle |
|---|---|
| `server.mjs` | Serveur HTTP natif : statique + API lobby/draft, moteur de draft, ouverture de boosters (cache cartes) |
| `public/index.html` | Page unique |
| `public/css/style.css` | Thème sombre, grilles de cartes, aperçu agrandi |
| `public/js/api.js` | Wrapper des routes `/api` |
| `public/js/app.js` | État client, polling, écrans (Accueil / Lobby / Draft / Deckbuilder) |
| `public/js/ydk.js` | Détection Extra Deck + génération/téléchargement `.ydk` |

Données cartes : API publique [YGOPRODeck](https://ygoprodeck.com/api-guide/).

## Fonctionnalités
- **Lobby temps réel** : création, lien d'invitation `?code=`, config par l'hôte, statut « prêt ».
- **Cube Draft** : import d'une liste de passcodes → boosters virtuels distribués équitablement, pick tour-par-tour (on passe le reste au voisin, sens alterné par round).
- **Booster / Sealed** : ouverture de sets officiels (ex. `Legend of Blue Eyes White Dragon`) avec 8 communes + 1 rare.
- **Deckbuilder** : réserve → Main (40–60) / Extra (≤15) / Side (≤15), routage auto des monstres d'Extra Deck, validation visuelle, aperçu agrandi au survol.
- **Export `.ydk`** : format officiel `#main` / `#extra` / `!side` + passcodes → importable dans YGOPro / Omega / Duelingbook.

## Pistes d'évolution
- Drag & drop natif (HTML5) dans le deckbuilder
- Recherche / filtres dans la réserve
- Liste cliquable des sets disponibles (`GET /api/sets`)
- Reconnexion joueur, persistance (fichier JSON ou SQLite)
- Distribution des raretés plus fidèle par extension
