// Petit wrapper autour des routes /api du serveur.
async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Erreur serveur");
  return data;
}

export const api = {
  createLobby: (name, config) => post("/api/lobby/create", { name, config }),
  joinLobby: (code, name) => post("/api/lobby/join", { code, name }),
  setConfig: (code, playerId, config) => post("/api/lobby/config", { code, playerId, config }),
  setReady: (code, playerId, ready) => post("/api/lobby/ready", { code, playerId, ready }),
  start: (code, playerId) => post("/api/lobby/start", { code, playerId }),
  pick: (code, playerId, cardId) => post("/api/draft/pick", { code, playerId, cardId }),
  // Blind Draft
  blindPick: (code, playerId, slot) => post("/api/blind/pick", { code, playerId, slot }),
  blindMillenium: (code, playerId, slots) => post("/api/blind/millenium", { code, playerId, slots }),
  blindRod: (code, playerId, targetPid, index) => post("/api/blind/rod", { code, playerId, targetPid, index }),
  blindPuzzle: (code, playerId, slot) => post("/api/blind/puzzle", { code, playerId, slot }),
  blindNecklace: (code, playerId, kind) => post("/api/blind/necklace", { code, playerId, kind }),
  blindReward: (code, playerId, rewardId, cardId) => post("/api/blind/reward", { code, playerId, rewardId, cardId }),
  blindBoon: (code, playerId, boonId, key, param) => post("/api/blind/boon", { code, playerId, boonId, key, param }),
  // Plateau de la Pioche à l'aveugle (N cartes face cachée + tags)
  grabBoard: (n, cube = "", difficulty = "normal") =>
    fetch(`/api/blind/board?n=${n}&cube=${encodeURIComponent(cube)}&difficulty=${encodeURIComponent(difficulty)}`).then((r) => r.json()),
  // Cubes utilisables comme base du Blind Draft
  blindCubes: async () => {
    if (!api._blindCubes) api._blindCubes = (await (await fetch("/api/blind/cubes")).json()) || [];
    return api._blindCubes;
  },
  // Liste du pool Blind Draft (générique, ou d'un cube si `cube` fourni)
  blindPoolList: async (cube = "") => {
    api._blindPoolCache = api._blindPoolCache || {};
    const key = cube || "_generic";
    if (!api._blindPoolCache[key]) {
      const q = cube ? `?cube=${encodeURIComponent(cube)}` : "";
      api._blindPoolCache[key] = (await (await fetch("/api/blind/pool" + q)).json()) || [];
    }
    return api._blindPoolCache[key];
  },
  state: (code, playerId) => post("/api/state", { code, playerId }),
  // Liste de tous les sets officiels (cache navigateur)
  sets: async () => {
    if (!api._sets) api._sets = (await (await fetch("/api/sets")).json()) || [];
    return api._sets;
  },
  // Index des cubes préfaits + chargement d'un cube
  cubeIndex: async () => {
    try { return await (await fetch("/cubes/index.json")).json(); }
    catch { return []; }
  },
  cube: (id) => fetch(`/cubes/${id}.json`).then((r) => r.json()),
  // Catalogue des boosters disponibles (avec images)
  boosters: async () => {
    if (!api._boosters) api._boosters = (await (await fetch("/boosters.json")).json()) || [];
    return api._boosters;
  },
  // Contenu (cartes) d'un set, pour l'explorateur
  setcards: (name) =>
    fetch(`/api/setcards?name=${encodeURIComponent(name)}`).then((r) => r.json()),
  // Résout des passcodes en objets carte (mode Cascade)
  cards: (ids) =>
    fetch(`/api/cards?ids=${ids.join(",")}`).then((r) => r.json()),
};
