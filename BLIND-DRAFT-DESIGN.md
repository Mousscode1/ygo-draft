# 🕶️ Blind Draft — Conception des Tags & de l'attribution

Document de conception (design). Couvre les **deux demandes** :
1. Une taxonomie **exhaustive** de tags/indices classés par catégorie.
2. Une **logique de pondération / attribution aléatoire** des tags.

Tout est **ancré sur les champs YGOPRODeck** réellement disponibles pour chaque
carte, donc directement implémentable :
`type`, `frameType`, `race`, `attribute`, `atk`, `def`, `level`, `desc`.

Pool visé : **Battle Packs** (Epic Dawn, War of the Giants, Monster League) +
**Cubes Staples** (Magies / Pièges génériques).

---

## 1. Principe : chaque tag a une « valeur de révélation » (reveal)

Chaque tag possède :
- une **catégorie** (Nature, Stats, Mécanique…),
- un **score de révélation `r` de 1 à 5** : à quel point il « vend » la carte.
  - `1` = très vague (des centaines de cartes) — ex. *Monstre*
  - `3` = indice fonctionnel utile — ex. *Destruction*
  - `5` = quasi-identifiant — ex. *Négation de coût en LP* (≈ Solemn)

Le score `reveal` est le levier central de l'équilibrage (§ 6). L'idée : **cumuler
un budget d'information cible** par carte, ni trop bas (illisible), ni trop haut
(évident).

---

## 2. Taxonomie des tags (exhaustive)

> Dérivation = comment le calculer depuis les données. `r` = score de révélation.

### A. Nature — *l'ancre la plus basique*
| Tag | Dérivation | r |
|---|---|---|
| `Monstre` | `frameType` ≠ spell/trap | 1 |
| `Magie` | `type` = "Spell Card" | 1 |
| `Piège` | `type` = "Trap Card" | 1 |

### B. Sous-type
| Tag | Dérivation | r |
|---|---|---|
| `Magie Normale` / `Continue` / `Équipement` / `Terrain` / `Jeu-Rapide` / `Rituelle` | `race` de la magie | 2 |
| `Piège Normal` / `Piège Continu` | `race` du piège | 2 |
| `Piège-Contre` | `race` = "Counter" | 3 |
| `Vanilla` (Normal) | `frameType` = "normal" | 2 |
| `Monstre à Effet` | `frameType` = "effect" | 1 |
| `Rituel` | `frameType` = "ritual" | 3 |
| `Extra Deck` (Fusion/Synchro/Xyz/Link) | `frameType` ∈ {fusion,synchro,xyz,link} | 3 |
| `Pendule` | `frameType` contient "pendulum" | 3 |
| `Tuner` | `type` contient "Tuner" | 3 |
| `Flip` | `type` contient "Flip" | 3 |
| `Gemini` / `Spirit` / `Union` / `Toon` | `type` | 3 |

### C. Attribut (monstres)
| Tag | Dérivation | r |
|---|---|---|
| `LUMIÈRE` `TÉNÈBRES` `EAU` `FEU` `TERRE` `VENT` `DIVIN` | `attribute` | 2 |

### D. Type/Race (monstres) — *24 valeurs possibles*
| Tag | Dérivation | r |
|---|---|---|
| `Dragon` `Magicien` `Guerrier` `Machine` `Démon` `Zombie` `Bête` `Bête-Guerrier` `Bête-Ailée` `Aqua` `Poisson` `Reptile` `Insecte` `Plante` `Roche` `Tonnerre` `Pyro` `Elfe` `Dinosaure` `Serpent-de-Mer` `Psychique` `Wyrm` `Cyberse` `Illusion` | `race` | 2 (3 si race rare : Wyrm, Cyberse, Psychique…) |

### E. Stats (monstres) — *par tranches, jamais la valeur brute (sauf option)*
**Niveau / Rang** (`level`)
| Tag | Seuil | r |
|---|---|---|
| `Bas Niveau` | 1–2 | 2 |
| `Niveau moyen` | 3–4 | 2 |
| `Haut Niveau` | 5–6 | 2 |
| `Boss` | 7+ | 3 |

**ATK** (`atk`)
| Tag | Seuil | r |
|---|---|---|
| `Sans attaque` | 0 | 3 |
| `Frêle` | 1–999 | 2 |
| `ATK modérée` | 1000–1899 | 2 |
| `Gros bras` | 1900–2499 | 3 |
| `Colosse` | 2500+ | 3 |

**DEF** (`def`)
| Tag | Seuil | r |
|---|---|---|
| `Sans défense` | 0 | 2 |
| `Mur` | ≥ 2000 | 2 |

**Formes remarquables**
| Tag | Dérivation | r |
|---|---|---|
| `Stats équilibrées` | `atk` = `def` | 2 |
| `Tout en attaque` | `def` = 0 et `atk` ≥ 1800 | 3 |

### F. Emplacement / déclencheur d'effet — *mots-clés dans `desc`*
| Tag | Motif recherché dans `desc` | r |
|---|---|---|
| `Agit depuis la main` | "from your hand", "in your hand" | 3 |
| `Effet au Cimetière` | "in the GY", "from the GY" | 3 |
| `Effet quand envoyé au Cimetière` | "is sent to the GY", "sent from the field to the GY" | 3 |
| `Effet à l'invocation` | "is Summoned", "is Normal Summoned" | 3 |
| `Effet quand détruit` | "is destroyed" | 3 |
| `Effet Flip` | "FLIP:" | 4 |
| `Effet rapide` | "Quick Effect", `race`="Quick-Play", `race`="Counter" | 3 |
| `Effet continu` | `race`="Continuous" ou "Continuous Effect" | 2 |
| `Réagit à l'attaque` | "attack", "battle", "When … declares an attack" | 3 |

### G. Mécanique de jeu — *mots-clés dans `desc`*
| Tag | Motif | r |
|---|---|---|
| `Destruction` | "destroy" | 3 |
| `Négation` | "negate" | 4 |
| `Bannissement` | "banish" | 3 |
| `Renvoi en main` | "return … to the hand", "to the hand" | 3 |
| `Vol de contrôle` | "take control", "gain control" | 4 |
| `Pioche` | "draw" | 3 |
| `Recherche` | "add … from your Deck to your hand" | 4 |
| `Invocation Spéciale` | "Special Summon" | 3 |
| `Sacrifice` | "Tribute" | 3 |
| `Brûlure` | "damage" (aux LP) | 3 |
| `Soin` | "gain … LP" | 3 |
| `Mill` | "send … from … Deck to the GY" | 3 |
| `Protection` | "cannot be destroyed", "unaffected", "cannot be targeted" | 4 |
| `Ciblage` | "target" | 2 |
| `Restriction adverse` | "your opponent cannot", "neither player can" | 4 |

### H. Rôle stratégique — *dérivé (combinaisons de F/G)*
| Tag | Règle | r |
|---|---|---|
| `Removal` | Destruction OU Bannissement OU Renvoi visant le terrain adverse | 4 |
| `Négateur` | Négation | 5 |
| `Moteur d'avantage` | Pioche OU Recherche | 4 |
| `Extender / Combo` | Invocation Spéciale générique (main/GY) | 4 |
| `Hand Trap` | `Agit depuis la main` + `Effet rapide` + tour adverse | 5 |
| `Floodgate` | `Restriction adverse` + `Effet continu` | 5 |
| `Beater / Aggro` | `atk` ≥ 1900, peu/pas d'effet | 3 |
| `Mur` | `def` ≥ 2000, orienté défense | 3 |
| `Toolbox / Recruteur` | Recherche/Invocation quand détruit | 4 |
| `Tech situationnel` | effet très conditionnel (peu de mots-clés génériques) | 4 |

### I. Coût / Contrainte — *mots-clés dans `desc`*
| Tag | Motif | r |
|---|---|---|
| `Coût en LP` | "Pay … LP", "half your LP" | 3 |
| `Coût de défausse` | "discard" | 3 |
| `Coût de Tribut` | "Tribute" (en coût) | 3 |
| `Auto-destruction` | "destroy this card", "during the End Phase" | 3 |
| `Une fois par tour` | "once per turn" | 2 |
| `Restriction d'invocation` | "cannot Special Summon except", "you cannot …" | 3 |
| `Condition de terrain` | "only if you control", "while you control" | 3 |

### J. Spécial — `[Millenium]`
- **Non dérivé** des données : attribué aléatoirement à une **fraction du pool**
  (probabilité `p_mil`, réglable par le créateur, défaut **12 %**).
- Affiché comme un tag **distinct et coloré** (doré).
- **Ne compte pas** dans le budget de révélation (§ 6) : c'est un indicateur de
  **pouvoir**, pas d'information sur la carte.
- Effet en jeu : quand la carte est draftée, le joueur débloque le pouvoir
  « **révéler la moitié (au choix) des cartes restantes du tirage en cours** ».

---

## 3. Résumé des catégories (pour l'UI de filtrage / couleurs)

| Code | Catégorie | Couleur d'indice suggérée |
|---|---|---|
| A/B | Nature & Sous-type | gris/bleu |
| C | Attribut | selon l'attribut |
| D | Type/Race | vert |
| E | Stats | ambre |
| F | Emplacement d'effet | violet |
| G | Mécanique | rouge |
| H | Rôle stratégique | or clair |
| I | Coût/Contrainte | orange |
| J | `[Millenium]` | doré (spécial) |

---

## 4. Modèle de données par carte (pré-calculé)

À générer **une fois** (script type `gen-blind.mjs`) pour tout le pool, puis servi
au client. On ne stocke **jamais** le nom/l'image côté client tant que la carte
n'est pas draftée.

```jsonc
{
  "id": 41420027,               // passcode (secret côté client jusqu'au pick)
  "candidates": [               // TOUS les tags applicables (calculés)
    { "tag": "Piège", "cat": "A", "r": 1 },
    { "tag": "Piège-Contre", "cat": "B", "r": 3 },
    { "tag": "Négation", "cat": "G", "r": 4 },
    { "tag": "Négateur", "cat": "H", "r": 5 },
    { "tag": "Coût en LP", "cat": "I", "r": 3 }
  ]
}
```

Le **sous-ensemble visible** est tiré au moment de bâtir le pool (§ 5), pour que
tous les joueurs voient les mêmes indices sur une même carte.

---

## 5. Algorithme d'attribution (pseudo-code)

```
function pickVisibleTags(candidates):
    # 0) garde-fous d'entrée
    if candidates.isEmpty: return ["Carte mystère"]        # cas extrême

    # 1) nombre de tags visibles k ∈ {1,2,3}
    k = weightedChoice({1: 0.20, 2: 0.50, 3: 0.30})
    k = min(k, candidates.length)

    # 2) budget d'information cible T (bande réglable)
    T = randInt(T_MIN, T_MAX)          # défaut [4, 7]

    chosen = []

    # 3) ANCRE obligatoire : 1 tag "lisible" d'une catégorie large (A/B/C/D/E)
    anchors = candidates.filter(cat in {A,B,C,D,E})
    # on évite de toujours montrer la plus banale ("Monstre") :
    chosen += weightedPick(anchors, weight = 1 / freqInPool(tag))

    # 4) INDICE FONCTIONNEL : si k>=2 et la carte a une mécanique/rôle, en mettre 1
    if k >= 2:
        funcs = candidates.filter(cat in {F,G,H,I}) - chosen
        if funcs not empty: chosen += randomPick(funcs)

    # 5) REMPLISSAGE jusqu'à k, sous contraintes
    while chosen.length < k:
        pool = candidates - chosen
        pool = pool.filter(passesConstraints(chosen, candidate, T))
        if pool empty: break
        chosen += weightedPick(pool, weight = 1 / freqInPool(tag))

    # 6) AJUSTEMENT du budget
    while sum(reveal(chosen)) < T_MIN and canUpgrade(chosen):
        swapVaguestForMoreSpecific(chosen, candidates)
    while sum(reveal(chosen)) > T_MAX and canDowngrade(chosen):
        swapMostRevealingForVaguer(chosen, candidates)

    # 7) si k == 1, le tag unique doit être "utile" (r >= 3), jamais "Monstre"
    if chosen.length == 1 and reveal(chosen[0]) < 3:
        chosen = [ mostInformativeCandidate(candidates) ]

    shuffle(chosen)                    # l'ordre ne doit pas trahir la catégorie
    return chosen

function passesConstraints(chosen, cand, T):
    # a) diversité de catégorie : max 1 tag par "catégorie fine"
    if cand.cat in categoriesOf(chosen): return false
    # b) pas deux tags quasi-identifiants ensemble
    if reveal(cand) == 5 and any(reveal(c)==5 for c in chosen): return false
    # c) paires-signatures interdites (voir liste ci-dessous)
    if isSignaturePair(cand, chosen): return false
    # d) ne pas exploser le budget
    if sum(reveal(chosen)) + reveal(cand) > T_MAX + 1: return false
    return true
```

### Paires-signatures interdites (anti-évidence)
Deux tags qui, **ensemble**, désignent presque la carte → n'en montrer qu'un :
- `Négateur` + `Piège-Contre`
- `Négateur` + `Coût en LP`
- `Hand Trap` + `Agit depuis la main`
- `Floodgate` + `Restriction adverse`
- `Removal` + `Destruction` (redondants)
- `Boss` + `Colosse` (redondants)

(la liste est extensible ; c'est une simple table `[[tagA, tagB], …]`.)

---

## 6. Pourquoi ça évite « trop évident » ET « trop illisible »

| Risque | Garde-fou dans l'algo |
|---|---|
| Carte **illisible** (1 tag vague) | Ancre obligatoire + `T_MIN` + règle « si k=1 alors r≥3 » |
| Carte **trop évidente** | `T_MAX` + interdiction de 2 tags `r=5` + paires-signatures |
| Toujours les **mêmes indices** | Tirage pondéré `1/fréquence` : les tags rares/savoureux sortent plus, les banals ("Monstre", "Magie") moins |
| **Redondance** (2 stats, 2 fois la même idée) | Diversité de catégorie (max 1 par catégorie fine) + paires redondantes |
| Vanilla **sans effet** (peu de candidats) | `k` plafonné au nombre de candidats → naturellement 1–2 tags (Type + Stats) |

### Réglages exposés au créateur (avant lancement)
| Paramètre | Défaut | Effet |
|---|---|---|
| `poolSize` | — | nb total de cartes cachées proposées |
| `T_MIN` / `T_MAX` | 4 / 7 | « difficulté » globale (bas = plus dur / plus caché) |
| distribution de `k` | 20/50/30 % | densité d'indices |
| `p_mil` | 12 % | fréquence de l'`[Millenium]` |
| sources | Battle Packs + Staples | pool de départ |

Un **curseur unique « Difficulté »** peut piloter `T_MIN/T_MAX` et la distribution
de `k` en même temps :
- *Facile* : T ∈ [6,9], k biaisé vers 3
- *Normal* : T ∈ [4,7], k = 2 dominant
- *Extrême* : T ∈ [2,4], k biaisé vers 1

---

## 7. Exemples concrets (tirages plausibles)

| Carte (cachée) | Candidats notables | Sortie possible (Normal) |
|---|---|---|
| **Solemn Judgment** | Piège, Piège-Contre, Négation, Négateur(5), Coût en LP | `Piège-Contre` · `Coût en LP` *(on évite `Négateur`+`Contre`)* |
| **Mystical Space Typhoon** | Magie, Jeu-Rapide, Destruction, Ciblage, Removal | `Magie Jeu-Rapide` · `Removal` |
| **Cyber Dragon** | Monstre, LUMIÈRE, Machine, Haut Niveau, Gros bras, Invocation Spéciale, Agit depuis la main | `Machine` · `Gros bras` · `Agit depuis la main` |
| **Sangan** | Monstre, TÉNÈBRES, Démon, Niveau moyen, Frêle, Recherche, Effet quand envoyé au Cimetière | `Démon` · `Recherche` *(Toolbox masqué pour ne pas trop vendre)* |
| **Effect Veiler** | Tuner, LUMIÈRE, Magicien, Sans attaque, Négation, Hand Trap(5), Agit depuis la main | `Tuner LUMIÈRE` · `Effet rapide` *(Hand Trap masqué : trop identifiant)* |

---

## 8. Notes d'intégration (hors périmètre de cette proposition, pour mémo)

- **Génération** : `scripts/gen-blind.mjs` — charge le pool (Battle Packs + staples),
  calcule `candidates` par carte, écrit `public/blind-pool.json`. Régénérable via `npm run gen`.
- **Serveur** : nouveau `mode: "blind"` dans `Draft.create` (pool commun, pick à tour
  de rôle) + action `revealHalf` (pouvoir Millenium) exposée par l'API.
- **Client** : écran d'accueil → carte « 🕶️ Blind Draft » ; vignette carte = dos de
  carte + puces de tags colorées par catégorie ; les vraies cartes ne se révèlent
  qu'après avoir été draftées (puis exportables en `.ydk`).
- **Anti-triche** : ne jamais envoyer `id`/nom/image au client tant que la carte est
  dans le pool ; ne transmettre que `candidates`/tags visibles + un identifiant opaque.
