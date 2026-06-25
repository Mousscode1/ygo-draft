# Déploiement sur Render (front + rooms multijoueur)

Render exécute Node en continu → les lobbies en mémoire fonctionnent, donc les
**rooms à plusieurs marchent**. Une seule URL à partager.

## Étapes

### 1. Mettre le code sur GitHub
```bash
git init
git add .
git commit -m "YGO Draft"
git branch -M main
git remote add origin https://github.com/<ton-compte>/ygo-draft.git
git push -u origin main
```

### 2. Créer le service sur Render
1. Va sur https://render.com et connecte-toi (compte gratuit, via GitHub).
2. **New → Blueprint**, sélectionne ton dépôt → Render lit `render.yaml`
   automatiquement. (Sinon : **New → Web Service** et règle à la main :
   *Runtime* Node, *Build* `npm install`, *Start* `node server.mjs`.)
3. Clique **Apply / Create** et attends la fin du build (1–2 min).

### 3. Jouer
- Render te donne une URL du type `https://ygo-draft-xxxx.onrender.com`.
- Ouvre-la, crée un lobby : l'URL devient `…?code=ABC123`.
- **Partage ce lien** (ou juste le code) à tes amis → ils rejoignent la room. 🎉

## Bon à savoir
- **Offre gratuite** : le service « s'endort » après ~15 min sans visite ; le
  premier accès suivant prend ~50 s à réveiller, puis c'est fluide.
- Le port est fourni par Render via `process.env.PORT` (déjà géré dans `server.mjs`).
- Pour mettre à jour : un simple `git push` redéploie automatiquement.
- Les fichiers `public/cubes/*.json` et `public/boosters.json` sont versionnés :
  pas besoin de relancer les scripts sur le serveur. Pour les régénérer en local :
  `npm run gen`.
