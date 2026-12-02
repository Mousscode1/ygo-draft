import { api } from "./api.js?v=28";
import { isExtraDeckCard, downloadYdk } from "./ydk.js?v=14";

// ============================================================
//  Helpers DOM
// ============================================================
const $ = (sel) => document.querySelector(sel);
const app = $("#app");
const banner = $("#banner");
const overlay = $("#preview-overlay");
const preview = $("#preview");
const previewActions = $("#preview-actions");
const previewClose = $("#preview-close");
const previewPrev = $("#preview-prev");
const previewNext = $("#preview-next");

// Appareil tactile (pas de vrai survol) → on bascule sur une modale verrouillée.
const coarse = matchMedia("(hover: none), (pointer: coarse)").matches;

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    n.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return n;
}

function showError(msg) {
  banner.textContent = msg;
  banner.hidden = !msg;
  if (msg) setTimeout(() => (banner.hidden = true), 4000);
}

// --- Aperçu carte : flottant au survol (souris) ou modale verrouillée (tactile) ---
function hidePreview() {
  overlay.hidden = true;
  overlay.className = "preview-overlay";
  previewActions.replaceChildren();
}
function showFloating(src) {
  overlay.className = "preview-overlay floating";
  preview.src = src;
  overlay.hidden = false;
}
// Ne masque que l'aperçu flottant (survol souris), jamais la modale tactile verrouillée.
function hideHoverPreview() { if (overlay.classList.contains("floating")) hidePreview(); }

// --- Modale verrouillée avec navigation ◀ ▶ entre cartes ---
// items : [{ src, name, pick }] ; se ferme via ✕, tap sur le fond, ou Échap.
let zoomItems = [], zoomIndex = 0, zoomOpenedAt = 0;
function renderZoom() {
  const it = zoomItems[zoomIndex];
  if (!it) return;
  preview.src = it.src;
  preview.alt = it.name || "";
  previewActions.replaceChildren(
    ...(it.pick
      ? [el("button", { class: "primary big",
          onclick: (e) => { e.stopPropagation(); const p = it.pick; hidePreview(); p(); } }, it.pickLabel || "✅ Choisir cette carte")]
      : []));
  const multi = zoomItems.length > 1;
  previewPrev.hidden = previewNext.hidden = !multi;
  previewPrev.disabled = zoomIndex <= 0;
  previewNext.disabled = zoomIndex >= zoomItems.length - 1;
}
function openZoomSession(items, index) {
  overlay.className = "preview-overlay locked";
  zoomItems = items;
  zoomIndex = Math.max(0, Math.min(index, items.length - 1));
  renderZoom();
  overlay.hidden = false;
  zoomOpenedAt = Date.now();
}
// Compat : ouverture d'une seule carte (sans navigation).
function openZoom(src, name, onPick, pickLabel) { openZoomSession([{ src, name, pick: onPick, pickLabel }], 0); }
function zoomStep(d) {
  const n = zoomIndex + d;
  if (n >= 0 && n < zoomItems.length) { zoomIndex = n; renderZoom(); }
}
previewPrev.addEventListener("click", (e) => { e.stopPropagation(); zoomStep(-1); });
previewNext.addEventListener("click", (e) => { e.stopPropagation(); zoomStep(1); });
previewClose.addEventListener("click", (e) => { e.stopPropagation(); hidePreview(); });
overlay.addEventListener("click", (e) => {
  // Fermeture au clic sur le fond sombre — mais on ignore le tout premier tap
  // (celui qui a ouvert la modale) qui peut « fantôme-cliquer » le fond sur mobile.
  if (!overlay.classList.contains("locked")) return;
  if (Date.now() - zoomOpenedAt < 400) return;
  if (!e.target.closest("#preview-actions, #preview, .preview-nav, #preview-close")) hidePreview();
});
document.addEventListener("keydown", (e) => {
  if (overlay.hidden || !overlay.classList.contains("locked")) {
    if (e.key === "Escape") hidePreview();
    return;
  }
  if (e.key === "Escape") hidePreview();
  else if (e.key === "ArrowLeft") zoomStep(-1);
  else if (e.key === "ArrowRight") zoomStep(1);
});

// Ouvre le zoom sur un bouton-carte, avec navigation sur toutes ses cartes sœurs.
function openZoomFromButton(btn) {
  const sibs = [...(btn.parentElement?.children || [])].filter((c) => c._zoom);
  const items = sibs.map((c) => c._zoom);
  const idx = sibs.indexOf(btn);
  openZoomSession(items.length ? items : [btn._zoom], Math.max(0, idx));
}

// Vignette de carte (clic optionnel + zoom)
function cardEl(card, onClick) {
  const img = el("img", {
    class: "card-img", src: card.img, alt: card.name,
    loading: "lazy", draggable: "false",
  });
  const big = card.imgBig || card.img;
  img.dataset.big = big;
  if (coarse) {
    // Tactile : le tap ouvre le zoom (navigable ◀▶ ; bouton « Choisir » si jouable).
    const btn = el("button", { class: "card-btn", title: card.name }, img);
    btn._zoom = { src: big, name: card.name, pick: onClick ? () => onClick(card) : null };
    btn.addEventListener("click", () => openZoomFromButton(btn));
    return btn;
  }
  return onClick
    ? el("button", { class: "card-btn", title: card.name, onclick: () => onClick(card) }, img)
    : el("span", { class: "card-btn", title: card.name }, img);
}

// aperçu agrandi global (délégation)
if (!coarse) {
  document.addEventListener("mouseover", (e) => {
    const img = e.target.closest(".card-img");
    if (!img) return;
    showFloating(img.dataset.big);
  });
  document.addEventListener("mousemove", (e) => {
    if (overlay.hidden || !overlay.classList.contains("floating")) return;
    // Auto-correction : si le curseur n'est plus sur une carte (mouseout parfois
    // manqué quand la carte survolée est retirée du DOM), on masque l'aperçu.
    if (!e.target.closest(".card-img")) { hidePreview(); return; }
    const x = Math.min(e.clientX + 18, innerWidth - 250);
    const y = Math.min(e.clientY + 18, innerHeight - 360);
    preview.style.left = x + "px";
    preview.style.top = y + "px";
  });
  document.addEventListener("mouseout", (e) => {
    if (e.target.closest(".card-img")) hidePreview();
  });
  // Un clic (pick, action deckbuilder…) re-rend la vue et retire la carte survolée
  // → on masque l'aperçu FLOTTANT dès le mousedown (jamais la modale verrouillée,
  //   sinon le bouton « Drafter » d'une carte révélée serait retiré avant le clic).
  document.addEventListener("mousedown", hideHoverPreview);
} else {
  // Tactile : zoom aussi pour les cartes non-jouables (deckbuilder, réserve) rendues en .card-img brut.
  document.addEventListener("click", (e) => {
    const img = e.target.closest(".card-img");
    if (!img || img.closest(".card-btn, .blind-card, .pool-card")) return; // gérés ailleurs
    // Session navigable sur toutes les cartes .card-img du même conteneur.
    const container = img.closest(".mini-grid, .pack-grid") || img.parentElement;
    const imgs = [...container.querySelectorAll(".card-img")].filter((im) => !im.closest(".card-btn"));
    const items = imgs.map((im) => ({ src: im.dataset.big, name: im.alt || "", pick: null }));
    const idx = imgs.indexOf(img);
    openZoomSession(items.length ? items : [{ src: img.dataset.big, name: img.alt || "", pick: null }], Math.max(0, idx));
  });
}

// ============================================================
//  État client
// ============================================================
const state = {
  playerId: localStorage.getItem("playerId") || null,
  code: localStorage.getItem("code") || null,
  phase: null,
  poll: null,
};

const DEFAULT_CONFIG = {
  mode: "cube",
  maxPlayers: 4,
  timePerPick: 45,
  packSize: 15,
  packsPerPlayer: 3,
  cubeList: [],
  // composition de boosters : [{ set: "<nom exact>", count: N }]
  boosters: [{ set: "Legend of Blue Eyes White Dragon", count: 3 }],
};

const DEFAULT_BLIND = {
  mode: "blind",
  maxPlayers: 4,
  timePerPick: 0,
  name: "",           // nom du draft (affiché + nom du fichier .ydk)
  packs: 5,           // nb de boosters ouverts par joueur
  packSize: 9,        // cartes par booster (total draft = packs × packSize)
  difficulty: "normal",
  milPct: 12,         // % de cartes portant le bonus Œil du Millénium
  rodPct: 8,          // % de cartes portant la Baguette du Millénium
  puzzlePct: 8,       // % de cartes portant le Puzzle du Millénium
};

// Données chargées une fois (remplies au démarrage, réaffichées au prochain tick)
let presetCubes = [];
let allSets = [];
let boosterCatalog = [];
api.cubeIndex().then((x) => { presetCubes = x || []; lastLobbySig = null; }).catch(() => {});
api.sets().then((x) => { allSets = (x || []).map((s) => s.set_name).filter(Boolean); lastLobbySig = null; }).catch(() => {});
api.boosters().then((x) => { boosterCatalog = x || []; lastLobbySig = null; }).catch(() => {});

function setSession(code, playerId) {
  state.code = code;
  state.playerId = playerId;
  localStorage.setItem("code", code);
  localStorage.setItem("playerId", playerId);
  history.replaceState(null, "", `?code=${code}`);
}
function clearSession() {
  localStorage.removeItem("code");
  localStorage.removeItem("playerId");
  state.code = state.playerId = null;
}

// ============================================================
//  Boucle de synchronisation (polling 1s)
// ============================================================
function startPolling() {
  stopPolling();
  state.poll = setInterval(tick, 1000);
  tick();
}
function stopPolling() {
  if (state.poll) clearInterval(state.poll);
  state.poll = null;
}

let snapshot = null;
let lastLobbySig = null;
async function tick() {
  if (!state.code || !state.playerId) return;
  try {
    snapshot = await api.state(state.code, state.playerId);
  } catch (e) {
    showError(e.message);
    if (/introuvable|inconnu/i.test(e.message)) { clearSession(); renderHome(); stopPolling(); }
    return;
  }
  const phase = snapshot.lobby.phase;
  if (phase === "lobby") {
    // Évite de re-rendre (et de voler le focus) si rien n'a changé.
    const sig = JSON.stringify(snapshot.lobby);
    if (sig !== lastLobbySig) { lastLobbySig = sig; renderLobby(snapshot); }
  } else if (phase === "drafting") {
    if (snapshot.draft?.mode === "blind") {
      // Re-render uniquement si l'état a changé (évite d'interrompre une sélection locale).
      const sig = JSON.stringify(snapshot.draft) + JSON.stringify(snapshot.lobby.players);
      if (sig !== lastBlindSig) { lastBlindSig = sig; renderBlindDraft(snapshot); }
    } else if (snapshot.draft?.mode === "grab") {
      grabSync(snapshot); // monde physique persistant (ne se reconstruit pas à chaque poll)
    } else renderDraft(snapshot);
  } else if (phase === "deckbuilding") {
    if (state.phase !== "deckbuilding") { stopGrab(); renderDeckbuilder(snapshot.pool || [], snapshot.lobby.config?.name || ""); }
    stopPolling(); // le deckbuilder est local à partir d'ici
  }
  state.phase = phase;
}
let lastBlindSig = null;

// ============================================================
//  Écran : Accueil
// ============================================================
function renderHome() {
  state.phase = "home";
  const urlCode = new URLSearchParams(location.search).get("code") || "";
  const nameInput = el("input", { value: localStorage.getItem("name") || "", placeholder: "Pseudo" });
  const codeInput = el("input", { value: urlCode, placeholder: "ABC123",
    oninput: (e) => (e.target.value = e.target.value.toUpperCase()) });

  const getName = () => {
    const n = nameInput.value.trim();
    if (n) localStorage.setItem("name", n);
    return n;
  };

  const create = async () => {
    const name = getName();
    if (!name) return showError("Entre un pseudo");
    try {
      const { code, playerId } = await api.createLobby(name, { ...DEFAULT_CONFIG });
      setSession(code, playerId);
      startPolling();
    } catch (e) { showError(e.message); }
  };
  const join = async () => {
    const name = getName();
    if (!name) return showError("Entre un pseudo");
    try {
      const { playerId } = await api.joinLobby(codeInput.value.trim(), name);
      setSession(codeInput.value.trim().toUpperCase(), playerId);
      startPolling();
    } catch (e) { showError(e.message); }
  };
  // Draft solo instantané (config par défaut) — pratique pour tester.
  const soloTest = async () => {
    const name = getName() || "Solo";
    try {
      const { code, playerId } = await api.createLobby(name,
        { ...DEFAULT_CONFIG, mode: "booster", maxPlayers: 1 });
      setSession(code, playerId);
      await api.start(code, playerId);
      startPolling();
    } catch (e) { showError(e.message); }
  };

  app.replaceChildren(
    el("div", { class: "panel" },
      el("h2", {}, "Rejoindre une partie"),
      el("label", {}, "Pseudo", nameInput),
      el("div", { class: "row" },
        el("button", { class: "primary", onclick: create }, "Créer un lobby"),
        el("button", { onclick: soloTest, title: "Lance un draft solo avec la config par défaut (3 boosters LOB)" },
          "🎯 Draft solo (test)")),
      el("p", { class: "muted small" }, "Le draft solo te fait piocher tout le paquet carte par carte — idéal pour tester."),
      el("hr"),
      el("label", {}, "Code du lobby", codeInput),
      el("button", { onclick: join }, "Rejoindre")
    ),
    el("div", { class: "panel" },
      el("h2", {}, "⚡ Mode Matrix (mur de cartes défilant)"),
      el("p", { class: "muted" }, "Solo : une grille de cartes défile, extrais-les au clic pour bâtir ton deck."),
      el("button", { class: "primary", onclick: renderNoahSetup }, "Entrer dans la matrice →")),
    el("div", { class: "panel" },
      el("h2", {}, "🕶️ Blind Draft"),
      el("p", { class: "muted" }, "Drafte à l'aveugle : tu ouvres des boosters de cartes face cachée, guidé seulement par des étiquettes (type, rôle, mécanique…). Certaines cartes portent un pouvoir Millénium (👁️ Œil, 🪄 Baguette, 🧩 Puzzle) !"),
      el("button", { class: "primary", onclick: () => renderBlindSetup(getName()) }, "⚙️ Configurer & jouer →")),
    el("div", { class: "panel" },
      el("h2", {}, "🌀 Pioche à l'aveugle"),
      el("p", { class: "muted" }, "Un plateau de cartes solides, face cachée, avec de la physique. L'identité est cachée : utilise tes pouvoirs — 💨 Coup de vent et 🔦 Rayon de scan — pour révéler les étiquettes, puis pioche !"),
      el("button", { class: "primary", onclick: () => renderGrabSetup(getName()) }, "🌀 Entrer →")),
    el("div", { class: "panel" },
      el("h2", {}, "📖 Boosters disponibles"),
      el("p", { class: "muted" }, "Explore le contenu de chaque extension officielle."),
      el("button", { onclick: renderCatalog }, "Voir les boosters →"))
  );
}

// ============================================================
//  Mode Matrix — mur de cartes défilant (solo)
// ============================================================
let noah = null;
let audioCtx = null, muted = false;
const rndOf = (a) => a[Math.floor(Math.random() * a.length)];

// petit son de synthèse (WebAudio, sans fichier)
function beep(freq = 660, dur = 0.08, type = "square", vol = 0.05) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    o.connect(g); g.connect(audioCtx.destination);
    const t = audioCtx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur);
  } catch { /* audio indispo */ }
}

function renderNoahSetup() {
  state.phase = "noah-setup";
  let cubeIds = [];
  const status = el("p", { class: "muted" }, "Aucun cube chargé.");
  const refresh = (n, label) => {
    status.textContent = n ? `Source : ${label} — ${n} cartes.` : "Aucun cube chargé.";
    status.className = n ? "ok" : "muted";
    startBtn.disabled = !n;
  };

  const checklist = cubeChecklist([], true, async (checked) => {
    try { cubeIds = await unionCubes(checked); refresh(cubeIds.length, `${checked.length} cube(s)`); }
    catch { showError("Impossible de charger ces cubes"); }
  });

  const fileInput = el("input", { type: "file", accept: ".txt,.json,.ydk", hidden: "",
    onchange: (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        cubeIds = parseCubeFile(String(r.result));
        if (!cubeIds.length) return showError("Aucun passcode trouvé");
        refresh(cubeIds.length, "cube importé");
      };
      r.readAsText(f);
    } });

  const speed = el("select", {},
    el("option", { value: "1400" }, "Lent"),
    el("option", { value: "1000", selected: "" }, "Normal"),
    el("option", { value: "650" }, "Rapide"));

  const cols = el("select", {},
    el("option", { value: "0", selected: "" }, "Auto (largeur écran)"),
    ...[3, 4, 5, 6, 7, 8].map((n) => el("option", { value: String(n) }, `${n} par ligne`)));

  const target = el("select", {},
    el("option", { value: "40", selected: "" }, "40 cartes (Main mini)"),
    el("option", { value: "50" }, "50 cartes"),
    el("option", { value: "60" }, "60 cartes"));

  const highlander = el("input", { type: "checkbox" });

  const startBtn = el("button", { class: "primary", disabled: "",
    onclick: async () => {
      startBtn.disabled = true;
      startBtn.textContent = "Chargement des cartes…";
      beep(440, 0.05); // débloque l'audio (geste utilisateur)
      try {
        const cards = await api.cards(cubeIds);
        if (!cards.length) throw new Error("vide");
        renderNoah(cards, +speed.value, +target.value, +cols.value, highlander.checked);
      } catch {
        showError("Échec du chargement des cartes");
        startBtn.disabled = false; startBtn.textContent = "⚡ Entrer dans la matrice";
      }
    } }, "⚡ Entrer dans la matrice");

  app.replaceChildren(
    el("div", { class: "panel" },
      el("div", { class: "row spread" },
        el("h2", {}, "⚡ Mode Matrix — préparation"),
        el("button", { onclick: renderHome }, "← Retour")),
      el("label", {}, "Cubes préfaits (coche un ou plusieurs) :"),
      checklist,
      el("div", { class: "row" },
        el("button", { onclick: () => fileInput.click() }, "📂 Importer un cube"), fileInput),
      el("label", {}, "Vitesse de défilement", speed),
      el("label", {}, "Cartes par ligne", cols),
      el("label", {}, "Objectif de cartes", target),
      el("label", { class: "check" }, highlander,
        el("span", {}, "🃏 Mode Highlander (chaque carte une seule fois)")),
      status,
      el("p", { class: "muted small" }, "Un mur de cartes défile : clique pour les extraire. Quand l'objectif est atteint, passe au deckbuilder puis exporte le .ydk."),
      el("div", { class: "row" }, startBtn))
  );
}

function stopNoah() {
  if (noah) { noah.alive = false; cancelAnimationFrame(noah.raf); noah = null; }
}

// Dimensions d'une carte (ratio officiel ~59:86)
const CARD_W = 116, CARD_H = Math.round((CARD_W * 86) / 59), GAP = 12, ROW_H = CARD_H + GAP;

function renderNoah(pool, stepMs, targetN, colsPref, highlander = false) {
  state.phase = "noah";
  // En Highlander, on ne peut pas dépasser le nombre de cartes uniques du cube.
  if (highlander) targetN = Math.min(targetN, pool.length);
  // stepMs et colsPref sont modifiables en direct via le panneau de réglages
  noah = { picks: [], pickedIds: new Set(), highlander, alive: true, raf: 0,
    pool, celebrated: false, stepMs, colsPref: colsPref || 0, rebuild: null };

  // Tire une carte du pool ; en Highlander, évite celles déjà extraites.
  const pickFromPool = () => {
    if (!highlander || noah.pickedIds.size >= pool.length) return rndOf(pool);
    let c, guard = 0;
    do { c = rndOf(pool); } while (noah.pickedIds.has(c.id) && ++guard < 50);
    return c;
  };

  const counter = el("span", { class: "noah-count" }, "0");
  const goal = el("span", { class: "muted" }, ` / ${targetN}`);
  const fill = el("div", { class: "progress-fill" });
  const muteBtn = el("button", { onclick: () => { muted = !muted; muteBtn.textContent = muted ? "🔇" : "🔊"; } }, "🔊");
  const finishBtn = el("button", { onclick: () => { const p = noah.picks.slice(); stopNoah(); renderDeckbuilder(p); } },
    "✅ Terminer → Deckbuilder");

  // --- réglages en direct ---
  const speedSlider = el("input", { type: "range", min: "350", max: "1800", step: "50",
    value: String(2150 - stepMs),
    oninput: (e) => { noah.stepMs = 2150 - +e.target.value; } });
  const colsSelect = el("select", {
    onchange: (e) => { noah.colsPref = +e.target.value; noah.rebuild?.(); } },
    el("option", { value: "0", selected: noah.colsPref === 0 }, "Auto"),
    ...[3, 4, 5, 6, 7, 8].map((n) =>
      el("option", { value: String(n), selected: noah.colsPref === n }, `${n}/ligne`)));
  const settings = el("div", { class: "noah-settings", hidden: "" },
    el("label", {}, "🐢 Vitesse 🐇", speedSlider),
    el("label", {}, "Cartes par ligne", colsSelect));
  const gearBtn = el("button", { title: "Réglages de la matrice",
    onclick: () => { settings.hidden = !settings.hidden; } }, "⚙");

  const hud = el("div", {},
    el("div", { class: "noah-hud" },
      el("div", {}, "Extraites : ", counter, goal),
      el("div", { class: "progress" }, fill),
      el("div", { class: "row" }, gearBtn, muteBtn, finishBtn,
        el("button", { onclick: () => { stopNoah(); renderHome(); } }, "✕ Quitter"))),
    settings);

  const track = el("div", { class: "grid-track" });
  const stage = el("div", { class: "grid-stage" }, track);

  app.replaceChildren(el("div", { class: "noah-wrap" }, el("div", { class: "noah-grid-bg" }), hud, stage));

  function updateProgress() {
    counter.textContent = String(noah.picks.length);
    counter.classList.remove("pulse"); void counter.offsetWidth; counter.classList.add("pulse");
    const pct = Math.min(100, (noah.picks.length / targetN) * 100);
    fill.style.width = pct + "%";
    if (noah.picks.length >= targetN && !noah.celebrated) {
      noah.celebrated = true;
      fill.classList.add("done");
      finishBtn.classList.add("primary", "glow");
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.12, "triangle", 0.06), i * 90));
    }
  }

  // effet Matrix : pluie de glyphes verts sur la carte, puis dématérialisation
  function matrixDissolve(cardEl) {
    const w = cardEl.clientWidth, h = cardEl.clientHeight;
    const cv = document.createElement("canvas");
    cv.className = "matrix-cv"; cv.width = w; cv.height = h;
    cardEl.appendChild(cv);
    const ctx = cv.getContext("2d");
    const fs = 13, cols = Math.max(1, Math.floor(w / fs));
    const drops = Array.from({ length: cols }, () => Math.random() * h);
    const glyphs = "アァカサタナハマヤラ0123456789ABCDEF$#@%&";
    const start = performance.now();
    cardEl.classList.add("dissolving");
    (function frame(t) {
      const e = t - start;
      ctx.fillStyle = "rgba(0,0,0,0.16)"; ctx.fillRect(0, 0, w, h);
      ctx.font = fs + "px monospace";
      for (let i = 0; i < cols; i++) {
        ctx.fillStyle = Math.random() > 0.92 ? "#d6ffd6" : "#39ff14";
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], i * fs, drops[i]);
        drops[i] = drops[i] > h ? 0 : drops[i] + fs;
      }
      if (e < 720 && cardEl.isConnected) requestAnimationFrame(frame);
      else cv.remove();
    })(start);
  }

  function setCard(cardEl, card) {
    cardEl._card = card;
    cardEl.querySelector("img").src = card.img;
    cardEl.querySelector("img").alt = card.name;
    cardEl.title = card.name;
  }

  function capture(cardEl) {
    if (cardEl.dataset.busy || !cardEl._card) return;
    const card = cardEl._card;
    if (highlander && noah.pickedIds.has(card.id)) {
      // Déjà extraite : refus (buzz + secousse), on la remplace aussitôt.
      beep(160, 0.12, "sawtooth", 0.05);
      cardEl.classList.add("rejected");
      setTimeout(() => { cardEl.classList.remove("rejected"); if (cardEl.isConnected) setCard(cardEl, pickFromPool()); }, 360);
      return;
    }
    cardEl.dataset.busy = "1";
    beep(880, 0.06, "square", 0.05);
    setTimeout(() => beep(1245, 0.05, "square", 0.04), 55);
    matrixDissolve(cardEl);
    if (highlander) noah.pickedIds.add(card.id);
    noah.picks.push(card);
    updateProgress();
    setTimeout(() => {
      if (cardEl.isConnected) {
        setCard(cardEl, pickFromPool());   // on refait apparaître une nouvelle carte
        cardEl.dataset.busy = "";
        cardEl.classList.remove("dissolving");
      }
    }, 720);
  }

  function makeCard() {
    const card = pickFromPool();
    const node = el("div", { class: "grid-card", title: card.name },
      el("img", { src: card.img, alt: card.name, draggable: "false", loading: "lazy" }));
    node._card = card;
    node.addEventListener("click", () => capture(node));
    return node;
  }

  function makeRow(cols) {
    const row = el("div", { class: "grid-row" });
    for (let i = 0; i < cols; i++) row.appendChild(makeCard());
    return row;
  }

  // construction initiale + boucle de défilement (rAF)
  // rowH est MESURÉ sur le DOM : les cartes s'étirent en 1fr, donc la hauteur
  // réelle d'une rangée diffère de l'estimation ROW_H. Utiliser la vraie valeur
  // supprime le micro-saut (« rebond ») à chaque recyclage de rangée.
  let curCols = 6, offset = 0, rowH = ROW_H;
  function buildGrid() {
    const stageW = stage.clientWidth || 800;
    const stageH = stage.clientHeight || 460;
    const auto = Math.max(2, Math.floor((stageW + GAP) / (CARD_W + GAP)));
    curCols = noah.colsPref > 0 ? noah.colsPref : auto;
    track.replaceChildren();
    track.style.setProperty("--cols", curCols);
    // première rangée « sonde » pour mesurer la hauteur réelle (aspect-ratio → dispo sans image chargée)
    const probe = makeRow(curCols);
    track.appendChild(probe);
    rowH = probe.getBoundingClientRect().height || ROW_H;
    const rows = Math.ceil(stageH / rowH) + 3;
    for (let r = 1; r < rows; r++) track.appendChild(makeRow(curCols));
    offset = 0;
  }
  noah.rebuild = buildGrid;

  requestAnimationFrame(() => {
    buildGrid();
    let last = performance.now();
    (function loop(t) {
      if (!noah || !noah.alive) return;
      const pxPerMs = rowH / noah.stepMs; // vitesse ajustable en direct
      offset += pxPerMs * (t - last); last = t;
      while (offset >= rowH) {
        offset -= rowH;
        track.removeChild(track.firstElementChild);
        track.appendChild(makeRow(curCols));
      }
      track.style.transform = `translateY(${-offset}px)`;
      noah.raf = requestAnimationFrame(loop);
    })(last);
  });
}

// ============================================================
//  Écran : Catalogue des boosters (accessible depuis l'accueil)
// ============================================================
async function renderCatalog() {
  state.phase = "catalog";
  const cat = await api.boosters().catch(() => []);
  const shown = cat.filter(matchesFilter);
  app.replaceChildren(
    el("div", { class: "panel" },
      el("div", { class: "row spread" },
        el("h2", {}, `Boosters disponibles (${cat.length})`),
        el("button", { onclick: renderHome }, "← Retour")),
      filterBar(renderCatalog),
      el("p", { class: "muted small" }, `${shown.length} booster(s) affiché(s).`),
      el("div", { class: "booster-pick" },
        ...shown.map((b) =>
          el("div", { class: "booster-card",
            title: RATING_LABEL[b.rating] || "",
            onclick: () => renderSetContents(b) },
            ratingDot(b),
            el("img", { class: "booster-img", src: b.image, alt: b.name, loading: "lazy" }),
            el("div", { class: "booster-label" }, b.code, eraTag(b)),
            el("div", { class: "muted small" }, b.fr || b.name)))))
  );
}

// Contenu (cartes) d'un booster
async function renderSetContents(booster) {
  state.phase = "set";
  app.replaceChildren(
    el("div", { class: "panel" },
      el("div", { class: "row spread" },
        el("h2", {}, `${booster.code} — ${booster.name}`),
        el("button", { onclick: renderCatalog }, "← Catalogue")),
      el("p", { class: "muted" }, "Chargement des cartes…"))
  );
  let cards = [];
  try { cards = await api.setcards(booster.name); }
  catch { return showError("Impossible de charger ce set"); }
  if (!Array.isArray(cards)) cards = [];

  app.replaceChildren(
    el("div", { class: "panel" },
      el("div", { class: "row spread" },
        el("h2", {}, `${booster.code} — ${booster.name}`),
        el("button", { onclick: renderCatalog }, "← Catalogue")),
      el("p", { class: "muted" }, `${cards.length} cartes — survole pour agrandir.`),
      el("div", { class: "mini-grid" }, ...cards.map((c) => cardEl(c))))
  );
}

// Extrait les passcodes (entiers) d'un fichier .txt/.json/.ydk importé.
function parseCubeFile(text) {
  text = text.trim();
  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const json = JSON.parse(text);
      const arr = Array.isArray(json) ? json : json.ids || [];
      return arr.map(Number).filter((n) => n);
    } catch { /* fallthrough */ }
  }
  // .ydk / .txt : un passcode par ligne, on ignore #main/#extra/!side
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("!"))
    .map(Number)
    .filter((n) => n);
}

// --- Champs de configuration : mode Cube ---
// --- Sélection multi-cubes (cases à cocher, fusion des passcodes) ---
const cubeCache = {};
async function cubeIdsFor(id) {
  if (!cubeCache[id]) cubeCache[id] = await api.cube(id).then((c) => c.ids || []).catch(() => []);
  return cubeCache[id];
}
async function unionCubes(ids) {
  const set = new Set();
  for (const id of ids) (await cubeIdsFor(id)).forEach((x) => set.add(x));
  return [...set];
}
// Liste de cases à cocher des cubes préfaits. onChange(checkedIds[]) reçoit la
// liste des cubes cochés LUE EN DIRECT du DOM (robuste aux re-renders).
function cubeChecklist(selectedIds, isHost, onChange) {
  const box = el("div", { class: "cube-checklist" });
  const read = () => [...box.querySelectorAll("input:checked")].map((i) => i.value);
  for (const c of presetCubes) {
    box.appendChild(el("label", { class: "check" },
      el("input", { type: "checkbox", value: c.id, disabled: !isHost,
        checked: selectedIds.includes(c.id) ? "" : undefined,
        onchange: () => onChange(read()) }),
      el("span", {}, `${c.name} (${c.count})`)));
  }
  return box;
}

function cubeFields(cfg, isHost, update) {
  const num = (label, key, min, def) =>
    el("label", {}, label,
      el("input", { type: "number", min, value: cfg[key] ?? def, disabled: !isHost,
        onchange: (e) => update({ [key]: +e.target.value }) }));

  const count = (cfg.cubeList || []).length;
  const needed = (cfg.packSize ?? 15) * (cfg.packsPerPlayer ?? 3);
  const status = count
    ? el("p", { class: count >= needed * 2 ? "ok" : "muted" },
        `Cube actuel : ${count} cartes (≈ ${needed}/joueur requis).`)
    : el("p", { class: "muted" }, "Aucun cube chargé.");

  // Multi-sélection de cubes préfaits (fusionnés) — lecture directe du DOM
  const selectedIds = cfg.cubeIds || [];
  const onToggle = async (checked) => {
    try {
      const list = await unionCubes(checked);
      update({ cubeIds: checked, cubeList: list });
    } catch { showError("Impossible de charger ces cubes"); }
  };

  // import fichier (remplace la sélection de cubes)
  const fileInput = el("input", { type: "file", accept: ".txt,.json,.ydk", hidden: "",
    onchange: (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const ids = parseCubeFile(String(r.result));
        if (!ids.length) return showError("Aucun passcode trouvé dans le fichier");
        update({ cubeList: ids, cubeIds: [] });
        showError(`Cube importé : ${ids.length} cartes ✅`);
      };
      r.readAsText(f);
    } });

  return [
    num("Taille d'un booster", "packSize", 3, 15),
    num("Boosters / joueur", "packsPerPlayer", 1, 3),
    el("label", {}, "Cubes préfaits (coche un ou plusieurs) :"),
    cubeChecklist(selectedIds, isHost, onToggle),
    el("div", { class: "row" },
      el("button", { disabled: !isHost, onclick: () => fileInput.click() }, "📂 Importer un cube (.txt/.json/.ydk)"),
      fileInput),
    status,
    el("label", {}, "Liste du cube (passcodes éditables)",
      el("textarea", { rows: 4, disabled: !isHost,
        onchange: (e) => update({ cubeList: e.target.value.split(/[\s,]+/).map(Number).filter((n) => n), cubeIds: [] }) },
        (cfg.cubeList || []).join(", "))),
  ];
}

// --- Drafts de packs sauvegardés (localStorage) ---
const PRESETS_KEY = "boosterPresets";
const loadPresets = () => { try { return JSON.parse(localStorage.getItem(PRESETS_KEY)) || []; } catch { return []; } };
const savePresets = (list) => localStorage.setItem(PRESETS_KEY, JSON.stringify(list));
// Re-render immédiat du lobby (les presets sont locaux, hors config serveur).
const refreshLobby = () => { if (snapshot && snapshot.lobby?.phase === "lobby") renderLobby(snapshot); };

// --- Filtres de boosters (ère + aptitude au draft) ---
const ERAS = [["", "Toutes"], ["DM", "DM"], ["GX", "GX"], ["5D", "5D's"], ["ZX", "Zexal"], ["BP", "Battle Pack"]];
const ERA_LABEL = { DM: "Duel Monsters", GX: "GX", "5D": "5D's", ZX: "Zexal", BP: "Battle Pack" };
const RATINGS = [["", "Toutes"], ["bien", "🟢 Bien"], ["moyen", "🟡 Moyen"], ["nul", "🔴 Nul"]];
const RATING_LABEL = { bien: "🟢 Bien pour le draft", moyen: "🟡 Moyen pour le draft", nul: "🔴 Déconseillé en draft" };
let boosterFilter = { era: "", rating: "" };
const matchesFilter = (b) =>
  (!boosterFilter.era || b.era === boosterFilter.era) &&
  (!boosterFilter.rating || b.rating === boosterFilter.rating);

// Barre de filtres réutilisable ; onChange re-rend l'écran courant.
function filterBar(onChange) {
  const chip = (group, val, label) =>
    el("button", { class: "chip" + (boosterFilter[group] === val ? " active" : ""),
      onclick: () => { boosterFilter[group] = val; onChange(); } }, label);
  return el("div", { class: "filter-bar" },
    el("div", { class: "chip-row" }, el("span", { class: "chip-lbl" }, "Ère :"),
      ...ERAS.map(([v, l]) => chip("era", v, l))),
    el("div", { class: "chip-row" }, el("span", { class: "chip-lbl" }, "Draft :"),
      ...RATINGS.map(([v, l]) => chip("rating", v, l))));
}
// Pastille de note (couleur) + tag d'ère à poser sur une vignette de booster.
const ratingDot = (b) => el("span", { class: "rate rate-" + b.rating, title: RATING_LABEL[b.rating] || "" });
const eraTag = (b) => el("span", { class: "era-tag" }, ERA_LABEL[b.era] || b.era);

// --- Champs de configuration : mode Booster (sélection visuelle) ---
function boosterFields(cfg, isHost, update) {
  const list = cfg.boosters || [];
  const total = list.reduce((a, b) => a + (b.count || 0), 0);
  const countOf = (name) => list.find((b) => b.set === name)?.count || 0;

  // Presets : sauvegarder / charger la composition de boosters courante.
  const presets = loadPresets();
  const nameInput = el("input", { placeholder: "Nom du draft (ex : Retro 3 packs)", disabled: !isHost });
  const saveBtn = el("button", { disabled: !isHost, onclick: () => {
    const nm = nameInput.value.trim();
    if (!nm) return showError("Donne un nom au draft");
    if (!list.length) return showError("Aucun booster à sauvegarder");
    savePresets([...presets.filter((p) => p.name !== nm), { name: nm, boosters: list }]);
    showError(`Draft « ${nm} » sauvegardé ✅`);
    refreshLobby();
  } }, "💾 Sauvegarder");
  const presetSelect = el("select", { disabled: !isHost || !presets.length },
    el("option", { value: "" }, presets.length ? "— Charger un draft sauvegardé —" : "— Aucun draft sauvegardé —"),
    ...presets.map((p) => {
      const n = (p.boosters || []).reduce((a, b) => a + (b.count || 0), 0);
      return el("option", { value: p.name }, `${p.name} (${n} booster${n > 1 ? "s" : ""})`);
    }));
  const loadBtn = el("button", { disabled: !isHost, onclick: () => {
    const p = presets.find((x) => x.name === presetSelect.value);
    if (!p) return showError("Choisis un draft à charger");
    update({ boosters: p.boosters });
    showError(`Draft « ${p.name} » chargé ✅`);
  } }, "📥 Charger");
  const delBtn = el("button", { disabled: !isHost, title: "Supprimer ce draft", onclick: () => {
    const nm = presetSelect.value;
    if (!nm) return;
    savePresets(presets.filter((p) => p.name !== nm));
    showError(`Draft « ${nm} » supprimé`);
    refreshLobby();
  } }, "🗑");
  const presetsBox = el("fieldset", { class: "presets" },
    el("label", {}, "💾 Drafts de packs sauvegardés"),
    el("div", { class: "row" }, presetSelect, loadBtn, delBtn),
    el("div", { class: "row" }, nameInput, saveBtn));

  const setCount = (name, n) => {
    n = Math.max(0, n);
    let next = list.filter((b) => b.set !== name);
    if (n > 0) next = [...next, { set: name, count: n }];
    update({ boosters: next });
  };

  // grille des boosters cliquables (clic = +1, badge = quantité), filtrée
  const shown = boosterCatalog.filter(matchesFilter);
  const grid = el("div", { class: "booster-pick" },
    ...shown.map((b) => {
      const n = countOf(b.name);
      return el("div", { class: "booster-card" + (n ? " active" : ""), title: `${b.fr || b.name}\n${RATING_LABEL[b.rating] || ""}` },
        ratingDot(b),
        n ? el("span", { class: "badge" }, "×" + n) : null,
        el("img", { class: "booster-img", src: b.image, alt: b.name,
          loading: "lazy",
          onclick: isHost ? () => setCount(b.name, countOf(b.name) + 1) : undefined }),
        el("div", { class: "booster-label" }, b.code, eraTag(b)),
        isHost && n
          ? el("div", { class: "row qty-row" },
              el("button", { onclick: () => setCount(b.name, n - 1) }, "−"),
              el("span", {}, n),
              el("button", { onclick: () => setCount(b.name, n + 1) }, "+"))
          : null);
    }));

  return [
    el("p", { class: "muted" }, `Total : ${total} booster(s) / joueur — clique sur un booster pour l'ajouter.`),
    presetsBox,
    filterBar(refreshLobby),
    el("p", { class: "muted small" }, `${shown.length} booster(s) affiché(s).`),
    grid,
  ];
}

// --- Champs de configuration : mode Blind Draft ---
function blindFields(cfg, isHost, update) {
  const num = (label, key, min, def, max) =>
    el("label", {}, label,
      el("input", { type: "number", min, max, value: cfg[key] ?? def, disabled: !isHost,
        onchange: (e) => update({ [key]: +e.target.value }) }));
  const diff = el("select", { disabled: !isHost, onchange: (e) => update({ difficulty: e.target.value }) },
    el("option", { value: "facile", selected: cfg.difficulty === "facile" }, "Facile (plus d'indices)"),
    el("option", { value: "normal", selected: (cfg.difficulty || "normal") === "normal" }, "Normal"),
    el("option", { value: "extreme", selected: cfg.difficulty === "extreme" }, "Extrême (indices rares)"));
  const total = (cfg.packs ?? 5) * (cfg.packSize ?? 9);
  return [
    el("label", {}, "Nom du draft",
      el("input", { value: cfg.name || "", disabled: !isHost, placeholder: "ex : Mon draft rétro",
        onchange: (e) => update({ name: e.target.value }) })),
    num("Boosters / joueur", "packs", 1, 5, 30),
    num("Cartes par booster", "packSize", 2, 9, 15),
    el("label", {}, "Difficulté des indices", diff),
    num("% cartes 👁️ Œil (révélation)", "milPct", 0, 12, 100),
    num("% cartes 🪄 Baguette (vol)", "rodPct", 0, 8, 100),
    num("% cartes 🧩 Puzzle (blocage)", "puzzlePct", 0, 8, 100),
    el("p", { class: "muted small" }, `≈ ${total} cartes draftées / joueur. Pool : Battle Packs + Staples (Magies/Pièges). Draft tournant : tu prends 1 carte, le booster passe au voisin, tu reçois le sien, etc.`),
  ];
}

function grabFields(cfg, isHost, update) {
  const num = (label, key, min, def, max) =>
    el("label", {}, label,
      el("input", { type: "number", min, max, value: cfg[key] ?? def, disabled: !isHost,
        onchange: (e) => update({ [key]: +e.target.value }) }));
  const diff = el("select", { disabled: !isHost, onchange: (e) => update({ difficulty: e.target.value }) },
    el("option", { value: "facile", selected: cfg.difficulty === "facile" }, "Facile (plus de tags révélés)"),
    el("option", { value: "normal", selected: (cfg.difficulty || "normal") === "normal" }, "Normal"),
    el("option", { value: "extreme", selected: cfg.difficulty === "extreme" }, "Extrême (tags rares)"));
  return [
    el("label", {}, "Nom du draft",
      el("input", { value: cfg.name || "", disabled: !isHost, placeholder: "ex : Pioche du vendredi",
        onchange: (e) => update({ name: e.target.value }) })),
    num("Cartes sur le plateau", "boardSize", 12, 48, 90),
    num("Cartes à piocher (objectif)", "target", 1, 15, 60),
    el("label", {}, "Difficulté des indices", diff),
    el("p", { class: "muted small" }, "Plateau partagé, tour par tour. Pouvoirs à conditions (énergie gagnée en piochant) : 🔦 Scan focalisé, 💨 Coup de vent, 👁️ Vision."),
  ];
}

// ============================================================
//  Écran : Lobby
// ============================================================
function renderLobby(snap) {
  const l = snap.lobby;
  const me = l.players.find((p) => p.id === state.playerId);
  const isHost = me?.isHost;
  const cfg = l.config;
  const shareLink = `${location.origin}${location.pathname}?code=${l.code}`;

  const update = (patch) =>
    api.setConfig(l.code, state.playerId, { ...cfg, ...patch }).catch((e) => showError(e.message));

  const num = (label, key, min, def) =>
    el("label", {}, label,
      el("input", { type: "number", min, value: cfg[key] ?? def, disabled: !isHost,
        onchange: (e) => update({ [key]: +e.target.value }) }));

  const modeFields = cfg.mode === "cube" ? cubeFields(cfg, isHost, update)
    : cfg.mode === "blind" ? blindFields(cfg, isHost, update)
    : cfg.mode === "grab" ? grabFields(cfg, isHost, update)
    : boosterFields(cfg, isHost, update);

  app.replaceChildren(
    el("div", { class: "cols" },
      el("div", { class: "panel" },
        el("h2", {}, `Lobby ${l.code}`),
        el("p", { class: "muted" }, "Lien d'invitation (clic = copier) :"),
        el("code", { class: "link", title: "Copier",
          onclick: () => { navigator.clipboard.writeText(shareLink); showError("Lien copié ✅"); } },
          shareLink),
        el("h3", {}, `Joueurs (${l.players.length}/${cfg.maxPlayers})`),
        el("ul", { class: "players" },
          ...l.players.map((p) =>
            el("li", {}, `${p.isHost ? "👑 " : ""}${p.name} ${p.ready ? "✅" : "…"}`)))
      ),
      el("div", { class: "panel" },
        el("h3", {}, "Configuration"),
        el("fieldset", {},
          el("label", {}, "Mode",
            el("select", { disabled: !isHost, onchange: (e) => update({ mode: e.target.value }) },
              el("option", { value: "cube", selected: cfg.mode === "cube" }, "Cube Draft"),
              el("option", { value: "booster", selected: cfg.mode === "booster" }, "Booster / Sealed (sets officiels)"),
              el("option", { value: "blind", selected: cfg.mode === "blind" }, "🕶️ Blind Draft"),
              el("option", { value: "grab", selected: cfg.mode === "grab" }, "🌀 Pioche à l'aveugle"))),
          num("Joueurs max", "maxPlayers", 2, 4),
          num("Temps par pick (s, 0 = illimité)", "timePerPick", 0, 45),
          ...modeFields
        ),
        el("div", { class: "row" },
          el("button", { onclick: () => api.setReady(l.code, state.playerId, !me?.ready).catch((e) => showError(e.message)) },
            me?.ready ? "Annuler prêt" : "Je suis prêt"),
          isHost && el("button", { class: "primary",
            title: l.players.length < 2 ? "Tu peux lancer seul pour tester" : "",
            onclick: async (e) => {
              const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Lancement…";
              try { await api.start(l.code, state.playerId); lastLobbySig = null; lastBlindSig = null; await tick(); }
              catch (err) { btn.disabled = false; showError(err.message); }
            } },
            l.players.length < 2 ? "Lancer (solo)" : "Lancer le draft"))
      )
    )
  );
}

// ============================================================
//  Écran : Draft
// ============================================================
function renderDraft(snap) {
  hideHoverPreview(); // ferme l'aperçu SURVOL (desktop) au re-render, sans toucher la modale tactile
  const d = snap.draft;
  if (!d) { app.replaceChildren(el("div", { class: "panel" }, "Préparation du draft…")); return; }

  const header = el("div", { class: "row spread" },
    el("h2", {}, `Pick ${d.pickNumber}`),
    d.timeLeft != null && !d.waiting ? el("span", { class: "timer" }, `⏱ ${d.timeLeft}s`) : null);

  const packBody = d.waiting
    ? el("p", { class: "muted" }, "⏳ En attente du paquet du voisin…")
    : el("div", { class: "pack-grid" },
        ...d.currentPack.map((c) =>
          cardEl(c, (card) => api.pick(state.code, state.playerId, card.id).then(tick).catch((e) => showError(e.message)))));

  app.replaceChildren(
    el("div", { class: "panel" }, header, packBody),
    el("div", { class: "panel" },
      el("h3", {}, `Ma réserve (${d.pool.length})`),
      el("div", { class: "mini-grid" }, ...d.pool.map((c) => cardEl(c))))
  );
}

// ============================================================
//  Écran : Réglages Blind Draft (solo ou lobby)
// ============================================================
let blindKeptIds = null; // sous-ensemble de cartes choisi (null = tout le pool)
let blindCube = "";      // cube de base ("" = pool générique)
const BLIND_POOL_PRESETS = "blindPoolPresets";
const loadPoolPresets = () => { try { return JSON.parse(localStorage.getItem(BLIND_POOL_PRESETS)) || []; } catch { return []; } };
const savePoolPresets = (l) => localStorage.setItem(BLIND_POOL_PRESETS, JSON.stringify(l));

let blindSetupState = null; // conserve les réglages quand on va éditer le pool
function renderBlindSetup(prefillName = "") {
  state.phase = "blind-setup";
  const S = blindSetupState || {};
  const pseudo = el("input", { value: prefillName || localStorage.getItem("name") || "", placeholder: "Pseudo" });
  const nameI = el("input", { value: S.name || "", placeholder: "Nom du draft (ex : Mon draft rétro)" });
  const numF = (label, def, min, max) => {
    const i = el("input", { type: "number", value: def, min, max });
    return { label: el("label", {}, label, i), get: () => Math.max(min, Math.min(max, +i.value || 0)) };
  };
  const packs = numF("Boosters / joueur", S.packs ?? 5, 1, 30);
  const size = numF("Cartes par booster", S.packSize ?? 9, 2, 15);
  const dsel = S.difficulty || "normal";
  const diff = el("select", {},
    el("option", { value: "facile", selected: dsel === "facile" ? "" : undefined }, "Facile (plus d'indices)"),
    el("option", { value: "normal", selected: dsel === "normal" ? "" : undefined }, "Normal"),
    el("option", { value: "extreme", selected: dsel === "extreme" ? "" : undefined }, "Extrême (indices rares)"));
  const eye = numF("% 👁️ Œil — révèle la moitié du booster", S.milPct ?? 12, 0, 100);
  const rod = numF("% 🪄 Baguette — vole une carte adverse", S.rodPct ?? 8, 0, 100);
  const puz = numF("% 🧩 Puzzle — bloque une carte", S.puzzlePct ?? 8, 0, 100);
  const neck = numF("% 📿 Collier — révèle un genre (temporaire)", S.neckPct ?? 8, 0, 100);
  const consI = el("input", { type: "checkbox", ...(S.consistency ? { checked: "" } : {}) });
  const consN = numF("Cartes d'un même Type/Attribut avant bonus", S.consThreshold ?? 3, 2, 12);
  const boonsI = el("input", { type: "checkbox", ...(S.boons ? { checked: "" } : {}) });
  const snapshotSetup = () => { blindSetupState = { ...build() }; delete blindSetupState.pool; };
  const build = () => ({
    mode: "blind", maxPlayers: 4, timePerPick: 0, name: nameI.value.trim(),
    packs: packs.get(), packSize: size.get(), difficulty: diff.value,
    milPct: eye.get(), rodPct: rod.get(), puzzlePct: puz.get(), neckPct: neck.get(),
    consistency: consI.checked, consThreshold: consN.get(), boons: boonsI.checked,
    ...(blindCube ? { cube: blindCube } : {}),
    ...(blindKeptIds ? { pool: blindKeptIds } : {}),
  });
  // Sélecteur de cube de base ("" = pool générique)
  const cubeSel = el("select", { onchange: () => { blindCube = cubeSel.value; blindKeptIds = null; refreshPoolStatus(); } },
    el("option", { value: "" }, "Pool générique (staples & cartes liées)"));
  api.blindCubes().then((cubes) => {
    for (const c of cubes) {
      const o = el("option", { value: c.id }, `${c.name} (${c.count})`);
      if (c.id === blindCube) o.selected = "selected";
      cubeSel.appendChild(o);
    }
  }).catch(() => {});
  const poolStatus = el("p", { class: "muted small" });
  const refreshPoolStatus = () => {
    const base = blindCube ? "cube sélectionné" : "pool générique";
    poolStatus.textContent = blindKeptIds
      ? `Base : ${base} — limité à ${blindKeptIds.length} carte(s).`
      : `Base : ${base} (toutes les cartes).`;
  };
  refreshPoolStatus();
  const savePseudo = () => { const n = pseudo.value.trim(); if (n) localStorage.setItem("name", n); return n; };
  let launching = false; // évite les doubles lancements (double-clic → 2 lobbies)
  const solo = async (e) => {
    if (launching) return; launching = true;
    const btn = e?.currentTarget; if (btn) { btn.disabled = true; btn.textContent = "Lancement…"; }
    const n = savePseudo() || "Solo";
    try {
      const { code, playerId } = await api.createLobby(n, { ...build(), maxPlayers: 1 });
      setSession(code, playerId); await api.start(code, playerId); startPolling();
    } catch (err) { launching = false; if (btn) { btn.disabled = false; btn.textContent = "🎯 Jouer en solo"; } showError(err.message); }
  };
  const lobby = async (e) => {
    const n = savePseudo(); if (!n) return showError("Entre un pseudo");
    if (launching) return; launching = true;
    const btn = e?.currentTarget; if (btn) btn.disabled = true;
    try {
      const { code, playerId } = await api.createLobby(n, build());
      setSession(code, playerId); startPolling();
    } catch (err) { launching = false; if (btn) btn.disabled = false; showError(err.message); }
  };
  app.replaceChildren(
    el("div", { class: "panel" },
      el("div", { class: "row spread" },
        el("h2", {}, "🕶️ Blind Draft — réglages"),
        el("button", { onclick: goHome }, "← Retour")),
      el("label", {}, "Pseudo", pseudo),
      el("label", {}, "Nom du draft", nameI),
      packs.label, size.label,
      el("label", {}, "Difficulté des indices", diff),
      el("h3", {}, "Taux des pouvoirs Millénium"),
      el("p", { class: "muted small" }, "Pourcentage de cartes portant chaque pouvoir (0 = désactivé)."),
      eye.label, rod.label, puz.label, neck.label,
      el("h3", {}, "Modes bonus (optionnels)"),
      el("label", { style: "display:flex;align-items:center;gap:.5rem;justify-content:flex-start" }, consI,
        el("span", {}, "🎁 Récompenser la consistance")),
      el("p", { class: "muted small" },
        "Chaque fois que ta réserve atteint N monstres d'un même Type (ou N d'un même Attribut), tu choisis 1 monstre parmi 3 du même Type / Attribut."),
      consN.label,
      el("label", { style: "display:flex;align-items:center;gap:.5rem;justify-content:flex-start" }, boonsI,
        el("span", {}, "🎲 Mode Boons (rogue-lite)")),
      el("p", { class: "muted small" },
        "À la fin de chaque booster, choisis 1 offre parmi 3 (gros monstre, removal, type/attribut au choix…) : une carte correspondante aléatoire rejoint ta réserve."),
      el("h3", {}, "Pool de cartes"),
      el("label", {}, "Cube de base", cubeSel),
      poolStatus,
      el("div", { class: "row" },
        el("button", { onclick: () => { snapshotSetup(); renderBlindPoolEditor(() => renderBlindSetup()); } },
          "🃏 Voir / limiter le pool"),
        blindKeptIds ? el("button", { onclick: () => { blindKeptIds = null; refreshPoolStatus(); } }, "↺ Pool complet") : null),
      el("div", { class: "row" },
        el("button", { class: "primary", onclick: solo }, "🎯 Jouer en solo"),
        el("button", { onclick: lobby }, "👥 Créer un lobby (multi)")),
      el("p", { class: "muted small" }, "En multi, la Baguette et le Puzzle ciblent les adversaires.")));
}

// ============================================================
//  Écran : Éditeur du pool Blind Draft (voir / limiter / sauvegarder)
// ============================================================
async function renderBlindPoolEditor(backFn) {
  state.phase = "blind-pool";
  const pool = await api.blindPoolList(blindCube).catch(() => []);
  const kept = new Set(blindKeptIds || pool.map((c) => c.id));

  const counter = el("span", { class: "muted" });
  const updateCounter = () => (counter.textContent = `${kept.size} / ${pool.length} incluses`);
  const grid = el("div", { class: "mini-grid pool-grid" });
  const search = el("input", { placeholder: "Rechercher une carte…" });
  const cardNode = (c) => {
    const n = el("div", { class: "pool-card" + (kept.has(c.id) ? "" : " excluded"), title: c.name,
      onclick: () => { kept.has(c.id) ? kept.delete(c.id) : kept.add(c.id); n.classList.toggle("excluded"); updateCounter(); } },
      // loupe : voir la carte en grand (lire l'effet) sans (dé)sélectionner
      el("button", { class: "pool-zoom", title: "Voir la carte (effet)",
        onclick: (e) => { e.stopPropagation(); openZoom(c.imgBig || c.img, c.name); } }, "🔍"),
      el("img", { class: "card-img", src: c.img, alt: c.name, loading: "lazy", draggable: "false" }),
      el("span", { class: "pool-name" }, c.name));
    return n;
  };
  // --- filtres : catégorie + rôle/mécanique + type + attribut + source ---
  let activeCat = "", activeRole = "", activeType = "", activeAttr = "", activeSrc = "";
  const CAT_ORDER = ["Monstre", "Magie", "Piège", "Vanilla", "Tuner", "Rituel", "Fusion", "Synchro", "Xyz", "Link",
    "Pendule", "Flip", "Spirit", "Union", "Gemini", "Toon",
    "Piège Normal", "Piège Continu", "Piège-Contre",
    "Magie Normale", "Magie Continue", "Magie d'Équipement", "Magie de Terrain", "Magie Jeu-Rapide", "Magie Rituelle"];
  // Tags fonctionnels les plus utiles pour retirer des cartes (floodgate, removal…).
  const ROLE_ORDER = ["Floodgate", "Removal", "Négateur", "Négation", "Destruction", "Bannissement",
    "Renvoi en main", "Vol de contrôle", "Restriction adverse", "Hand Trap", "Moteur d'avantage",
    "Pioche", "Recherche", "Extender / Combo", "Invocation Spéciale", "Protection", "Beater / Aggro",
    "Inflige des dégâts", "Envoie du Deck au Cimetière", "Sacrifice", "Ciblage",
    "Coût en LP", "Coût de défausse", "Une fois par tour", "Restriction d'invocation", "Condition de terrain"];
  const TYPE_ORDER = ["Dragon", "Magicien", "Guerrier", "Bête-Guerrier", "Machine", "Démon", "Zombie", "Bête",
    "Bête-Ailée", "Aqua", "Poisson", "Serpent-de-Mer", "Reptile", "Insecte", "Plante", "Roche", "Tonnerre",
    "Pyro", "Elfe", "Dinosaure", "Psychique", "Wyrm", "Cyberse", "Illusion"];
  const ATTR_ORDER = ["LUMIÈRE", "TÉNÈBRES", "EAU", "FEU", "TERRE", "VENT", "DIVIN"];
  const SRC_ORDER = ["Battle Pack 1", "Battle Pack 2", "Battle Pack 3", "Staples Monstres", "Staples Magies",
    "Staples Pièges", "Extra générique", "Terrains", "Normaux", "Classiques hors BP", "Support Type/Attribut"];
  const presentCats = new Set(pool.flatMap((c) => c.cats || []));
  const presentRoles = new Set(pool.flatMap((c) => c.roles || []));
  // types/attributs LIÉS (monstre + support magie/piège) → chips + filtre élargi
  const presentTypes = new Set(pool.flatMap((c) => c.linkTypes || (c.type ? [c.type] : [])));
  const presentAttrs = new Set(pool.flatMap((c) => c.linkAttrs || (c.attr ? [c.attr] : [])));
  const presentSrc = new Set(pool.flatMap((c) => c.src || []));
  const cats = CAT_ORDER.filter((c) => presentCats.has(c));
  const roles = ROLE_ORDER.filter((r) => presentRoles.has(r));
  const types = TYPE_ORDER.filter((t) => presentTypes.has(t));
  const attrs = ATTR_ORDER.filter((a) => presentAttrs.has(a));
  const srcs = SRC_ORDER.filter((s) => presentSrc.has(s));
  const catBar = el("div", { class: "chip-row pool-filter" });
  const roleBar = el("div", { class: "chip-row pool-filter" });
  const typeBar = el("div", { class: "chip-row pool-filter" });
  const attrBar = el("div", { class: "chip-row pool-filter" });
  const srcBar = el("div", { class: "chip-row pool-filter" });
  const filtered = () => {
    const q = search.value.trim().toLowerCase();
    return pool.filter((c) =>
      (!q || c.name.toLowerCase().includes(q)) &&
      (!activeCat || (c.cats || []).includes(activeCat)) &&
      (!activeRole || (c.roles || []).includes(activeRole)) &&
      (!activeType || (c.linkTypes || (c.type ? [c.type] : [])).includes(activeType)) &&
      (!activeAttr || (c.linkAttrs || (c.attr ? [c.attr] : [])).includes(activeAttr)) &&
      (!activeSrc || (c.src || []).includes(activeSrc)));
  };
  const drawList = () => {
    grid.replaceChildren(...filtered().map(cardNode));
    [...catBar.children].forEach((ch) => ch.classList.toggle("active", ch.dataset.v === activeCat));
    [...roleBar.children].forEach((ch) => ch.classList.toggle("active", ch.dataset.v === activeRole));
    [...typeBar.children].forEach((ch) => ch.classList.toggle("active", ch.dataset.v === activeType));
    [...attrBar.children].forEach((ch) => ch.classList.toggle("active", ch.dataset.v === activeAttr));
    [...srcBar.children].forEach((ch) => ch.classList.toggle("active", ch.dataset.v === activeSrc));
    updateActionLabels();
  };
  const chip = (val, label, set) => {
    const b = el("button", { class: "chip", onclick: () => { set(val); drawList(); } }, label);
    b.dataset.v = val;
    return b;
  };
  catBar.append(chip("", "Toutes", (v) => (activeCat = v)), ...cats.map((c) => chip(c, c, (v) => (activeCat = v))));
  roleBar.append(chip("", "Tous", (v) => (activeRole = v)), ...roles.map((r) => chip(r, r, (v) => (activeRole = v))));
  typeBar.append(chip("", "Tous", (v) => (activeType = v)), ...types.map((t) => chip(t, t, (v) => (activeType = v))));
  attrBar.append(chip("", "Tous", (v) => (activeAttr = v)), ...attrs.map((a) => chip(a, a, (v) => (activeAttr = v))));
  srcBar.append(chip("", "Toutes", (v) => (activeSrc = v)), ...srcs.map((s) => chip(s, s, (v) => (activeSrc = v))));
  const resetFilters = () => { activeCat = activeRole = activeType = activeAttr = activeSrc = ""; search.value = ""; drawList(); };
  search.addEventListener("input", drawList);

  // presets de pool (localStorage)
  const presetSel = el("select", {});
  const nameInp = el("input", { placeholder: "Nom du pool (ex : Sans Extra Deck)" });
  const rebuildPresets = () => {
    const ps = loadPoolPresets();
    presetSel.replaceChildren(
      el("option", { value: "" }, ps.length ? "— Charger un pool sauvegardé —" : "— Aucun pool sauvegardé —"),
      ...ps.map((p) => el("option", { value: p.name }, `${p.name} (${p.ids.length})`)));
  };
  rebuildPresets();
  const saveBtn = el("button", { onclick: () => {
    const nm = nameInp.value.trim();
    if (!nm) return showError("Donne un nom au pool");
    savePoolPresets([...loadPoolPresets().filter((p) => p.name !== nm), { name: nm, ids: [...kept] }]);
    rebuildPresets(); showError(`Pool « ${nm} » sauvegardé ✅`);
  } }, "💾 Sauvegarder");
  const loadBtn = el("button", { onclick: () => {
    const p = loadPoolPresets().find((x) => x.name === presetSel.value);
    if (!p) return showError("Choisis un pool à charger");
    kept.clear(); p.ids.forEach((id) => kept.add(id));
    nameInp.value = p.name; // pré-remplit pour ré-enregistrer facilement le pool modifié
    updateCounter(); drawList();
    showError(`Pool « ${p.name} » chargé — modifie puis « Sauvegarder » pour l'écraser`);
  } }, "📥 Charger");
  const delBtn = el("button", { title: "Supprimer", onclick: () => {
    const nm = presetSel.value; if (!nm) return;
    savePoolPresets(loadPoolPresets().filter((p) => p.name !== nm)); rebuildPresets();
  } }, "🗑");

  const validate = () => {
    if (kept.size === 0) return showError("Le pool ne peut pas être vide");
    blindKeptIds = kept.size >= pool.length ? null : [...kept]; // tout inclus = pool complet
    backFn();
  };

  // Boutons d'action sur l'affichage filtré (libellés dynamiques avec le nombre).
  const incBtn = el("button", { onclick: () => { filtered().forEach((c) => kept.add(c.id)); updateCounter(); drawList(); } });
  const excBtn = el("button", { onclick: () => { filtered().forEach((c) => kept.delete(c.id)); updateCounter(); drawList(); } });
  function updateActionLabels() {
    const f = filtered();
    const shownIn = f.filter((c) => kept.has(c.id)).length;
    incBtn.textContent = `➕ Inclure les ${f.length - shownIn} exclues affichées`;
    excBtn.textContent = `➖ Exclure les ${shownIn} incluses affichées`;
    incBtn.disabled = f.length - shownIn === 0;
    excBtn.disabled = shownIn === 0;
  }
  updateCounter(); drawList(); // premier rendu (définit aussi les libellés d'action)

  const filtersBox = el("details", { class: "pool-filters", open: "" },
    el("summary", {}, "🔎 Filtres (catégorie · rôle · type · attribut · source)"),
    el("p", { class: "muted small" }, "Type / Attribut de carte :"),
    el("div", { class: "row" }, el("span", { class: "flt-lbl" }, "Type"), typeBar),
    el("div", { class: "row" }, el("span", { class: "flt-lbl" }, "Attribut"), attrBar),
    el("p", { class: "muted small" }, "Rôle / mécanique (pour retirer floodgates, removal, etc.) :"),
    roleBar,
    el("p", { class: "muted small" }, "Catégorie (nature / sous-type) :"),
    catBar,
    el("p", { class: "muted small" }, "Source (cube d'origine) :"),
    srcBar,
    el("div", { class: "row" }, el("button", { onclick: resetFilters }, "↺ Réinitialiser les filtres")));

  app.replaceChildren(el("div", { class: "panel" },
    el("div", { class: "row spread" },
      el("h2", {}, "🃏 Pool Blind Draft"),
      el("button", { onclick: backFn }, "← Retour (annuler)")),
    el("p", { class: "muted small" },
      "Clique une carte pour l'inclure/l'exclure (les grisées sont retirées du draft). Filtre puis utilise les boutons « Inclure / Exclure l'affichage » pour agir en masse."),
    el("div", { class: "row spread pool-toolbar" },
      el("strong", {}, counter),
      el("div", { class: "row" }, incBtn, excBtn,
        el("button", { onclick: () => { pool.forEach((c) => kept.add(c.id)); updateCounter(); drawList(); }, title: "Tout inclure" }, "Tout ✓"),
        el("button", { onclick: () => { kept.clear(); updateCounter(); drawList(); }, title: "Tout exclure" }, "Tout ✕"))),
    el("fieldset", { class: "presets" },
      el("label", {}, "💾 Pools de cartes sauvegardés"),
      el("div", { class: "row" }, presetSel, loadBtn, delBtn),
      el("div", { class: "row" }, nameInp, saveBtn)),
    search,
    filtersBox,
    el("div", { class: "row" }, el("button", { class: "primary", onclick: validate }, "✅ Valider ce pool")),
    grid));
}

// ============================================================
//  Écran : Blind Draft
// ============================================================
let blindMode = null;          // null | "eye" | "puzzle" | "rod"
let blindSel = new Set();      // slots sélectionnés (Œil)
let blindFocus = null;         // slot en attente de confirmation (draft ou puzzle)

function renderBlindDraft(snap) {
  const b = snap.draft;
  const me = state.playerId;
  const active = !b.waiting;
  const ch = b.charges || { eye: 0, rod: 0, puzzle: 0 };

  if (blindFocus != null && !b.pack.some((s) => s.slot === blindFocus)) blindFocus = null;
  if (!active) { blindFocus = null; blindMode = null; }

  const title = b.name ? `🕶️ ${b.name}` : "🕶️ Blind Draft";
  const banner = active
    ? el("div", { class: "blind-turn you" },
        `Booster ${b.round}/${b.totalRounds} · Pick ${b.pickNumber} — prends 1 carte`)
    : el("div", { class: "blind-turn wait" }, "⏳ En attente du paquet du voisin…");

  // --- boutons de pouvoirs ---
  const setMode = (m) => { blindMode = (blindMode === m ? null : m); blindSel.clear(); blindFocus = null; rerenderBlind(); };
  const powBtn = (m, canUse, label) =>
    el("button", { class: (blindMode === m ? "primary glow" : ""), disabled: !canUse, onclick: () => setMode(m) },
      blindMode === m ? "✖ Annuler" : label);
  const canEye = active && ch.eye > 0 && b.maxReveal > 0;
  const canRod = active && ch.rod > 0 && (b.opponents?.length > 0);
  const canPuz = active && ch.puzzle > 0 && b.pack.length > 2;
  const canNeck = active && ch.neck > 0;
  const eyeBtn = powBtn("eye", canEye, `👁️ Œil (${ch.eye})`);
  const rodBtn = powBtn("rod", canRod, `🪄 Baguette (${ch.rod})`);
  const puzBtn = powBtn("puzzle", canPuz, `🧩 Puzzle (${ch.puzzle})`);
  const neckBtn = powBtn("neck", canNeck, `📿 Collier (${ch.neck})`);
  const confirmEye = blindMode === "eye"
    ? el("button", { class: "primary", disabled: blindSel.size === 0,
        onclick: async () => {
          const slots = [...blindSel]; blindMode = null; blindSel.clear();
          await api.blindMillenium(state.code, me, slots).catch((e) => showError(e.message));
          lastBlindSig = null; tick();
        } }, `Révéler ${blindSel.size}/${b.maxReveal}`)
    : null;
  // Collier : choix du genre à révéler (temporairement)
  const neckChooser = blindMode === "neck"
    ? el("span", { class: "row" },
        ...[["monster", "Monstres"], ["spell", "Magies"], ["trap", "Pièges"]].map(([k, lbl]) =>
          el("button", { class: "primary", onclick: () => doBlindNecklace(k) }, lbl)))
    : null;

  const hud = el("div", { class: "row spread blind-hud" },
    el("div", {}, `Booster : `, el("strong", {}, String(b.pack.length)), " carte(s)"),
    el("div", { class: "row" }, eyeBtn, rodBtn, puzBtn, neckBtn, confirmEye, neckChooser,
      el("button", { onclick: () => { if (confirm("Quitter la partie Blind Draft ?")) goHome(); } }, "✕ Quitter")));

  const hint = blindMode === "eye"
    ? el("p", { class: "ok small" }, `👁️ Sélectionne jusqu'à ${b.maxReveal} carte(s) à révéler, puis « Révéler ».`)
    : blindMode === "puzzle"
    ? el("p", { class: "ok small" }, "🧩 Choisis une carte à bloquer pour le prochain tour du voisin.")
    : blindMode === "rod"
    ? el("p", { class: "ok small" }, "🪄 Choisis une carte à voler parmi les 5 derniers choix d'un adversaire.")
    : blindMode === "neck"
    ? el("p", { class: "ok small" }, "📿 Choisis un genre à révéler dans ce booster (temporaire : caché quand le booster revient).")
    : el("p", { class: "muted small" }, "Cartes face cachée : fie-toi aux étiquettes. Certaines portent un pouvoir Millénium (👁️ 🪄 🧩 📿).");

  // --- barre de confirmation (draft ou blocage puzzle) ---
  const focusBar = (blindFocus != null && active && (blindMode === null || blindMode === "puzzle"))
    ? el("div", { class: "blind-confirm" },
        el("span", {}, blindMode === "puzzle" ? "Bloquer cette carte pour le voisin ?" : "Drafter cette carte ?"),
        el("button", { class: "primary", onclick: async () => {
          const slot = blindFocus; blindFocus = null;
          if (blindMode === "puzzle") { blindMode = null; await api.blindPuzzle(state.code, me, slot).catch((e) => showError(e.message)); }
          else await api.blindPick(state.code, me, slot).catch((e) => showError(e.message));
          lastBlindSig = null; tick();
        } }, blindMode === "puzzle" ? "🧩 Bloquer" : "✅ Drafter"),
        el("button", { onclick: () => { blindFocus = null; rerenderBlind(); } }, "Annuler"))
    : null;

  const blindCard = (s) => {
    const selected = blindSel.has(s.slot);
    const focused = blindFocus === s.slot;
    const cls = "blind-card" + (s.revealed ? " revealed" : "") + (selected ? " sel" : "") +
      (focused ? " focus" : "") + (s.blocked ? " blocked" : "");
    const revImg = s.revealed ? (s.revealed.imgBig || s.revealed.img) : null;
    const img = s.revealed
      ? el("img", { class: "card-img", src: s.revealed.img || s.revealed.imgBig, alt: s.revealed.name, loading: "lazy" })
      : (s.bonus ? el("div", { class: "blind-back mil", title: BONUS_LABEL[s.bonus] }, bonusNode(s.bonus))
                 : el("div", { class: "blind-back" }, el("span", {}, "?")));
    if (revImg) img.dataset && (img.dataset.big = revImg); // aperçu agrandi (survol/zoom)
    return el("div", {
      class: cls,
      onclick: () => {
        if (!active) return;
        if (s.blocked) return showError("Carte bloquée par le Puzzle ce tour-ci");
        if (blindMode === "eye") {
          if (selected) blindSel.delete(s.slot);
          else if (blindSel.size < b.maxReveal) blindSel.add(s.slot);
          rerenderBlind();
        } else if (blindMode === "puzzle") {
          if (b.pack.length <= 2) return showError("Impossible : 2 cartes ou moins dans le booster");
          blindFocus = (blindFocus === s.slot ? null : s.slot); rerenderBlind();
        } else if (s.revealed) {
          // carte révélée → grand aperçu + possibilité de la drafter
          openZoom(revImg, s.revealed.name, () => doBlindPick(s.slot), "✅ Drafter cette carte");
        } else {
          blindFocus = (blindFocus === s.slot ? null : s.slot); rerenderBlind();
        }
      },
    },
      s.bonus && s.revealed ? el("span", { class: "mil-badge", title: BONUS_LABEL[s.bonus] }, BONUS_EMOJI[s.bonus]) : null,
      s.blocked ? el("span", { class: "block-badge", title: "Bloquée par le Puzzle" }, "🔒") : null,
      img,
      ...blindTagGroups(s.tags));
  };

  // --- panneau Baguette : les 5 derniers choix des adversaires ---
  const rodPanel = (blindMode === "rod" && b.opponents?.length)
    ? el("div", { class: "panel rod-panel" },
        el("h3", {}, "🪄 Voler une carte (5 derniers choix adverses)"),
        ...b.opponents.map((op) => {
          const name = snap.lobby.players.find((p) => p.id === op.id)?.name || "Adversaire";
          return el("div", {},
            el("p", { class: "muted small" }, name + (op.picks.length ? "" : " — aucune carte")),
            el("div", { class: "mini-grid" },
              ...op.picks.map((c) => cardEl(
                { id: c.name, name: c.name, img: c.img, imgBig: c.imgBig },
                () => { openZoom(c.imgBig || c.img, c.name, () => doBlindRod(op.id, c.index), "🪄 Voler cette carte"); }))));
        }))
    : null;

  // --- mode Boons : choix d'1 offre parmi 3 (fin de booster) ---
  const boonOfferNode = (boonId, o) => {
    if (!o.param) return el("button", { class: "boon-offer", onclick: () => doBlindBoon(boonId, o.key) }, `${o.emoji} ${o.label}`);
    const sel = el("select", {}, el("option", { value: "" }, "— choisir —"),
      ...(o.params || []).map((p) => el("option", { value: p }, p)));
    return el("div", { class: "boon-offer param" },
      el("span", {}, `${o.emoji} ${o.label} :`), sel,
      el("button", { class: "primary", onclick: () => { if (!sel.value) return showError("Choisis une valeur"); doBlindBoon(boonId, o.key, sel.value); } }, "OK"));
  };
  const boonPanel = (b.boons && b.boonOffers && b.boonOffers.length)
    ? el("div", { class: "panel boon-panel" },
        el("h3", {}, `🎲 Boon de fin de booster (${b.boonOffers.length})`),
        el("p", { class: "muted small" }, "Choisis 1 offre : une carte correspondante (aléatoire) rejoint ta réserve."),
        ...b.boonOffers.map((bo) => el("div", { class: "boon-block" }, ...bo.offers.map((o) => boonOfferNode(bo.id, o)))))
    : null;

  // --- bonus de consistance : choix d'un monstre parmi 3 ---
  const rewardPanel = (b.rewards && b.rewards.length)
    ? el("div", { class: "panel reward-panel" },
        el("h3", {}, `🎁 Bonus de consistance (${b.rewards.length} à réclamer)`),
        ...b.rewards.map((rw) => {
          const kindLabel = rw.kind === "race" ? `Type ${rw.key}` : `Attribut ${rw.key}`;
          const msg = rw.mode === "support"
            ? `Tu as réuni ${b.consThreshold || 3} monstres ${rw.key} — choisis une carte qui les soutient :`
            : `Tu as réuni ${b.consThreshold || 3} monstres — choisis-en 1 de plus (${kindLabel}) :`;
          return el("div", { class: "reward-block" },
            el("p", { class: "ok small" }, msg),
            el("div", { class: "mini-grid" },
              ...rw.options.map((c) => cardEl(
                { id: c.id, name: c.name, img: c.img, imgBig: c.imgBig },
                () => openZoom(c.imgBig || c.img, c.name, () => doBlindReward(rw.id, c.id), "🎁 Choisir cette carte")))));
        }))
    : null;

  // --- progression vers les bonus de consistance ---
  const ATTR_EMOJI = { "LUMIÈRE": "☀️", "TÉNÈBRES": "🌑", "EAU": "💧", "FEU": "🔥", "TERRE": "⛰️", "VENT": "🌪️", "DIVIN": "✨" };
  const T = b.consThreshold || 3;
  const conRow = (obj, label, withEmoji) => {
    const entries = Object.entries(obj || {}).filter(([, n]) => n >= 1).map(([k, n]) => {
      const pos = n % T === 0 ? T : n % T;   // remplissage dans le palier courant
      const ready = n % T === 0;             // palier atteint → bonus (panneau ci-dessus)
      const near = !ready && pos === T - 1;  // à 1 carte du bonus → mis en avant
      return { k, n, pos, ready, near };
    }).sort((a, c) => (c.near - a.near) || (c.n - a.n)); // proches du bonus d'abord
    if (!entries.length) return null;
    return el("div", { class: "con-row" },
      el("span", { class: "con-label" }, label),
      ...entries.map(({ k, n, pos, ready, near }) =>
        el("span", { class: "con-chip" + (ready ? " ready" : "") + (near ? " near" : ""),
            title: near ? "Plus qu'une carte pour le bonus !" : "" },
          near ? el("span", { class: "con-flag" }, "🔥") : null,
          `${withEmoji ? (ATTR_EMOJI[k] || "") : ""}${k} `, el("strong", {}, String(n)),
          el("span", { class: "con-bar" }, el("span", { class: "con-fill", style: `width:${(pos / T) * 100}%` })))));
  };
  const progPanel = (b.consistency && b.progress) ? (() => {
    const r = conRow(b.progress.race, "Types", false);
    const a = conRow(b.progress.attr, "Attributs", true);
    if (!r && !a) return el("div", { class: "panel con-panel" },
      el("h3", {}, "🎁 Consistance"),
      el("p", { class: "muted small" }, `Réunis ${T} monstres d'un même Type ou Attribut pour un choix bonus.`));
    return el("div", { class: "panel con-panel" },
      el("h3", {}, "🎁 Progression consistance"),
      el("p", { class: "muted small" }, `La barre se remplit vers le prochain palier de ${T} (Type ou Attribut). 🔥 = plus qu'une carte !`),
      r, a);
  })() : null;

  const mine = el("div", { class: "panel" },
    el("h3", {}, `Ma réserve (${b.myPool.length})`),
    b.myPool.length
      ? el("div", { class: "mini-grid" }, ...b.myPool.map((c) => cardEl(c)))
      : el("div", { class: "empty" }, "Aucune carte draftée pour l'instant."));

  app.replaceChildren(
    el("div", { class: "panel" },
      el("h2", {}, title),
      banner, hud, hint,
      boonPanel,
      rewardPanel,
      progPanel,
      rodPanel,
      el("div", { class: "blind-grid" }, ...b.pack.map(blindCard))),
    mine);
  if (focusBar) app.appendChild(focusBar);
}
const BONUS_EMOJI = { eye: "👁️", rod: "🪄", puzzle: "🧩", neck: "📿" };
async function doBlindPick(slot) { await api.blindPick(state.code, state.playerId, slot).catch((e) => showError(e.message)); lastBlindSig = null; tick(); }
async function doBlindRod(targetPid, index) { blindMode = null; await api.blindRod(state.code, state.playerId, targetPid, index).catch((e) => showError(e.message)); lastBlindSig = null; tick(); }
async function doBlindNecklace(kind) { blindMode = null; await api.blindNecklace(state.code, state.playerId, kind).catch((e) => showError(e.message)); lastBlindSig = null; tick(); }
async function doBlindReward(rewardId, cardId) { await api.blindReward(state.code, state.playerId, rewardId, cardId).catch((e) => showError(e.message)); lastBlindSig = null; tick(); }
async function doBlindBoon(boonId, key, param) { await api.blindBoon(state.code, state.playerId, boonId, key, param).catch((e) => showError(e.message)); lastBlindSig = null; tick(); }
// re-render local sans attendre le prochain tick
function rerenderBlind() { lastBlindSig = null; if (snapshot) renderBlindDraft(snapshot); }

// libellés de catégories de tags (pour l'infobulle)
const TAG_CAT = { A: "Nature", B: "Sous-type", C: "Attribut", D: "Type/Race",
  E: "Stats", F: "Emplacement d'effet", G: "Mécanique", H: "Rôle", I: "Coût/Contrainte" };
const tagSpan = (t) => el("span", { class: "tag tag-" + t.cat, title: TAG_CAT[t.cat] || "" }, t.tag);
// Un tag est « dans l'effet » s'il est un type/attribut MENTIONNÉ dans le texte
// (force + C/D) ou une contrainte (I) → affiché dans un encart distinct.
const isEffectTag = (t) => (t.force && (t.cat === "C" || t.cat === "D")) || t.cat === "I";
function blindTagGroups(tags) {
  const eff = tags.filter(isEffectTag);
  const main = tags.filter((t) => !isEffectTag(t));
  const out = [el("div", { class: "blind-tags" }, ...main.map(tagSpan))];
  if (eff.length) {
    out.push(el("div", { class: "blind-eff", title: "Mentionné dans l'effet de la carte (pas forcément son type/attribut)" },
      el("span", { class: "blind-eff-lbl" }, "📜 effet :"), ...eff.map(tagSpan)));
  }
  return out;
}

// Œil du Millénium (SVG doré) — grand, centré sur les cartes Millénium face cachée.
const MIL_EYE_SVG = `<svg viewBox="0 0 120 112" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g fill="#eab308" stroke="#6b4e00" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M6 30 C40 6 84 10 112 24 C86 20 44 20 12 40 C8 37 6 34 6 30 Z"/>
    <path d="M10 52 C40 24 88 30 110 46 C86 62 44 66 20 60 C13 58 10 55 10 52 Z"/>
    <circle cx="58" cy="46" r="15" fill="#2a1e00" stroke="#6b4e00" stroke-width="2"/>
    <circle cx="58" cy="46" r="6.5" fill="#000" stroke="none"/>
    <path d="M40 62 C36 78 34 92 40 100 C44 104 50 102 50 96 C48 86 48 74 48 64 Z"/>
    <path d="M74 60 C96 66 104 84 96 98 C90 108 74 106 72 94 C71 86 80 82 86 88 C89 91 87 96 83 95" fill="none"/>
  </g>
</svg>`;
// Baguette du Millénium (sceptre doré à œil).
const MIL_ROD_SVG = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g fill="#eab308" stroke="#6b4e00" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <rect x="54" y="52" width="10" height="60" rx="5" transform="rotate(-32 59 82)"/>
    <path d="M40 30 C58 18 70 22 74 34 C64 30 52 32 44 42 Z"/>
    <path d="M36 58 C54 66 66 62 70 50 C60 54 48 52 40 44 Z"/>
    <circle cx="55" cy="40" r="16" fill="#f5d020" stroke="#6b4e00" stroke-width="3"/>
    <circle cx="55" cy="40" r="6" fill="#2a1e00" stroke="none"/>
  </g>
</svg>`;
// Puzzle du Millénium (pendentif triangle inversé à œil).
const MIL_PUZZLE_SVG = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g fill="#eab308" stroke="#6b4e00" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M50 6 a10 10 0 1 1 12 0" fill="none" stroke-width="6"/>
    <path d="M16 22 L104 22 L60 108 Z"/>
    <circle cx="60" cy="52" r="14" fill="#2a1e00" stroke="#6b4e00" stroke-width="2"/>
    <circle cx="60" cy="52" r="5.5" fill="#000" stroke="none"/>
  </g>
</svg>`;
// Collier du Millénium (torque doré à œil central).
const MIL_NECK_SVG = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g fill="none" stroke="#eab308" stroke-width="8" stroke-linecap="round">
    <path d="M20 40 C20 92 100 92 100 40"/>
  </g>
  <g fill="#eab308" stroke="#6b4e00" stroke-width="2.5" stroke-linejoin="round">
    <path d="M42 74 h36 l-10 14 h-16 Z"/>
    <circle cx="60" cy="74" r="12" fill="#f5d020"/>
    <circle cx="60" cy="74" r="10" fill="#2a1e00" stroke="none"/>
    <circle cx="60" cy="74" r="3.6" fill="#000" stroke="none"/>
    <path d="M40 86 c-3 8 -3 14 1 18" fill="none" stroke-width="4" stroke-linecap="round"/>
    <path d="M80 86 c3 8 3 14 -1 18" fill="none" stroke-width="4" stroke-linecap="round"/>
  </g>
</svg>`;
const BONUS_SVG = { eye: MIL_EYE_SVG, rod: MIL_ROD_SVG, puzzle: MIL_PUZZLE_SVG, neck: MIL_NECK_SVG };
const BONUS_FILE = { eye: "millenium", rod: "rod", puzzle: "puzzle", neck: "collier" };
const BONUS_LABEL = { eye: "👁️ Œil du Millénium", rod: "🪄 Baguette du Millénium", puzzle: "🧩 Puzzle du Millénium", neck: "📿 Collier du Millénium" };
// Cherche public/img/<nom>.{png,jpg,jpeg,webp} ; utilise la 1re image trouvée,
// sinon repli sur le SVG doré. Test en cascade → 404 minimaux.
const bonusImgSrc = { eye: null, rod: null, puzzle: null, neck: null };
function probeBonus(k, exts) {
  if (!exts.length) return;
  const url = `/img/${BONUS_FILE[k]}.${exts[0]}`;
  const t = new Image();
  t.onload = () => {
    bonusImgSrc[k] = url;
    // l'image est prête après le premier rendu → on redessine pour l'afficher
    if (snapshot?.draft?.mode === "blind") rerenderBlind();
  };
  t.onerror = () => probeBonus(k, exts.slice(1));
  t.src = url;
}
for (const k of Object.keys(BONUS_FILE)) probeBonus(k, ["png", "jpg", "jpeg", "webp"]);
function bonusNode(bonus) {
  const wrap = el("div", { class: "mil-eye", title: BONUS_LABEL[bonus] || "" });
  if (bonusImgSrc[bonus]) {
    const img = el("img", { class: "mil-eye-img", src: bonusImgSrc[bonus], alt: "" });
    img.onerror = () => { wrap.innerHTML = BONUS_SVG[bonus] || MIL_EYE_SVG; }; // jamais de texte alt
    wrap.appendChild(img);
  } else wrap.innerHTML = BONUS_SVG[bonus] || MIL_EYE_SVG;
  return wrap;
}

// ============================================================
//  Écran : Deckbuilder (local)
// ============================================================
// ============================================================
//  Pioche à l'aveugle — plateau physique de cartes solides (solo OU en ligne)
//  Plateau partagé côté serveur (tour par tour) ; identités cachées jusqu'à la
//  pioche. Pouvoirs soumis à CONDITIONS (coûtent de l'énergie, gagnée en piochant,
//  utilisables seulement à son tour) :
//   🔦 Scan focalisé : révèle les tags d'une petite zone — ils RESTENT.
//   💨 Coup de vent   : RETOURNE les cartes (flip) et les éparpille.
//   👁️ Vision         : voit à travers les cartes (identité), spot mobile suivant la souris.
// ============================================================
let grab = null; // monde physique persistant entre les polls
function stopGrab() {
  if (grab?.raf) cancelAnimationFrame(grab.raf);
  if (grab?.onResize) window.removeEventListener("resize", grab.onResize);
  if (grab?.onMove) window.removeEventListener("mousemove", grab.onMove);
  grab = null;
}

function renderGrabSetup(prefillName = "") {
  state.phase = "grab-setup";
  const pseudo = el("input", { value: prefillName || localStorage.getItem("name") || "", placeholder: "Pseudo" });
  const nameI = el("input", { value: "", placeholder: "Nom du draft (optionnel)" });
  const numF = (label, def, min, max) => {
    const i = el("input", { type: "number", value: def, min, max });
    return { label: el("label", {}, label, i), get: () => Math.max(min, Math.min(max, +i.value || 0)) };
  };
  const size = numF("Cartes sur le plateau", 48, 12, 90);
  const target = numF("Cartes à piocher (objectif)", 15, 1, 40);
  const maxP = numF("Joueurs max (en ligne)", 2, 1, 4);
  const diff = el("select", {},
    el("option", { value: "facile" }, "Facile (plus de tags révélés)"),
    el("option", { value: "normal", selected: "selected" }, "Normal"),
    el("option", { value: "extreme" }, "Extrême (tags rares)"));
  const cubeSel = el("select", {}, el("option", { value: "" }, "Pool générique (staples & cartes liées)"));
  api.blindCubes().then((cubes) => { for (const c of cubes) cubeSel.appendChild(el("option", { value: c.id }, `${c.name} (${c.count})`)); }).catch(() => {});
  const build = () => ({
    mode: "grab", maxPlayers: maxP.get(), timePerPick: 0, name: nameI.value.trim(),
    boardSize: size.get(), target: target.get(), difficulty: diff.value,
    ...(cubeSel.value ? { cube: cubeSel.value } : {}),
  });
  const savePseudo = () => { const n = pseudo.value.trim(); if (n) localStorage.setItem("name", n); return n; };
  let launching = false;
  const solo = async (e) => {
    if (launching) return; launching = true;
    const btn = e?.currentTarget; if (btn) { btn.disabled = true; btn.textContent = "Lancement…"; }
    const n = savePseudo() || "Solo";
    try {
      const { code, playerId } = await api.createLobby(n, { ...build(), maxPlayers: 1 });
      setSession(code, playerId); await api.start(code, playerId); startPolling();
    } catch (err) { launching = false; if (btn) { btn.disabled = false; btn.textContent = "🎯 Jouer en solo"; } showError(err.message); }
  };
  const lobby = async (e) => {
    const n = savePseudo(); if (!n) return showError("Entre un pseudo");
    if (launching) return; launching = true;
    const btn = e?.currentTarget; if (btn) btn.disabled = true;
    try {
      const { code, playerId } = await api.createLobby(n, build());
      setSession(code, playerId); startPolling();
    } catch (err) { launching = false; if (btn) btn.disabled = false; showError(err.message); }
  };
  app.replaceChildren(el("div", { class: "panel" },
    el("div", { class: "row spread" }, el("h2", {}, "🌀 Pioche à l'aveugle — réglages"), el("button", { onclick: goHome }, "← Retour")),
    el("label", {}, "Pseudo", pseudo),
    el("label", {}, "Nom du draft", nameI),
    size.label, target.label,
    el("label", {}, "Difficulté des indices", diff),
    el("label", {}, "Cube de base", cubeSel),
    maxP.label,
    el("p", { class: "muted small" }, "Les cartes sont face cachée. Au tour par tour, révèle des indices avec tes pouvoirs (coûtent de l'énergie, gagnée en piochant) : 🔦 Scan focalisé, 💨 Coup de vent, 👁️ Vision. Puis pioche !"),
    el("div", { class: "row" },
      el("button", { class: "primary", onclick: solo }, "🎯 Jouer en solo"),
      el("button", { onclick: lobby }, "👥 Créer un lobby (multi)"))));
}

// Appelé à chaque poll : construit l'UI une fois, puis réconcilie (cartes prises
// par l'adversaire, énergie, tour, historique).
function grabSync(snap) {
  const d = snap.draft;
  if (!grab || grab.code !== state.code) { buildGrabUI(snap); return; }
  const liveSlots = new Set(d.board.map((c) => c.slot));
  for (const b of grab.bodies) {
    if (!b.taken && !liveSlots.has(b.slot)) { // prise par l'adversaire
      b.taken = true; b.node.classList.add("gone");
      const n = b.node; setTimeout(() => n.remove(), 400);
      if (b.hintNode) { b.hintNode.remove(); b.hintNode = null; }
    }
  }
  grab.applyBoardState(d.board); // cartes retournées (recto pour moi / noircies pour l'adversaire)
  grab.updateHud(d);
}

function buildGrabUI(snap) {
  stopGrab();
  state.phase = "grab";
  const d = snap.draft;
  const multi = (d.players?.length || 1) > 1;
  const POW = { scanFocus: { emoji: "🔦", label: "Scan focalisé" }, probe: { emoji: "🎲", label: "Sonde (5 au hasard)" }, wind: { emoji: "💨", label: "Coup de vent" }, xray: { emoji: "👁️", label: "Vision" } };

  // --- HUD ---
  const energyFill = el("div", { class: "grab-energy-fill" });
  const energyTxt = el("span", { class: "grab-energy-txt" }, "⚡ 0");
  const energyBar = el("div", { class: "grab-energy", title: "Énergie — gagnée en piochant" }, energyFill, energyTxt);
  const turnBadge = el("span", { class: "grab-turn" }, "");
  const counter = el("strong", {}, `0 / ${d.target}`);
  const powBtns = {};
  for (const k of Object.keys(POW)) powBtns[k] = el("button", { class: "grab-pow", onclick: () => usePower(k) }, `${POW[k].emoji} ${POW[k].label}`);
  const finishBtn = el("button", { class: "primary", style: multi ? "display:none" : "",
    onclick: () => { const pool = grab.myPool.slice(); stopGrab(); renderDeckbuilder(pool, d.name || ""); } }, "🏗️ Terminer");
  const quitBtn = el("button", { onclick: () => { if (confirm("Quitter la pioche ?")) goHome(); } }, "✕ Quitter");
  const hud = el("div", { class: "panel grab-hud" },
    el("div", { class: "row", style: "gap:12px;margin:0;align-items:center;flex-wrap:wrap" },
      turnBadge, el("span", {}, "🌀 ", counter), energyBar),
    el("div", { class: "row", style: "margin:0;gap:8px;flex-wrap:wrap" }, ...Object.values(powBtns)),
    el("div", { class: "row", style: "margin:0;gap:8px" }, finishBtn, quitBtn));
  const hint = el("p", { class: "muted small", style: "margin:4px 2px" },
    "Pioche une carte d'un clic (à ton tour). 🔦 révèle une petite zone (tags qui restent) · 🎲 révèle les tags de 5 cartes au hasard · 💨 retourne les cartes (recto pour toi, noirci pour l'adversaire) · 👁️ vision courte : suis la souris pour voir l'identité à travers les dos.");

  const table = el("div", { class: "grab-table" });
  const hintLayer = el("div", { class: "grab-hints" });
  const xrayEl = el("div", { class: "grab-xray", hidden: "hidden" });
  const history = el("div", { class: "grab-history" });
  table.append(hintLayer, xrayEl);
  app.replaceChildren(el("div", { class: "panel", style: "position:relative" },
    el("div", { class: "row spread" }, el("h2", {}, d.name ? `🌀 ${d.name}` : "🌀 Pioche à l'aveugle"), el("div", {})),
    hud, hint, table,
    el("h3", { style: "margin:12px 0 4px" }, "Mes cartes piochées"), history));

  // --- init bodies depuis le plateau (slots + tags, identité cachée) ---
  const mobile = innerWidth < 600;
  const cw = mobile ? 54 : 70, chh = Math.round(cw * 86 / 59);
  let W = table.clientWidth || 800, H = table.clientHeight || 460;
  const bySlot = new Map();
  const bodies = d.board.map((card, i) => {
    const node = el("div", { class: "grab-card" },
      el("div", { class: "grab-flip" },
        el("div", { class: "grab-face grab-back" }, el("span", {}, "?")),
        el("div", { class: "grab-face grab-front" }, el("img", { class: "card-img", alt: "", loading: "lazy" }))));
    node.style.width = cw + "px"; node.style.height = chh + "px";
    const b = {
      card, slot: card.slot, node, i, w: cw, h: chh, r: cw * 0.5,
      x: W / 2, y: H / 2, vx: 0, vy: 0, a: (Math.random() - 0.5) * 0.6, va: 0,
      revealUntil: 0, taken: false, hover: false, hintNode: null, frontSet: false,
    };
    node.addEventListener("click", (e) => { e.stopPropagation(); onCardClick(b); });
    node.addEventListener("mouseenter", () => { if (!b.taken) b.hover = true; });
    node.addEventListener("mouseleave", () => { b.hover = false; });
    table.appendChild(node);
    bySlot.set(card.slot, b);
    return b;
  });

  grab = {
    code: state.code, raf: 0, bodies, bySlot, table, hintLayer, xrayEl, history,
    armed: null, energy: d.energy, cost: d.cost, yourTurn: d.yourTurn, maxEnergy: d.maxEnergy,
    revealMap: new Map(), xray: null, myPool: [], lastPoolLen: -1, powBtns, turnBadge, counter, energyFill, energyTxt, finishBtn, preview: null,
  };

  const measure = () => { W = table.clientWidth || W; H = table.clientHeight || H; };
  grab.onResize = measure; window.addEventListener("resize", measure);
  grab.onMove = (e) => { if (!grab?.xray) return; const rc = table.getBoundingClientRect(); grab.xray.x = e.clientX - rc.left; grab.xray.y = e.clientY - rc.top; };
  window.addEventListener("mousemove", grab.onMove);
  table.addEventListener("click", (e) => { if (!grab.armed) return; const rc = table.getBoundingClientRect(); aimPower(e.clientX - rc.left, e.clientY - rc.top); });

  function setArmed(k) { grab.armed = (grab.armed === k ? null : k); for (const p in powBtns) powBtns[p].classList.toggle("armed", grab.armed === p); table.classList.toggle("aiming", !!grab.armed); }

  async function usePower(k) {
    if (!grab.yourTurn) return showError("Attends ton tour");
    if (grab.energy < grab.cost[k]) return showError("Pas assez d'énergie");
    if (k === "xray") {
      const r = await api.grabPower(state.code, state.playerId, "xray").catch(() => null);
      if (!r?.ok) return showError("Vision indisponible");
      grab.revealMap = new Map((r.reveal || []).map((c) => [c.slot, c]));
      grab.xray = { until: performance.now() + 2200, x: W / 2, y: H / 2 }; // court : on ne peut pas tout scanner
      xrayEl.hidden = false;
      tick();
      return;
    }
    if (k === "probe") { // révèle les tags de 5 cartes au hasard (tirage serveur)
      const r = await api.grabPower(state.code, state.playerId, "probe").catch(() => null);
      if (!r?.ok) return showError("Sonde indisponible");
      for (const slot of (r.slots || [])) { const b = grab.bySlot.get(slot); if (b && !b.taken) b.revealUntil = Infinity; }
      tick();
      return;
    }
    setArmed(k); // 🔦 / 💨 : armer puis cliquer pour viser
  }
  async function aimPower(px, py) {
    const k = grab.armed; setArmed(null);
    if (grab.energy < grab.cost[k]) return showError("Pas assez d'énergie");
    if (k === "wind") {
      // cartes soufflées = celles dans le rayon (positions locales) → on les envoie au serveur
      const slots = bodies.filter((b) => !b.taken && Math.hypot(b.x - px, b.y - py) <= 230).map((b) => b.slot);
      const r = await api.grabPower(state.code, state.playerId, "wind", slots).catch(() => null);
      if (!r?.ok) return showError("Coup de vent indisponible (pas ton tour ?)");
      windAt(px, py); // éparpille + flip (local)
      for (const f of (r.reveal || [])) revealMyFace(f); // recto révélé pour MOI
      tick();
      return;
    }
    const r = await api.grabPower(state.code, state.playerId, k).catch(() => null);
    if (!r?.ok) return showError("Pouvoir indisponible (pas ton tour ?)");
    if (k === "scanFocus") scanAt(px, py);
    tick();
  }
  function windAt(px, py) {
    for (const b of bodies) {
      if (b.taken) continue;
      const dx = b.x - px, dy = b.y - py, dist = Math.hypot(dx, dy) || 1;
      if (dist > 230) continue;
      const f = 560 / (dist + 60);
      b.vx += (dx / dist) * f; b.vy += (dy / dist) * f - 2; b.va += (Math.random() - 0.5) * 1.1;
      b.node.classList.remove("flipping"); void b.node.offsetWidth; b.node.classList.add("flipping");
      setTimeout(() => b.node.classList.remove("flipping"), 820);
    }
    const puff = el("div", { class: "grab-puff" }); puff.style.left = px + "px"; puff.style.top = py + "px";
    table.appendChild(puff); setTimeout(() => puff.remove(), 650);
  }
  function revealMyFace(f) { // carte retournée par MOI : recto affiché en permanence
    const b = grab.bySlot.get(f.slot); if (!b || b.taken || b.myFlipped) return;
    b.myFlipped = true;
    const img = b.node.querySelector(".grab-front img"); if (img && !b.frontSet) { img.src = f.img || f.imgBig; b.frontSet = true; }
    b.node.classList.add("myflip");
    if (b.hintNode) { b.hintNode.remove(); b.hintNode = null; } // plus besoin des tags, on voit la carte
  }
  // Applique l'état de retournement du plateau (reçu à chaque poll) :
  //   face  → carte que J'AI retournée (recto visible) ; flipped → retournée par
  //   l'adversaire (noircie, identité cachée).
  function applyBoardState(board) {
    for (const e of board) {
      const b = grab.bySlot.get(e.slot); if (!b || b.taken) continue;
      if (e.face) revealMyFace({ slot: e.slot, img: e.face.img, imgBig: e.face.imgBig });
      else if (e.flipped && !b.oppFlipped) { b.oppFlipped = true; b.node.classList.add("darkened"); }
    }
  }
  function scanAt(px, py) {
    for (const b of bodies) { if (b.taken) continue; if (Math.hypot(b.x - px, b.y - py) < 82) b.revealUntil = Infinity; } // tags qui restent
    const pulse = el("div", { class: "grab-scan-pulse" }); pulse.style.left = px + "px"; pulse.style.top = py + "px";
    table.appendChild(pulse); setTimeout(() => pulse.remove(), 700);
  }
  async function onCardClick(b) {
    if (grab.armed) { aimPower(b.x, b.y); return; }
    if (b.taken) return;
    if (!grab.yourTurn) return showError(multi ? "Attends ton tour" : "");
    b.taken = true;
    const r = await api.grabPick(state.code, state.playerId, b.slot).catch(() => null);
    if (!r?.ok || !r.card) { b.taken = false; return; }
    const img = b.node.querySelector(".grab-front img"); img.src = r.card.img || r.card.imgBig || "";
    b.node.classList.add("grabbed");
    if (b.hintNode) { b.hintNode.remove(); b.hintNode = null; }
    setTimeout(() => b.node.remove(), 620);
    showTakenPreview(r.card);
    tick();
  }
  function showTakenPreview(card) {
    if (grab.preview) grab.preview.remove();
    const node = el("div", { class: "grab-preview" },
      el("button", { class: "grab-preview-x", title: "Fermer l'aperçu", onclick: () => { node.remove(); grab.preview = null; } }, "✕"),
      el("img", { src: card.imgBig || card.img, alt: card.name }),
      el("div", { class: "grab-preview-name" }, card.name));
    document.body.appendChild(node); grab.preview = node;
    clearTimeout(grab.previewTO); grab.previewTO = setTimeout(() => { if (grab?.preview === node) { node.remove(); grab.preview = null; } }, 7000);
  }

  grab.updateHud = (dd) => {
    grab.energy = dd.energy; grab.cost = dd.cost; grab.yourTurn = dd.yourTurn; grab.myPool = dd.myPool || [];
    energyFill.style.width = Math.round((dd.energy / (dd.maxEnergy || 10)) * 100) + "%";
    energyTxt.textContent = `⚡ ${dd.energy}/${dd.maxEnergy}`;
    counter.textContent = `${grab.myPool.length} / ${dd.target}`;
    if ((dd.players?.length || 1) > 1) {
      turnBadge.textContent = dd.yourTurn ? "🟢 À toi de jouer" : "⏳ Tour de l'adversaire";
      turnBadge.className = "grab-turn " + (dd.yourTurn ? "you" : "wait");
    } else { turnBadge.textContent = "🟢 Pioche !"; turnBadge.className = "grab-turn you"; }
    for (const k in powBtns) { powBtns[k].disabled = !dd.yourTurn || dd.energy < dd.cost[k]; powBtns[k].dataset.cost = (POW[k].emoji + " " + POW[k].label) ? dd.cost[k] + "⚡" : ""; }
    if (grab.myPool.length !== grab.lastPoolLen) {
      grab.lastPoolLen = grab.myPool.length;
      history.replaceChildren(...grab.myPool.map((c) => {
        const im = el("img", { src: c.img || c.imgBig, alt: c.name, title: c.name, loading: "lazy" });
        const w = el("div", { class: "grab-hist-card", onclick: () => openZoom(c.imgBig || c.img, c.name) }, im); return w;
      }));
      finishBtn.classList.toggle("glow", grab.myPool.length >= dd.target);
    }
  };
  grab.applyBoardState = applyBoardState;
  grab.updateHud(d);
  applyBoardState(d.board); // état de retournement initial (reconnexion en cours de partie)

  // --- boucle physique ---
  let last = performance.now();
  function frame(t) {
    const now = t; let dt = (now - last) / 16.67; last = now; if (dt > 2.2) dt = 2.2;
    const live = bodies.filter((b) => !b.taken);
    for (const b of live) {
      b.vx *= 0.93; b.vy *= 0.93; b.va *= 0.90;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.5; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.5; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.5; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.5; }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], c = live[j];
      const dx = c.x - a.x, dy = c.y - a.y; const min = (a.r + c.r) * 0.82; const d2 = dx * dx + dy * dy;
      if (d2 < min * min && d2 > 0.01) {
        const dd2 = Math.sqrt(d2), nx = dx / dd2, ny = dy / dd2, push = (min - dd2) * 0.22;
        a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
        const p = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (p > 0) { a.vx -= p * nx * 0.18; a.vy -= p * ny * 0.18; c.vx += p * nx * 0.18; c.vy += p * ny * 0.18; }
      }
    }
    // Vision (xray) : spot mobile qui dévoile l'identité à travers les dos
    if (grab.xray) {
      if (now > grab.xray.until) { grab.xray = null; xrayEl.hidden = true; for (const b of live) { b.node.classList.remove("xrayed"); } }
      else {
        xrayEl.style.transform = `translate(${grab.xray.x - 90}px, ${grab.xray.y - 90}px)`;
        for (const b of live) {
          const near = Math.hypot(b.x - grab.xray.x, b.y - grab.xray.y) < 95;
          if (near) {
            if (!b.frontSet) { const rv = grab.revealMap.get(b.slot); if (rv) { b.node.querySelector(".grab-front img").src = rv.img || rv.imgBig; b.frontSet = true; } }
            b.node.classList.add("xrayed");
          } else b.node.classList.remove("xrayed");
        }
      }
    }
    for (const b of live) {
      b.node.style.zIndex = 10 + b.i + (b.hover ? 500 : 0);
      b.node.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px) rotate(${b.a.toFixed(3)}rad)`;
      b.node.classList.toggle("lit", now < b.revealUntil);
    }
    for (const b of bodies) {
      if (b.taken) continue;
      if (now < b.revealUntil) {
        if (!b.hintNode) { b.hintNode = el("div", { class: "grab-hint" }, ...blindTagGroups(b.card.tags)); hintLayer.appendChild(b.hintNode); }
        const left = Math.max(4, Math.min(W - 150, b.x - 74));
        b.hintNode.style.transform = `translate(${left.toFixed(0)}px, ${(b.y - b.h / 2 - 8).toFixed(0)}px)`;
        b.hintNode.style.opacity = (b.revealUntil !== Infinity && b.revealUntil - now < 700) ? ((b.revealUntil - now) / 700).toFixed(2) : "1";
      } else if (b.hintNode) { b.hintNode.remove(); b.hintNode = null; }
    }
    grab.raf = requestAnimationFrame(frame);
  }
  requestAnimationFrame(() => {
    measure();
    for (const b of bodies) {
      b.x = b.r + 4 + Math.random() * Math.max(1, W - 2 * b.r - 8);
      b.y = b.r + 4 + Math.random() * Math.max(1, H - 2 * b.r - 8);
      b.vx = (Math.random() - 0.5) * 10; b.vy = (Math.random() - 0.5) * 10;
    }
    grab.raf = requestAnimationFrame(frame);
  });
}

function renderDeckbuilder(pool, deckName = "") {
  state.phase = "deckbuilding";
  const ydkFile = (deckName.trim().replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "") || "deck") + ".ydk";
  // instances stables : une entrée par carte obtenue
  const items = pool.map((card, i) => ({ key: card.id + "-" + i, card, zone: "pool" }));
  const move = (key, zone) => { const it = items.find((x) => x.key === key); if (it) { it.zone = zone; draw(); } };
  const add = (it) => move(it.key, isExtraDeckCard(it.card) ? "extra" : "main");

  function draw() {
    const z = { pool: [], main: [], extra: [], side: [] };
    for (const it of items) z[it.zone].push(it);

    const mainOk = z.main.length >= 40 && z.main.length <= 60;
    const extraOk = z.extra.length <= 15;
    const sideOk = z.side.length <= 15;

    // carte avec mini-boutons d'action (dont Side)
    const deckCard = (it, actions) => {
      const img = el("img", { class: "card-img small", src: it.card.img,
        alt: it.card.name, loading: "lazy", draggable: "false" });
      img.dataset.big = it.card.imgBig || it.card.img;
      return el("div", { class: "deck-card", title: it.card.name }, img,
        el("div", { class: "deck-card-actions" },
          ...actions.map((a) => el("button", { title: a.title, onclick: a.fn }, a.label))));
    };

    const actionsFor = (it, zoneName) => {
      const add2deck = { label: "➕", title: "Ajouter au Main/Extra", fn: () => add(it) };
      const toSide = { label: "S", title: "Envoyer au Side Deck", fn: () => move(it.key, "side") };
      const toPool = { label: "↩", title: "Renvoyer à la réserve", fn: () => move(it.key, "pool") };
      if (zoneName === "pool") return [add2deck, toSide];
      if (zoneName === "side") return [add2deck, toPool];
      return [toSide, toPool]; // main / extra
    };

    const zoneBox = (title, list, valid, zoneName, note) =>
      el("div", { class: "panel zone " + (valid ? "" : "invalid") },
        el("h4", { html: `${title} <span class="count">(${list.length})</span> ${note}` }),
        list.length
          ? el("div", { class: "mini-grid" }, ...list.map((it) => deckCard(it, actionsFor(it, zoneName))))
          : el("div", { class: "empty" }, "Vide."));

    app.replaceChildren(
      el("div", { class: "deck-layout" },
        el("div", { class: "panel" },
          el("h3", {}, `Réserve (${z.pool.length})`),
          el("p", { class: "muted small" }, "➕ = vers Main/Extra · S = vers Side · ↩ = renvoyer à la réserve"),
          el("div", { class: "mini-grid" },
            ...z.pool.map((it) => deckCard(it, actionsFor(it, "pool"))))),
        el("div", {},
          zoneBox("Main Deck", z.main, mainOk, "main", mainOk ? "✅" : "⚠️ 40–60"),
          zoneBox("Extra Deck", z.extra, extraOk, "extra", extraOk ? "" : "⚠️ ≤15"),
          zoneBox("Side Deck", z.side, sideOk, "side", sideOk ? "" : "⚠️ ≤15"),
          el("div", { class: "row" },
            el("button", { class: "primary", disabled: !(mainOk && extraOk && sideOk),
              onclick: () => downloadYdk({
                main: z.main.map((i) => i.card.id),
                extra: z.extra.map((i) => i.card.id),
                side: z.side.map((i) => i.card.id),
              }, ydkFile) }, "⬇️ Télécharger .ydk"),
            el("span", { class: "muted" }, "Astuce : maintiens le curseur sur une carte pour l'agrandir."))))
    );
  }
  draw();
}

// ============================================================
//  Retour à l'accueil (disponible à tout moment)
// ============================================================
function goHome() {
  stopNoah();
  stopGrab();
  stopPolling();
  lastLobbySig = null;
  lastBlindSig = null;
  blindMode = null; blindSel.clear(); blindFocus = null;
  history.replaceState(null, "", location.pathname);
  renderHome();
}
document.getElementById("home-btn")?.addEventListener("click", goHome);

// ============================================================
//  Démarrage
// ============================================================
if (state.code && state.playerId) startPolling();
else renderHome();
