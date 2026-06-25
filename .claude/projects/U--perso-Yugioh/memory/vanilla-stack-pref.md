---
name: vanilla-stack-pref
description: Préférence pour HTML/CSS/JS vanilla, sans build ni grosses dépendances
metadata:
  type: feedback
---

Pour le projet Yu-Gi-Oh! Draft, l'utilisateur a demandé de réaliser le projet
sans installer beaucoup de choses, en se concentrant sur HTML/CSS/JavaScript de
base.

**Why:** simplicité, pas d'étape de build, et contrainte technique [[no-symlinks-drive]].
**How to apply:** front en HTML/CSS/JS vanilla servi statiquement ; serveur en
Node avec modules natifs uniquement (`http`, `fs`) — pas de framework, pas de
`npm install`. Données cartes via l'API publique YGOPRODeck (fetch).
