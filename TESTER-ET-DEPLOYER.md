# 🧪 Tester & 🚀 Mettre en ligne — guide pratique

Mémo pour développer, tester en local, puis déployer sur Render sans rien casser.

---

## 1. Tester en local (avant toute mise en ligne)

Le projet est en **Node pur, sans dépendance** → pas besoin de `npm install` pour lancer.

```bash
npm start
```

Puis ouvre **http://localhost:3001** dans ton navigateur.

- C'est **exactement** le serveur déployé sur Render (`node server.mjs`) : ce qui marche en local marche en ligne.
- **Arrêter** : `Ctrl+C` dans le terminal.
- **Après une modif dans `public/`** (HTML / CSS / JS, cubes, boosters) → il suffit de **recharger la page** (F5).
- **Après une modif de `server.mjs`** → il faut **relancer** (`Ctrl+C` puis `npm start`).

### Tester un draft tout seul
Sur l'accueil, bouton **« 🎯 Draft solo (test) »** = un draft immédiat sans autre joueur.
(Le paquet te revient carte par carte jusqu'à l'ouverture du deckbuilder.)

### Checklist rapide avant de déployer
- [ ] La page charge sans erreur (ouvre la console du navigateur : F12 → onglet *Console*).
- [ ] Le mode Matrix défile correctement et les clics extraient les bonnes cartes.
- [ ] Un draft solo va jusqu'au deckbuilder et l'export `.ydk` fonctionne.
- [ ] Les filtres de boosters (ère / difficulté) et les cubes s'affichent bien.

---

## 2. Régénérer les données (cubes & boosters)

Les listes de cartes sont **pré-calculées** dans des fichiers JSON versionnés
(`public/cubes/*.json`, `public/boosters.json`). Le serveur ne les recalcule pas.

**Quand régénérer ?** Uniquement si tu modifies :
- les définitions de cubes → `scripts/gen-cubes.mjs`
- les listes de staples → `scripts/staples.mjs`
- le catalogue de boosters → `scripts/gen-boosters.mjs`

```bash
npm run gen
```

(lance `gen-cubes.mjs` puis `gen-boosters.mjs` ; nécessite une connexion internet
car ça interroge l'API YGOPRODeck). Ensuite reteste en local, **puis** commit + push.

> ⚠️ Les fichiers JSON générés doivent être **commités** : Render ne lance pas les scripts.

---

## 3. Mettre en ligne via Render

Render est branché sur le dépôt GitHub **`Mousscode1/ygo-draft`** (branche `main`)
et **redéploie automatiquement à chaque `git push`**. Il n'y a donc rien à faire
sur le site Render au quotidien.

### La marche à suivre (à chaque mise à jour)

```bash
git add -A
```

```bash
git status
```

(vérifie que tous les fichiers voulus sont bien listés, y compris les nouveaux
`public/cubes/*.json`)

```bash
git commit -m "Décris ici ce que tu as changé"
```

```bash
git push
```

→ Render détecte le push, rebuild (`npm install`) et redéploie en **1–2 min**.

### Suivre / forcer le déploiement
1. Va sur **https://dashboard.render.com** → service **ygo-draft**.
2. Onglet **Events** (ou **Logs**) : tu vois le build en cours puis « Live ».
3. Besoin de redéployer sans nouveau commit ? Bouton **Manual Deploy → Deploy latest commit**
   (ou *Clear build cache & deploy* si un build est bizarre).

### Vérifier en ligne
- Ouvre l'URL Render (`https://ygo-draft-xxxx.onrender.com`).
- Crée un lobby → l'URL devient `…?code=ABC123` → partage ce lien pour jouer à plusieurs.

---

## 4. Bon à savoir (offre gratuite Render)

- Le service **s'endort** après ~15 min sans visite ; le **premier accès** suivant met
  ~50 s à le réveiller, puis c'est fluide. (Normal, pas un bug.)
- Les **lobbies sont en mémoire** : un redéploiement ou une mise en veille **efface les
  parties en cours**. Déploie donc de préférence quand personne ne joue.
- Le port est fourni par Render via `process.env.PORT` (déjà géré dans `server.mjs`) —
  ne le code jamais en dur.

---

## 5. En cas de souci

| Symptôme | Piste |
|---|---|
| Page blanche / erreur JS | Console du navigateur (F12) ; teste d'abord en local |
| Un cube/booster n'apparaît pas | As-tu relancé `npm run gen` **et** commité les JSON ? |
| Render ne se met pas à jour | Vérifie que le `git push` est bien parti sur `main` ; regarde les *Events* Render |
| « Cube trop petit » au lancement | Le cube a moins de cartes que `packSize × packsPerPlayer × joueurs` |
| Build Render échoue | Onglet *Logs* Render ; souvent une version de Node (réglée à 20 dans `render.yaml`) |
