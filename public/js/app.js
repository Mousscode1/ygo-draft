import { api } from "./api.js";
import { isExtraDeckCard, downloadYdk } from "./ydk.js";

// ============================================================
//  Helpers DOM
// ============================================================
const $ = (sel) => document.querySelector(sel);
const app = $("#app");
const banner = $("#banner");
const preview = $("#preview");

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

// Vignette de carte (clic optionnel + aperçu agrandi au survol)
function cardEl(card, onClick) {
  const img = el("img", {
    class: "card-img", src: card.img, alt: card.name,
    loading: "lazy", draggable: "false",
  });
  img.dataset.big = card.imgBig || card.img;
  const node = onClick
    ? el("button", { class: "card-btn", title: card.name, onclick: () => onClick(card) }, img)
    : el("span", { class: "card-btn", title: card.name }, img);
  return node;
}

// aperçu agrandi global (délégation)
document.addEventListener("mouseover", (e) => {
  const img = e.target.closest(".card-img");
  if (!img) return;
  preview.src = img.dataset.big;
  preview.hidden = false;
});
document.addEventListener("mousemove", (e) => {
  if (preview.hidden) return;
  const x = Math.min(e.clientX + 18, innerWidth - 250);
  const y = Math.min(e.clientY + 18, innerHeight - 360);
  preview.style.left = x + "px";
  preview.style.top = y + "px";
});
document.addEventListener("mouseout", (e) => {
  if (e.target.closest(".card-img")) preview.hidden = true;
});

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
  } else if (phase === "drafting") renderDraft(snapshot);
  else if (phase === "deckbuilding") {
    if (state.phase !== "deckbuilding") renderDeckbuilder(snapshot.pool || []);
    stopPolling(); // le deckbuilder est local à partir d'ici
  }
  state.phase = phase;
}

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

  app.replaceChildren(
    el("div", { class: "panel" },
      el("h2", {}, "Rejoindre une partie"),
      el("label", {}, "Pseudo", nameInput),
      el("div", { class: "row" }, el("button", { class: "primary", onclick: create }, "Créer un lobby")),
      el("hr"),
      el("label", {}, "Code du lobby", codeInput),
      el("button", { onclick: join }, "Rejoindre")
    ),
    el("div", { class: "panel" },
      el("h2", {}, "⚡ Mode Matrix (mur de cartes défilant)"),
      el("p", { class: "muted" }, "Solo : une grille de cartes défile, extrais-les au clic pour bâtir ton deck."),
      el("button", { class: "primary", onclick: renderNoahSetup }, "Entrer dans la matrice →")),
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

  const presetSelect = el("select", {
    onchange: async (e) => {
      if (!e.target.value) return;
      try { const c = await api.cube(e.target.value); cubeIds = c.ids || []; refresh(cubeIds.length, c.name); }
      catch { showError("Impossible de charger ce cube"); }
    } },
    el("option", { value: "" }, "— Choisir un cube préfait —"),
    ...presetCubes.map((c) => el("option", { value: c.id }, `${c.name} (${c.count})`)));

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

  const startBtn = el("button", { class: "primary", disabled: "",
    onclick: async () => {
      startBtn.disabled = true;
      startBtn.textContent = "Chargement des cartes…";
      beep(440, 0.05); // débloque l'audio (geste utilisateur)
      try {
        const cards = await api.cards(cubeIds);
        if (!cards.length) throw new Error("vide");
        renderNoah(cards, +speed.value, +target.value, +cols.value);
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
      el("label", {}, "Cube préfait", presetSelect),
      el("div", { class: "row" },
        el("button", { onclick: () => fileInput.click() }, "📂 Importer un cube"), fileInput),
      el("label", {}, "Vitesse de défilement", speed),
      el("label", {}, "Cartes par ligne", cols),
      el("label", {}, "Objectif de cartes", target),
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

function renderNoah(pool, stepMs, targetN, colsPref) {
  state.phase = "noah";
  // stepMs et colsPref sont modifiables en direct via le panneau de réglages
  noah = { picks: [], alive: true, raf: 0, pool, celebrated: false, stepMs, colsPref: colsPref || 0, rebuild: null };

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
    cardEl.dataset.busy = "1";
    beep(880, 0.06, "square", 0.05);
    setTimeout(() => beep(1245, 0.05, "square", 0.04), 55);
    matrixDissolve(cardEl);
    noah.picks.push(card);
    updateProgress();
    setTimeout(() => {
      if (cardEl.isConnected) {
        setCard(cardEl, rndOf(pool));   // on refait apparaître une nouvelle carte
        cardEl.dataset.busy = "";
        cardEl.classList.remove("dissolving");
      }
    }, 720);
  }

  function makeCard() {
    const card = rndOf(pool);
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
  let curCols = 6, offset = 0;
  function buildGrid() {
    const stageW = stage.clientWidth || 800;
    const stageH = stage.clientHeight || 460;
    const auto = Math.max(2, Math.floor((stageW + GAP) / (CARD_W + GAP)));
    curCols = noah.colsPref > 0 ? noah.colsPref : auto;
    const rows = Math.ceil(stageH / ROW_H) + 2;
    track.replaceChildren();
    track.style.setProperty("--cols", curCols);
    for (let r = 0; r < rows; r++) track.appendChild(makeRow(curCols));
    offset = 0;
  }
  noah.rebuild = buildGrid;

  requestAnimationFrame(() => {
    buildGrid();
    let last = performance.now();
    (function loop(t) {
      if (!noah || !noah.alive) return;
      const pxPerMs = ROW_H / noah.stepMs; // vitesse ajustable en direct
      offset += pxPerMs * (t - last); last = t;
      while (offset >= ROW_H) {
        offset -= ROW_H;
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
  app.replaceChildren(
    el("div", { class: "panel" },
      el("div", { class: "row spread" },
        el("h2", {}, `Boosters disponibles (${cat.length})`),
        el("button", { onclick: renderHome }, "← Retour")),
      el("div", { class: "booster-pick" },
        ...cat.map((b) =>
          el("div", { class: "booster-card",
            onclick: () => renderSetContents(b) },
            el("img", { class: "booster-img", src: b.image, alt: b.name, title: b.name, loading: "lazy" }),
            el("div", { class: "booster-label" }, b.code),
            el("div", { class: "muted small" }, b.name)))))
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

  // menu déroulant des cubes préfaits
  const presetSelect = el("select", { disabled: !isHost,
    onchange: async (e) => {
      const id = e.target.value;
      if (!id) return;
      try { const c = await api.cube(id); update({ cubeList: c.ids || [] }); }
      catch { showError("Impossible de charger ce cube"); }
    } },
    el("option", { value: "" }, "— Choisir un cube préfait —"),
    ...presetCubes.map((c) => el("option", { value: c.id }, `${c.name} (${c.count})`)));

  // import fichier
  const fileInput = el("input", { type: "file", accept: ".txt,.json,.ydk", hidden: "",
    onchange: (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const ids = parseCubeFile(String(r.result));
        if (!ids.length) return showError("Aucun passcode trouvé dans le fichier");
        update({ cubeList: ids });
        showError(`Cube importé : ${ids.length} cartes ✅`);
      };
      r.readAsText(f);
    } });

  return [
    num("Taille d'un booster", "packSize", 3, 15),
    num("Boosters / joueur", "packsPerPlayer", 1, 3),
    el("label", {}, "Cube préfait", presetSelect),
    el("div", { class: "row" },
      el("button", { disabled: !isHost, onclick: () => fileInput.click() }, "📂 Importer un cube (.txt/.json/.ydk)"),
      fileInput),
    status,
    el("label", {}, "Liste du cube (passcodes éditables)",
      el("textarea", { rows: 4, disabled: !isHost,
        onchange: (e) => update({ cubeList: e.target.value.split(/[\s,]+/).map(Number).filter((n) => n) }) },
        (cfg.cubeList || []).join(", "))),
  ];
}

// --- Champs de configuration : mode Booster (sélection visuelle) ---
function boosterFields(cfg, isHost, update) {
  const list = cfg.boosters || [];
  const total = list.reduce((a, b) => a + (b.count || 0), 0);
  const countOf = (name) => list.find((b) => b.set === name)?.count || 0;

  const setCount = (name, n) => {
    n = Math.max(0, n);
    let next = list.filter((b) => b.set !== name);
    if (n > 0) next = [...next, { set: name, count: n }];
    update({ boosters: next });
  };

  // grille des boosters cliquables (clic = +1, badge = quantité)
  const grid = el("div", { class: "booster-pick" },
    ...boosterCatalog.map((b) => {
      const n = countOf(b.name);
      return el("div", { class: "booster-card" + (n ? " active" : "") },
        n ? el("span", { class: "badge" }, "×" + n) : null,
        el("img", { class: "booster-img", src: b.image, alt: b.name, title: b.name,
          loading: "lazy",
          onclick: isHost ? () => setCount(b.name, countOf(b.name) + 1) : undefined }),
        el("div", { class: "booster-label" }, b.code),
        isHost && n
          ? el("div", { class: "row qty-row" },
              el("button", { onclick: () => setCount(b.name, n - 1) }, "−"),
              el("span", {}, n),
              el("button", { onclick: () => setCount(b.name, n + 1) }, "+"))
          : null);
    }));

  return [
    el("p", { class: "muted" }, `Total : ${total} booster(s) / joueur — clique sur un booster pour l'ajouter.`),
    grid,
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

  const modeFields = cfg.mode === "cube"
    ? cubeFields(cfg, isHost, update)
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
              el("option", { value: "booster", selected: cfg.mode === "booster" }, "Booster / Sealed (sets officiels)"))),
          num("Joueurs max", "maxPlayers", 2, 4),
          num("Temps par pick (s, 0 = illimité)", "timePerPick", 0, 45),
          ...modeFields
        ),
        el("div", { class: "row" },
          el("button", { onclick: () => api.setReady(l.code, state.playerId, !me?.ready).catch((e) => showError(e.message)) },
            me?.ready ? "Annuler prêt" : "Je suis prêt"),
          isHost && el("button", { class: "primary",
            onclick: () => api.start(l.code, state.playerId).catch((e) => showError(e.message)) }, "Lancer le draft"))
      )
    )
  );
}

// ============================================================
//  Écran : Draft
// ============================================================
function renderDraft(snap) {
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
//  Écran : Deckbuilder (local)
// ============================================================
function renderDeckbuilder(pool) {
  state.phase = "deckbuilding";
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
              }) }, "⬇️ Télécharger .ydk"),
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
  stopPolling();
  lastLobbySig = null;
  history.replaceState(null, "", location.pathname);
  renderHome();
}
document.getElementById("home-btn")?.addEventListener("click", goHome);

// ============================================================
//  Démarrage
// ============================================================
if (state.code && state.playerId) startPolling();
else renderHome();
