// Monitores: quem é vizinho de quem e como um gato passa de um para o outro.
// Sem nada do Electron aqui, para poder ser testado sozinho (scripts/telas-teste.js).

// Vizinhos lado a lado: bordas encostadas (folga de 2 px) e pelo menos 100 px de altura em comum.
function neighbors(list) {
  const out = new Map();
  for (const a of list) {
    const A = a.bounds, n = { l: null, r: null };
    for (const b of list) {
      if (b === a) continue;
      const B = b.bounds, common = Math.min(A.y + A.height, B.y + B.height) - Math.max(A.y, B.y);
      if (common < 100) continue;
      if (Math.abs(B.x + B.width - A.x) <= 2) n.l = b.id;
      if (Math.abs(A.x + A.width - B.x) <= 2) n.r = b.id;
    }
    out.set(a.id, n);
  }
  return out;
}

// O Electron dá width/height; as contas daqui e do win32.js usam w/h.
const physOf = (r) => ({ x: r.x, y: r.y, w: r.width, h: r.height });

// Retângulos em pixels físicos (como o Windows dá) para coordenadas da camada de um monitor.
// phys: o monitor em pixels físicos; s: escala do monitor.
function toLocal(rects, phys, s, center) {
  const out = [];
  for (const r of rects) {
    const inside = center
      ? r.x + r.w / 2 >= phys.x && r.x + r.w / 2 < phys.x + phys.w && r.y + r.h / 2 >= phys.y && r.y + r.h / 2 < phys.y + phys.h
      : r.x < phys.x + phys.w && r.x + r.w > phys.x && r.y < phys.y + phys.h && r.y + r.h > phys.y;
    if (inside) out.push({ id: r.id, x: (r.x - phys.x) / s, y: (r.y - phys.y) / s, w: r.w / s, h: r.h / s });
  }
  return out;
}

// Chegada no outro monitor: mesma altura na tela (dentro da área útil), pela borda certa.
function arrival(from, to, m) {
  const same = from.id === to.id, gy = m.y + from.bounds.y - to.bounds.y;
  const top = to.workArea.y - to.bounds.y, floor = to.workArea.y + to.workArea.height - to.bounds.y;
  return {
    id: m.id, from: same ? (m.side < 0 ? 'l' : 'r') : m.side > 0 ? 'l' : 'r',
    y: Math.max(top + 60, Math.min(gy, floor)), vx: same ? -m.vx * 0.5 : m.vx, vy: m.vy, toss: !!m.toss, walk: !!m.walk && !same,
  };
}

// Para testar sem um segundo monitor: divide o principal em partes lado a lado (BICHANO_TELAS=2).
function split(d, n) {
  const w = Math.floor(d.bounds.width / n);
  return Array.from({ length: n }, (_, i) => ({
    ...d, id: 'parte' + i, primary: i === 0,
    bounds: { ...d.bounds, x: d.bounds.x + i * w, width: w },
    workArea: { ...d.workArea, x: d.bounds.x + i * w, width: w },
  }));
}

module.exports = { physOf, neighbors, toLocal, arrival, split };
