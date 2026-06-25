---
name: no-symlinks-drive
description: Le lecteur U: ne supporte pas les liens symboliques
metadata:
  type: project
---

Le projet vit sur `U:\perso\Yugioh`. Le système de fichiers de `U:` ne supporte
pas les symlinks : `npm install` échoue avec `ENOTSUP: ... symlink` dès qu'un
workspace npm (qui symlinke les packages locaux) est utilisé.

**Why:** toute approche monorepo/workspaces npm casse à l'install ici.
**How to apply:** éviter les npm workspaces et les deps `file:` ; préférer une
stack sans étape d'install (voir [[vanilla-stack-pref]]). Si une install est
indispensable, utiliser `npm install --install-links` (copie au lieu de symlink).
