// Onde dá para pisar (topo visível das janelas, ícones, chão) e o planejador de rotas.
const PHYS = { g: 1900, up: 320, gap: 210, drop: 1200 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function cut(segs, a, b) {
  const out = [];
  for (const [x, y] of segs) {
    if (b <= x || a >= y) { out.push([x, y]); continue; }
    if (a > x) out.push([x, a]);
    if (b < y) out.push([b, y]);
  }
  return out;
}

function buildSurfaces(w, catH) {
  REACH.min = catH * 0.375 + 1; REACH.max = w.W - REACH.min; // 12 unidades de desenho de cada lado
  const m = new Map(), minY = w.top + catH * 0.8;
  m.set('floor', { key: 'floor', kind: 'floor', x: 0, w: w.W, y: w.floor, segs: [[0, w.W]] });
  w.wins.forEach((r, i) => {
    if (r.y < minY || r.y > w.floor - 30) return;
    let segs = [[Math.max(r.x, 0), Math.min(r.x + r.w, w.W)]];
    for (let j = 0; j < i; j++) { // janelas à frente tapam trechos da borda
      const o = w.wins[j];
      if (o.y < r.y && o.y + o.h > r.y) segs = cut(segs, o.x, o.x + o.w);
    }
    segs = segs.filter(([a, b]) => b - a >= 36);
    if (segs.length) m.set(r.id, { key: r.id, kind: 'win', x: r.x, w: r.w, y: r.y, segs });
  });
  for (const r of w.icons) {
    const c = r.x + r.w / 2, hw = Math.min(r.w, r.h) * 0.42, y = r.y + r.h * 0.12;
    if (y < minY || y > w.floor - 30) continue;
    if (w.wins.some((o) => c > o.x && c < o.x + o.w && y > o.y - 4 && y < o.y + o.h)) continue;
    m.set(r.id, { key: r.id, kind: 'icon', x: c - hw, w: hw * 2, y, segs: [[c - hw, c + hw]] });
  }
  return m;
}

const segAt = (s, x, tol = 0) => s && s.segs.find(([a, b]) => x >= a - tol && x <= b + tol);
// Até onde o corpo do gato cabe na tela; nenhum destino pode passar disso, senão ele marcha contra a parede.
const REACH = { min: 0, max: Infinity };
const inset = ([a, b]) => {
  const k = Math.min(16, (b - a) * 0.3), lo = Math.max(a + k, REACH.min), hi = Math.min(b - k, REACH.max);
  if (lo <= hi) return [lo, hi];
  const c = clamp((a + b) / 2, REACH.min, REACH.max);
  return [c, c];
};

// Salto possível do trecho s (altura y0) para t (altura y1)? Devolve decolagem, pouso e custo.
function hop(y0, s, y1, t, x) {
  const up = y0 - y1, [ta, tb] = inset(t);
  if (up > PHYS.up || -up > PHYS.drop || ta < t[0] || tb > t[1]) return null;
  if (up >= -12) {
    const [sa, sb] = inset(s), lx = clamp(clamp(x, sa, sb), ta, tb), dir = lx < (ta + tb) / 2 ? -1 : 1;
    const tx = clamp(lx + dir * 55, sa, sb), gap = Math.abs(lx - tx);
    return gap > PHYS.gap ? null : { tx, lx, cost: Math.abs(x - tx) + gap + up * 0.6 + 60 };
  }
  let best = null; // para descer é preciso sair pela beirada
  for (const [edge, d] of [[s[0], -1], [s[1], 1]]) {
    const lo = d < 0 ? ta : Math.max(ta, edge + 22), hi = d < 0 ? Math.min(tb, edge - 22) : tb;
    if (lo > hi || edge - d * 5 < REACH.min || edge - d * 5 > REACH.max) continue; // beirada encostada na parede não serve
    const lx = clamp(edge + d * (60 + Math.min(-up * 0.12, 60)), lo, hi);
    if (Math.abs(lx - edge) > PHYS.gap) continue;
    const tx = edge - d * 5, cost = Math.abs(x - tx) + Math.abs(lx - tx) - up * 0.2 + 60;
    if (!best || cost < best.cost) best = { tx, lx, cost };
  }
  return best;
}

// Dijkstra entre trechos: todos os alcançáveis, cada um com o primeiro salto a dar.
function reachable(surf, key, x) {
  const seg0 = segAt(surf.get(key), x, 6);
  if (!seg0) return [];
  const all = [];
  for (const s of surf.values()) for (const seg of s.segs) all.push({ s, seg, cost: seg === seg0 ? 0 : Infinity, x, first: null, done: false });
  for (;;) {
    let n = null;
    for (const a of all) if (!a.done && a.cost < Infinity && (!n || a.cost < n.cost)) n = a;
    if (!n) break;
    n.done = true;
    for (const t of all) {
      if (t.done) continue;
      const h = hop(n.s.y, n.seg, t.s.y, t.seg, n.x);
      if (h && n.cost + h.cost < t.cost) {
        t.cost = n.cost + h.cost; t.x = h.lx;
        t.first = n.first || { ...h, key: t.s.key };
      }
    }
  }
  return all.filter((a) => a.cost < Infinity);
}
