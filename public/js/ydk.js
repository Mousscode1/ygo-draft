// Détection Extra Deck + génération/téléchargement du fichier .ydk officiel.

export function isExtraDeckCard(card) {
  const ft = (card.frameType || "").toLowerCase();
  return ft.includes("fusion") || ft.includes("synchro") ||
         ft.includes("xyz") || ft.includes("link");
}

// Format officiel YGOPro :
//   #created by ...
//   #main / <passcode>...
//   #extra / <passcode>...
//   !side  / <passcode>...
export function buildYdk(deck, author = "YGO Draft") {
  const lines = [`#created by ${author}`, "#main"];
  deck.main.forEach((id) => lines.push(String(id)));
  lines.push("#extra");
  deck.extra.forEach((id) => lines.push(String(id)));
  lines.push("!side");
  deck.side.forEach((id) => lines.push(String(id)));
  return lines.join("\n") + "\n";
}

export function downloadYdk(deck, filename = "deck.ydk") {
  // application/octet-stream : évite que le navigateur (surtout mobile) ne rajoute
  // « .txt » à l'extension .ydk non reconnue.
  const blob = new Blob([buildYdk(deck)], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a); // certains navigateurs exigent l'ancre dans le DOM
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // révocation différée (mobile)
}
