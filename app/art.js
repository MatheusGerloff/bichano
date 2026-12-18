// Arte procedural em pixel: formas simples -> silhueta nítida -> sombra e contorno automáticos.
const COATS = {
  laranja: { body: '#e8933f', dark: '#c26a22', belly: '#fff1d8', paw: '#fff8ea', line: '#7a3b14', eye: '#c3cf3a', stripes: 1, bib: 1 },
  cinza: { body: '#9a9da6', dark: '#666a75', belly: '#dcdde1', paw: '#dcdde1', line: '#2b2d35', eye: '#e0b83c', stripes: 1, bib: 1 },
  preto: { body: '#3d3b46', dark: '#2a2932', belly: '#4a4854', paw: '#3d3b46', line: '#0e0d13', eye: '#f2c230', stripes: 0 },
  frajola: { body: '#3d3b46', dark: '#2a2932', belly: '#f4f2ee', paw: '#f4f2ee', line: '#0e0d13', eye: '#8fc24a', stripes: 0, bib: 1, tip: 1 },
  siames: { body: '#ecdcc0', dark: '#cdb48f', belly: '#f6ecda', paw: '#5d4334', line: '#3a281d', eye: '#4d9fe0', stripes: 0, point: '#6b4d3b' },
  tricolor: { body: '#f4efe6', dark: '#d8cfc0', belly: '#fffaf1', paw: '#fffaf1', line: '#3b2a22', eye: '#8fc24a', stripes: 0, patch: ['#e08a35', '#3f3a40'] },
  branco: { body: '#f6f4f0', dark: '#d6d1ca', belly: '#ffffff', paw: '#ffffff', line: '#4b4652', eye: '#4fa3e3', eye2: '#d9ae2f', stripes: 0 },
  azul: { body: '#7f8b9c', dark: '#626d7e', belly: '#8f9aaa', paw: '#7f8b9c', line: '#2a303b', eye: '#e2a53a', stripes: 0 },
  pintado: { body: '#dca556', dark: '#7a4a22', belly: '#fbe9c8', paw: '#f3d6a0', line: '#4a2a12', eye: '#6fc06a', stripes: 0, spots: 1, bib: 1 },
  chocolate: { body: '#7a4f38', dark: '#5c3927', belly: '#8d6148', paw: '#7a4f38', line: '#2c1910', eye: '#a9c94a', stripes: 0 },
  creme: { body: '#f0d3a4', dark: '#d9b27c', belly: '#fff6e4', paw: '#fff6e4', line: '#6e4a2a', eye: '#d08a35', stripes: 1, bib: 1 },
  rosado: { body: '#e9b9a6', dark: '#cf9885', belly: '#f4d0c1', paw: '#f0c5b5', line: '#70443a', eye: '#5fb7c9', stripes: 0 },
};
// Formato do corpo, independente da cor. fur: comprimento do pelo; drop: pernas mais curtas.
const BREED0 = { fur: 1, ear: 1, tail: 1, limb: 1, fat: 1, head: 1, drop: 0, scale: 1, flat: 0, mane: 0, lynx: 0, fold: 0, bare: 0 };
const BREEDS = {
  comum: {},
  persa: { fur: 1.45, ear: 0.72, tail: 1.55, limb: 1.15, fat: 1.1, head: 1.08, drop: 2.6, flat: 1.3, mane: 1 },
  siames: { fur: 0.35, ear: 1.3, tail: 0.68, limb: 0.82, fat: 0.86, head: 0.93 },
  mainecoon: { fur: 1.4, ear: 1.12, tail: 1.65, limb: 1.12, fat: 1.04, scale: 1.14, mane: 1, lynx: 1 },
  sphynx: { fur: 0, ear: 1.5, tail: 0.42, limb: 0.78, fat: 0.88, head: 0.93, bare: 1 },
  munchkin: { fur: 0.8, drop: 5, head: 1.06, tail: 1.1 },
  fold: { fur: 0.6, ear: 0.95, fat: 1.06, head: 1.1, fold: 1, tail: 1.15 },
};
const breedCache = {};
function breedOf(name, kitten) {
  return (breedCache[name + !!kitten] ||= (() => {
    const b = { ...BREED0, ...(BREEDS[name] || {}) };
    if (kitten) { b.scale *= 0.68; b.head *= 1.2; b.drop += 1; b.tail *= 0.85; b.fat *= 0.95; }
    return b;
  })());
}
// Ajusta a pose ao corpo da raça sem tirar as patas do chão.
function fitPose(p, b) {
  const q = { ...p }, sink = (y, r) => b.drop * clamp01((-y - r) / 8);
  const dh = sink(p.hy, p.hr), dc = sink(p.cy, p.cr);
  q.hr = p.hr * b.fat; q.cr = p.cr * b.fat; q.thigh = p.thigh * b.limb;
  q.hy += dh - (-p.hy - p.hr < 1 ? Math.max(q.hr - p.hr, 0) : 0); q.cy += dc - (-p.cy - p.cr < 1 ? Math.max(q.cr - p.cr, 0) : 0); q.hdy += dc;
  for (const k of ['fny', 'ffy']) if (p[k] < -3) q[k] += dc * Math.min(-p[k] / 11, 1);
  return q;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const CW = 112, CH = 108, OX = 56, OY = 78; // tela do gato; (OX,OY) = chão sob o corpo
const BASE = {
  hx: -11, hy: -14.5, hr: 6.6, cx: 7.5, cy: -15, cr: 6.2, sag: 0, hdx: 15.5, hdy: -23, ha: 0,
  fnx: 9, fny: 0, ffx: 5.5, ffy: 0, bnx: -12, bny: 0, bfx: -8.5, bfy: 0,
  t1x: -8, t1y: -1, t2x: -13, t2y: -8, t3x: -10, t3y: -17, tf: 0, eye: 1, ear: 0, rot: 0, mouth: 0, thigh: 5.2, dizzy: 0,
};
const P = (o) => ({ ...BASE, ...o });
const sitBase = { hx: -5, hy: -8, hr: 8, cx: 3, cy: -15.5, cr: 6.3, hdx: 6.5, hdy: -26, fnx: 7, fny: 0, ffx: 4, ffy: 0,
  bnx: 1, bny: 0, bfx: -1, bfy: 0, t1x: -7, t1y: 5, t2x: -14, t2y: 8, t3x: -17, t3y: 3, thigh: 6.6 };
const POSES = {
  stand: P({}),
  sit: P(sitBase),
  groom: P({ ...sitBase, hdx: 8.5, hdy: -23, ha: 0.35, fnx: 12.5, fny: -16, eye: 0, mouth: 1 }),
  loaf: P({ hx: -7, hy: -8, hr: 8, cx: 5, cy: -8.5, cr: 7.4, hdx: 12, hdy: -17, fnx: 9, ffx: 6, bnx: -6, bfx: -3, thigh: 6.5,
    t1x: -7, t1y: 4, t2x: -10, t2y: 7, t3x: 2, t3y: 6.5, tf: 1, eye: 0.6 }),
  sleep: P({ hx: -6, hy: -7.5, hr: 8, cx: 4, cy: -7, cr: 7.2, hdx: 9.5, hdy: -8, ha: 0.28, fnx: 7, ffx: 4, bnx: -2, bfx: -4, thigh: 6.8,
    t1x: -10, t1y: 4, t2x: -8, t2y: 8, t3x: 12, t3y: 6, tf: 1, eye: 0, ear: 0.25 }),
  stretch: P({ hx: -9, hy: -17, cx: 7, cy: -7, hdx: 15, hdy: -12, ha: -0.15, fnx: 19, ffx: 16, bnx: -11, bfx: -8, eye: 0, mouth: 1,
    t1x: -5, t1y: -7, t2x: -5, t2y: -15, t3x: -11, t3y: -20 }),
  crouch: P({ hx: -10, hy: -9, hr: 7.2, cx: 6, cy: -8, hdx: 15, hdy: -13, bnx: -8, bfx: -5, fnx: 10, ffx: 7, thigh: 6,
    t1x: -8, t1y: 4, t2x: -13, t2y: 5, t3x: -19, t3y: 2, eye: 1.15 }),
  jump: P({ hx: -11, hy: -13, cx: 8, cy: -17, hdx: 16, hdy: -24, fnx: 18, fny: -13, ffx: 15, ffy: -12, bnx: -22, bny: -4, bfx: -19, bfy: -3,
    t1x: -9, t1y: 1, t2x: -15, t2y: 1, t3x: -21, t3y: -3, ear: 0.4 }),
  fall: P({ sag: -2.5, hdx: 15, hdy: -22, fnx: 14, fny: -3, ffx: 9, ffy: -2, bnx: -17, bny: -2, bfx: -11, bfy: -1,
    t1x: -5, t1y: -8, t2x: -9, t2y: -15, t3x: -3, t3y: -22, eye: 1.3, ear: 0.6, mouth: 1 }),
  land: P({ hy: -10, cy: -8, hdx: 15, hdy: -14, fnx: 11, ffx: 8, bnx: -9, bfx: -6, thigh: 6, eye: 0.7, t3x: -14, t3y: -13 }),
  grip: P({ hx: -11, hy: -7, cx: 7, cy: -6.5, hdx: 14.5, hdy: -11, fnx: 18, fny: 1, ffx: 13, ffy: 1, bnx: -18, bny: 1, bfx: -13, bfy: 1,
    t1x: -7, t1y: -5, t2x: -12, t2y: -10, t3x: -17, t3y: -8, eye: 1.35, ear: 1 }),
  bat: P({ ...sitBase, hdx: 9, hdy: -25, ha: 0.12, fnx: 19, fny: -11, eye: 1.2 }),
  batlow: P({ hy: -13, cx: 7, cy: -11, hdx: 15, hdy: -18, ha: 0.15, fnx: 20, fny: -3, ffx: 8, eye: 1.2 }),
  eat: P({ hy: -13, cx: 7, cy: -9.5, hdx: 15.5, hdy: -8, ha: 0.45, fnx: 8, ffx: 5, eye: 0.5 }),
  scratch: P({ hx: -3, hy: -9, hr: 7.4, cx: 1, cy: -20, cr: 6.1, hdx: 1, hdy: -31, ha: -0.1, fnx: 15.5, fny: -28, ffx: 14.5, ffy: -26, bnx: 1, bny: 0, bfx: -3, bfy: 0, thigh: 6,
    t1x: -7, t1y: 4, t2x: -13, t2y: 8, t3x: -19, t3y: 5, eye: 1.1 }),
  sprawl: P({ hx: -12, hy: -6, hr: 6.4, cx: 5, cy: -6.4, cr: 6.2, hdx: 13, hdy: -13, fnx: 17, ffx: 13, bnx: -14, bfx: -10, thigh: 5.4,
    t1x: -8, t1y: 2, t2x: -14, t2y: 3, t3x: -21, t3y: 1, eye: 0, mouth: 0.6 }),
  splat: P({ hx: 0, hy: -10, hr: 7, cx: 3, cy: -21, cr: 6.4, hdx: 3, hdy: -31, fnx: 15, fny: -36, ffx: 14, ffy: -18, bnx: 13, bny: 2, bfx: 13, bfy: -8, thigh: 5.6,
    t1x: -7, t1y: -2, t2x: -14, t2y: -10, t3x: -9, t3y: -22, dizzy: 1, mouth: 1, ear: 0.9 }),
  tumble: P({ hx: -8, hy: -12, cx: 5, cy: -14, sag: -2, hdx: 12, hdy: -21, fnx: 15, fny: -6, ffx: 10, ffy: -1, bnx: -16, bny: 1.2, bfx: -11, bfy: 2,
    t1x: -6, t1y: -7, t2x: -12, t2y: -9, t3x: -13, t3y: -18, eye: 1.35, ear: 0.7, mouth: 1 }),
  dizzy: P({ ...sitBase, dizzy: 1, mouth: 0.9, ear: 0.5, hdy: -24.5 }),
  held: P({ hx: -5, hy: -7, cx: 2, cy: -18, hdx: 6, hdy: -27, fnx: 8, fny: -9, ffx: 5, ffy: -8, bnx: 1, bny: 4, bfx: -3, bfy: 4, thigh: 5.6,
    t1x: -5, t1y: 4, t2x: -6, t2y: 9, t3x: 1, t3y: 12, eye: 1.25, ear: 0.5 }),
  happy: P({ ...sitBase, hdx: 7.5, hdy: -26.5, ha: -0.22, eye: 0, mouth: 0.6 }),
};

const mod1 = (v) => ((v % 1) + 1) % 1;
function foot(ph, A, duty, lift) {
  const p = mod1(ph);
  if (p < duty) return [A * (1 - (2 * p) / duty), 0];
  const s = (p - duty) / (1 - duty);
  return [-A + 2 * A * s, -Math.sin(Math.PI * s) * lift];
}
// Comprimento do ciclo casado com a passada: as patas não escorregam.
const WALK_LEN = (2 * 5.5) / 0.62, RUN_LEN = (2 * 9) / 0.36;
function walkPose(ph) {
  const p = P({}), leg = (k, off, x) => { const [a, b] = foot(ph + off, 5.5, 0.62, 3.6); p[k + 'x'] = x + a; p[k + 'y'] = b; };
  leg('bn', 0, -11); leg('fn', 0.25, 8); leg('bf', 0.5, -10); leg('ff', 0.75, 7.5);
  const b = Math.sin(ph * 4 * Math.PI) * 0.5;
  p.hy += b; p.cy -= b; p.hdy += b * 0.8; p.t3x += Math.sin(ph * 2 * Math.PI) * 2;
  return p;
}
function runPose(ph) {
  const p = P({ ear: 0.4, t1x: -8, t1y: -2, t2x: -14, t2y: -4, t3x: -20, t3y: -8, hdy: -21 });
  const leg = (k, off, x) => { const [a, b] = foot(ph + off, 9, 0.36, 6); p[k + 'x'] = x + a; p[k + 'y'] = b; };
  leg('bn', 0, -9); leg('bf', 0.1, -8); leg('fn', 0.5, 9); leg('ff', 0.6, 8);
  const s = Math.sin(ph * 2 * Math.PI);
  p.hx += s * 1.6; p.cx -= s * 1.2; p.sag = s * 2; p.rot = Math.cos(ph * 2 * Math.PI) * 0.1; p.hy -= 1.5; p.cy -= 1.5;
  return p;
}

const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
function makeCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  return { c, g, w, h };
}
// Memória de trabalho única para todos os desenhos, do tamanho do maior deles.
let maskBuf = new Uint8Array(0);
// Endurece as bordas, escurece a base da silhueta e desenha contorno de 1 px.
function pixelize(cv, line, to = cv.g) {
  const { g, w, h } = cv, need = (w + 4) * (h + 4);
  if (maskBuf.length < need) maskBuf = new Uint8Array(need); else maskBuf.fill(0, 0, need);
  const mask = maskBuf, img = g.getImageData(0, 0, w, h), a = img.data, o = a, [lr, lg, lb] = hex(line), W = w + 4;
  for (let y = 0, i = 3; y < h; y++) for (let x = 0, m = (y + 2) * W + 2; x < w; x++, m++, i += 4) mask[m] = a[i] > 120 ? 1 : 0; // margem de 2 evita testar bordas
  for (let y = 0, i = 0; y < h; y++) for (let x = 0, m = (y + 2) * W + 2; x < w; x++, m++, i += 4) {
    if (mask[m]) {
      const f = !mask[m + 2 * W] ? 0.82 : !mask[m - 2 * W] ? 1.1 : 1;
      o[i] = a[i] * f; o[i + 1] = a[i + 1] * f; o[i + 2] = a[i + 2] * f; o[i + 3] = 255;
    } else if (mask[m - 1] | mask[m + 1] | mask[m - W] | mask[m + W]) {
      o[i] = lr; o[i + 1] = lg; o[i + 2] = lb; o[i + 3] = 255;
    } else o[i + 3] = 0;
  }
  to.setTransform(1, 0, 0, 1, 0, 0);
  to.putImageData(img, 0, 0);
}

let catQ = 2, catCv = makeCanvas(CW * 2, CH * 2); // catQ = pixels da arte por unidade do desenho
function setCatQ(q) { if (q !== catQ) { catQ = q; catCv = makeCanvas(Math.round(CW * q), Math.round(CH * q)); } }
// O rascunho (catCv) é um só; cada gato guarda apenas a própria telinha final (to).
function drawCat(p, coatName, look = [0, 0], B = BREED0, to = catCv.g) {
  if (B !== BREED0) p = fitPose(p, B);
  const F = B.fur, T = B.limb;
  const C = COATS[coatName] || COATS.laranja, g = catCv.g, point = C.point;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, catCv.w, catCv.h);
  g.scale(catQ, catQ); g.translate(OX, OY - 12); g.rotate(p.rot); g.translate(0, 12); g.scale(B.scale, B.scale);
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(r, 0.1), 0, 7); g.fill(); };
  const oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, Math.max(b, 0.1), 0, 0, 7); g.fill(); };
  const limb = (x0, y0, r0, x1, y1, r1, c) => { for (let i = 0; i <= 10; i++) { const t = i / 10; dot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t, c); } };
  // Mecha de pelo: triângulo com a ponta na direção a.
  const tuft = (x, y, a, len, w, c) => {
    if (F < 0.1) return;
    len *= F;
    const dx = Math.cos(a), dy = Math.sin(a);
    g.fillStyle = c; g.beginPath();
    g.moveTo(x - dy * w / 2, y + dx * w / 2); g.lineTo(x + dx * len, y + dy * len); g.lineTo(x + dy * w / 2, y - dx * w / 2); g.fill();
  };

  const tail = () => {
    const bx = p.hx - p.hr * 0.6, by = p.hy - 1, free = p.rot || p.bny > 1, pts = [], N = 26;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const x = bx + 3 * u * u * t * p.t1x + 3 * u * t * t * p.t2x + t * t * t * p.t3x;
      const y = by + 3 * u * u * t * p.t1y + 3 * u * t * t * p.t2y + t * t * t * p.t3y;
      let c = C.body;
      if (point && t > 0.25) c = point;
      if ((C.stripes || C.spots) && i % 6 < 2 && !(p.tf && t < 0.4)) c = C.dark;
      if (C.patch && t > 0.5) c = C.patch[1];
      if (C.tip && t > 0.82) c = C.paw;
      pts.push([x, free ? y : Math.min(y, -2.6), 2.3 + Math.sin(Math.PI * Math.min(t * 1.05, 1)) * 1.1, c, t]);
      pts[i][2] *= 1 + (B.tail - 1) * Math.min(t * 3, 1);
      if (!free) pts[i][1] = Math.min(pts[i][1], 0.2 - pts[i][2] * (F > 1.1 ? 1.35 : 1)); // cauda peluda não passa do chão
    }
    if (p.tf) for (const [x, y, r, , t] of pts) if (t > 0.35) dot(x, y - 0.7, r + 0.3, C.dark);
    for (let i = 3; i <= N; i += 2) {
      const [x, y, r, c] = pts[i], [px, py] = pts[i - 1], a = Math.atan2(y - py, x - px);
      for (const s of [-1, 1]) tuft(x - Math.sin(a) * s * r * 0.6, y + Math.cos(a) * s * r * 0.6, a + s * 0.75, r * 0.6 + 1.5, 2.6, c);
    }
    for (const [x, y, r, c] of pts) dot(x, y, r, c);
    const [x, y, , c] = pts[N], [px, py] = pts[N - 1]; tuft(x, y, Math.atan2(y - py, x - px), 4.2, 3.6, c);
  };
  // Perna com cinemática inversa de dois ossos; dir define o lado para onde a junta dobra.
  const leg = (x0, y0, fx, fy, r0, dir, far) => {
    const lying = p.bny <= 1; // no chão, nada passa abaixo da linha das patas
    if (lying) y0 = Math.min(y0, -r0 - 0.3);
    const col = far ? C.dark : C.body, l = 8.2 - B.drop * 0.5, dx = fx - x0, dy = fy - 1.5 - y0, d = Math.max(Math.hypot(dx, dy), 0.01);
    const h = Math.sqrt(Math.max(l * l - Math.min(d / 2, l) ** 2, 0)) * 0.75;
    const jx = x0 + dx / 2 + (dy / d) * h * dir, jy = Math.min(y0 + dy / 2 - (dx / d) * h * dir, lying ? -3 : 99);
    const low = point ? (far ? C.paw : point) : col, pawC = far && C.paw === C.body ? C.dark : C.paw;
    if (!far) { limb(x0, y0, r0 + 0.5, jx, jy, 2.7 * T + 0.5, C.dark); limb(jx, jy, 2.6 * T + 0.4, fx, fy - 2, 2.1 * T + 0.5, C.dark); }
    limb(x0, y0, r0, jx, jy, 2.7 * T, col);
    tuft(jx - 1.5, jy, 2.7, 3.2, 3, col);
    limb(jx, jy, 2.6 * T, fx, fy - 2, 2.1 * T, low);
    if (pawC !== low) { const k = 0.55; limb(jx + (fx - jx) * k, jy + (fy - 2 - jy) * k, 2.2 * T, fx, fy - 2, 2.1 * T, pawC); }
    oval(fx + 1.1, fy - 1.8, 3.2, 1.9, pawC);
    if (!far) { g.fillStyle = C.line; g.globalAlpha = 0.45; g.fillRect(fx + 1.6, fy - 1.7, 0.5, 1.5); g.fillRect(fx + 2.9, fy - 1.7, 0.5, 1.5); g.globalAlpha = 1; }
  };

  if (!p.tf) tail();
  leg(p.hx + 2, p.hy + 2, p.bfx, p.bfy, p.thigh - 1.2, 1, true);
  leg(p.cx - 1, p.cy + 2, p.ffx, p.ffy, 3.2 * T, -1, true);

  // Tronco
  const spine = [], along = Math.atan2(p.cy - p.hy, p.cx - p.hx);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, m = Math.sin(Math.PI * t);
    spine.push([p.hx + (p.cx - p.hx) * t, p.hy + (p.cy - p.hy) * t + m * p.sag, p.hr + (p.cr - p.hr) * t - m * 0.3]);
  }
  const nx = -Math.sin(along), ny = Math.cos(along); // normal apontando para a barriga
  for (let i = 2; i <= 11; i++) { const [x, y, r] = spine[i]; tuft(x + nx * r * 0.8, y + ny * r * 0.8, along + 2.1, 3.6, 3, C.belly); }
  for (let i = 0; i < 4; i++) { const a = along + Math.PI - 0.7 + i * 0.5; tuft(p.hx + Math.cos(a) * p.hr * 0.8, p.hy + Math.sin(a) * p.hr * 0.8, a - 0.35, 3, 3, C.body); }
  const trunk = () => { for (const [x, y, r] of spine) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } };
  g.fillStyle = C.body; g.beginPath(); trunk(); g.fill();
  g.save(); g.beginPath(); trunk(); g.clip();
  for (let i = 2; i <= 12; i++) { const [x, y, r] = spine[i]; dot(x + nx * r * 0.95, y + ny * r * 0.95, r * 0.5, C.belly); }
  if (C.patch) { dot(spine[3][0], spine[3][1] - 4, 6, C.patch[0]); dot(spine[9][0], spine[9][1] - 5, 4.5, C.patch[1]); }
  if (C.stripes) for (const i of [1, 3.5, 6, 8.5, 11]) {
    const [x, y, r] = spine[Math.round(i)]; g.fillStyle = C.dark; g.beginPath();
    g.moveTo(x - nx * (r + 1) - 1.5, y - ny * (r + 1)); g.lineTo(x - nx * (r + 1) + 1.5, y - ny * (r + 1));
    g.lineTo(x + nx * r * 0.3 - 0.8, y + ny * r * 0.3); g.fill();
  }
  if (C.spots) for (let n = 0; n < 15; n++) { // rosetas, em posições fixas
    const [x, y, r] = spine[1 + ((n * 5) % 12)], v = (n % 3) * 0.55 - 0.8, sx = x + nx * r * v + (n % 2), sy = y + ny * r * v;
    oval(sx, sy, 1.9, 1.5, C.dark); oval(sx + 0.3, sy + 0.1, 0.8, 0.6, '#b9762f');
  }
  if (B.bare) { // dobrinhas da pele
    g.strokeStyle = C.dark; g.lineWidth = 0.7;
    for (const i of [3, 5, 8, 10]) { const [x, y, r] = spine[i]; g.beginPath(); g.moveTo(x - nx * r * 0.9 - 1, y - ny * r * 0.9); g.quadraticCurveTo(x + 1.6, y, x + nx * r * 0.5 - 1, y + ny * r * 0.5); g.stroke(); }
  }
  g.lineWidth = 0.6; // fios soltos, em posições fixas
  for (let n = 0; n < (F > 0.3 ? 30 : 0); n++) {
    const [x, y, r] = spine[(n * 5) % 13], v = ((n * 37) % 17) / 17 * 1.5 - 0.85;
    g.strokeStyle = n % 2 ? C.dark : C.belly; g.globalAlpha = 0.4; g.beginPath();
    g.moveTo(x + nx * r * v, y + ny * r * v); g.lineTo(x + nx * r * v - 2.2, y + ny * r * v + 0.9); g.stroke();
  }
  g.globalAlpha = 1;
  g.restore();

  leg(p.hx, p.hy + 2, p.bnx, p.bny, p.thigh, 1, false);
  leg(p.cx + 0.5, p.cy + 2, p.fnx, p.fny, 3.4 * T, -1, false);
  if (p.tf) tail();

  // Pescoço, peitoral e cabeça
  limb(p.cx, p.cy, p.cr * 0.8, p.hdx - 1, p.hdy + 2, 5.4 * (B.bare ? 0.75 : 1), C.body);
  if (B.mane) for (let i = 0; i < 9; i++) { const a = -0.5 + i * 0.5; tuft((p.cx + p.hdx) / 2 + Math.cos(a) * 5.5, (p.cy + p.hdy) / 2 + 2 + Math.sin(a) * 5, a + 0.2, 4.2, 4.4, i > 4 ? C.body : C.belly); }
  if (C.bib) {
    const bx = (p.cx + p.hdx) / 2 + 2.4, by = (p.cy + p.hdy) / 2 + 3.4;
    oval(bx, by, 3.4, 4.6, C.belly);
    for (const [x, y, a] of [[-1.8, 2.6, 2], [0.2, 3.4, 1.5], [2, 2.4, 1]]) tuft(bx + x, by + y, a, 4.2, 3.2, C.belly);
  }
  g.save(); g.translate(p.hdx, p.hdy); g.rotate(p.ha); g.scale(B.head, B.head);
  const ear = (x, far) => {
    g.save(); g.translate(x, -4.8); g.rotate((far ? -1 : 1) * p.ear * 0.9 + (far ? -0.14 : 0.18)); g.scale(B.ear, B.ear * (1 - p.ear * 0.35) * (B.fold ? 0.62 : 1));
    g.fillStyle = point || (C.patch && far ? C.patch[0] : C.body); g.beginPath(); g.moveTo(-4, 1.5); g.lineTo(0, -7.8); g.lineTo(4, 1.5); g.fill();
    g.fillStyle = '#eaa9a2'; g.beginPath(); g.moveTo(-2, 0.8); g.lineTo(0.1, -5); g.lineTo(2.3, 0.8); g.fill();
    if (B.fold) { g.fillStyle = C.dark; g.beginPath(); g.moveTo(-4, 0.4); g.lineTo(0, -7.8); g.lineTo(4, 0.4); g.lineTo(far ? -2 : 2.6, 2.6); g.fill(); }
    if (B.lynx) tuft(0, -6.6, far ? -1.8 : -1.35, 2.2, 1.8, C.dark);
    tuft(-1.4, 1, -1.4, 4, 1.6, C.belly); tuft(0.6, 1, -1.7, 3.2, 1.6, C.belly); g.restore();
  };
  ear(-4.6, true); ear(5, false);
  oval(-0.2, 0.7, 9.6, 8, C.dark);
  const hc = point ? C.body : C.body;
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const a = s > 0 ? k * 0.36 - 0.05 : Math.PI - k * 0.36 + 0.05;
    tuft(Math.cos(a) * 7, 0.8 + Math.sin(a) * 5.4, a + s * 0.25, 5.4 - Math.abs(k - 1.5) * 0.7, 3.6, k > 1 && !point ? C.belly : hc);
  }
  const face = () => { g.beginPath(); g.ellipse(0.2, 0, 8.9, 7.5, 0, 0, 7); };
  g.fillStyle = hc; face(); g.fill();
  g.save(); face(); g.clip();
  if (point) dot(1.6, 2.2, 6.2, point);
  if (C.patch) { dot(-5, -4, 5, C.patch[0]); dot(8, -5, 4, C.patch[1]); }
  if (B.bare) { g.strokeStyle = C.dark; g.lineWidth = 0.6; for (const y of [-6, -4.6]) { g.beginPath(); g.moveTo(-2, y); g.quadraticCurveTo(1.4, y + 0.9, 4.6, y); g.stroke(); } }
  if (C.stripes || C.spots) {
    g.fillStyle = C.dark;
    for (const [x, h] of [[-1.6, 3.2], [1, 4.2], [3.6, 3.2]]) { g.beginPath(); g.moveTo(x - 0.8, -8); g.lineTo(x + 0.8, -8); g.lineTo(x, -8 + h + 1.2); g.fill(); }
    for (const y of [0, 2.3]) { g.beginPath(); g.moveTo(-9.5, y - 0.7); g.lineTo(-9.5, y + 0.8); g.lineTo(-5.6, y); g.fill(); g.beginPath(); g.moveTo(9.6, y - 0.7); g.lineTo(9.6, y + 0.8); g.lineTo(8, y); g.fill(); }
  }
  g.restore();
  g.translate(0, -B.flat); // focinho achatado sobe
  if (!point) { oval(0.2, 4.1, 3, 2.5, C.belly); oval(3.2, 4.1, 3, 2.5, C.belly); oval(1.7, 6, 2.2, 1.8, C.belly); }
  // Olhos
  const dim = C.body === '#3d3b46' ? '#a09cad' : C.line;
  for (const ex of [-2.5, 5.3]) {
    const ey = -0.9 + B.flat * 0.7, o = Math.min(p.eye, 1.35);
    if (p.dizzy > 0.5) { // olhos em espiral
      oval(ex, ey, 3.2, 3.3, C.line); oval(ex, ey, 2.8, 2.9, '#fffdf4'); g.strokeStyle = '#2a2430'; g.lineWidth = 0.75; g.beginPath();
      for (let a = 0; a < 11; a += 0.4) g.lineTo(ex + Math.cos(a + (p.twirl || 0)) * a * 0.22, ey + Math.sin(a + (p.twirl || 0)) * a * 0.22);
      g.stroke(); continue;
    }
    if (o < 0.3) {
      g.strokeStyle = dim; g.lineWidth = 0.9; g.beginPath();
      if (p.mouth > 0.4) g.arc(ex, ey + 1, 1.9, Math.PI * 1.1, Math.PI * 1.9); else g.arc(ex, ey - 0.6, 1.9, Math.PI * 0.1, Math.PI * 0.9);
      g.stroke(); continue;
    }
    const w = 2.3 + (o > 1 ? 0.3 : 0), h = 2.7 * o, sx = look[0] * 0.7;
    oval(ex, ey, w + 0.45, h + 0.45, C.line === '#0e0d13' ? '#17151d' : C.line); oval(ex, ey, w, h, ex > 0 && C.eye2 ? C.eye2 : C.eye);
    oval(ex + sx, ey + 0.1, o > 1.1 ? 1.5 : 0.85, Math.min(h * 0.85, 2.1), '#15121a'); dot(ex + sx - 0.7, ey - h * 0.4, 0.65, '#ffffff');
  }
  g.fillStyle = point ? '#2c1d16' : '#dd7a82'; g.beginPath(); g.moveTo(0.4, 2.3); g.lineTo(3, 2.3); g.lineTo(1.7, 3.8); g.fill();
  if (p.mouth > 0.8) { oval(1.7, 5.4, 1.5, 1.5, '#8e2f3b'); oval(1.7, 6, 1, 0.8, '#f08a93'); } else {
    g.strokeStyle = point ? '#1d120d' : C.bib || C.stripes ? '#8a5a3c' : C.line; g.lineWidth = 0.6; g.beginPath(); g.arc(0.5, 4, 1.2, 0.1, Math.PI * 0.85); g.stroke(); g.beginPath(); g.arc(2.9, 4, 1.2, Math.PI * 0.15, Math.PI * 0.9 + 0.1); g.stroke();
  }
  const headM = g.getTransform();
  g.restore();

  pixelize(catCv, C.line, to);
  if (B.bare) return to.canvas;
  const w = to;
  w.setTransform(headM); w.strokeStyle = C.line === '#0e0d13' ? '#d9d6e2' : C.line === '#4b4652' ? '#9a95a2' : '#fff6e6'; w.globalAlpha = 0.75; w.lineWidth = 0.45; // bigodes
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { w.beginPath(); w.moveTo(1.7 + s * 4.6, 4 + k); w.lineTo(1.7 + s * 12.5, 3.6 + k * 2.6); w.stroke(); }
  w.globalAlpha = 1; w.setTransform(1, 0, 0, 1, 0, 0);
  return w.canvas;
}

// ---- Objetos ----
const RED = '#d64545';
function sprite(w, h, line, draw) { const cv = makeCanvas(w, h); let key; cv.draw = (...a) => { const k = a.join(); if (k === key) return cv.c; key = k; cv.g.setTransform(1, 0, 0, 1, 0, 0); cv.g.clearRect(0, 0, w, h); draw(cv.g, ...a); if (line) pixelize(cv, line); return cv.c; }; return cv; }
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const yarnSp = sprite(20, 20, '#5e1f3d', (g, a) => {
  g.translate(10, 10); circ(g, 0, 0, 7.5, '#d9578f'); g.rotate(a); g.strokeStyle = '#f39bc0'; g.lineWidth = 1.3;
  for (const k of [-4, 0, 4]) { g.beginPath(); g.ellipse(k * 0.6, 0, 2.5 + Math.abs(k) * 0.3, 7, 0.5, 0, 7); g.stroke(); }
});
const fishSp = sprite(26, 18, '#1f3f57', (g, a) => {
  g.translate(13, 9); g.rotate(a); g.fillStyle = '#6fb3d6'; g.beginPath(); g.ellipse(2, 0, 7.5, 4.2, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(-4, 0); g.lineTo(-11, -4.5); g.lineTo(-11, 4.5); g.fill();
  g.fillStyle = '#cfe9f4'; g.beginPath(); g.ellipse(2.5, 1.8, 5.5, 1.8, 0, 0, 7); g.fill(); g.fillStyle = '#14222c'; g.fillRect(5.5, -2, 1.6, 1.6);
});
const mugSp = sprite(24, 24, '#2c3a52', (g, a) => {
  g.translate(12, 12); g.rotate(a); g.strokeStyle = '#4f7fc0'; g.lineWidth = 2; g.beginPath(); g.arc(5, 0, 3.6, -1.5, 1.5); g.stroke();
  g.fillStyle = '#5c8fd4'; g.fillRect(-6, -6, 11, 13); g.fillStyle = '#7b4a2a'; g.fillRect(-5, -6, 9, 2); g.fillStyle = '#ffffff'; circ(g, -2, 1, 1.5, '#fff'); circ(g, 1, 1, 1.5, '#fff'); g.fillRect(-3, 1, 5, 2); g.fillRect(-2, 3, 3, 1);
});
const plantSp = sprite(24, 34, '#3b2216', (g, a) => {
  g.translate(12, 27); g.rotate(a);
  for (const [x, t, l, c] of [[-2, -2.3, 14, '#3f9b4e'], [2, -0.85, 14, '#3f9b4e'], [-1, -1.95, 17, '#58bb62'], [1, -1.2, 17, '#58bb62'], [0, -1.57, 19, '#6fd077']]) {
    const dx = Math.cos(t), dy = Math.sin(t); g.fillStyle = c; g.beginPath(); g.moveTo(x - dy * 2, -4 + dx * 2); g.lineTo(x + dx * l, -4 + dy * l); g.lineTo(x + dy * 2, -4 - dx * 2); g.fill();
  }
  g.fillStyle = '#d9773f'; g.beginPath(); g.moveTo(-5.5, -3); g.lineTo(5.5, -3); g.lineTo(4, 6); g.lineTo(-4, 6); g.fill(); g.fillStyle = '#ef9157'; g.fillRect(-6.5, -5, 13, 3);
});
const ballSp = sprite(16, 16, '#1d4a3a', (g, a) => { // bolinha de borracha com faixa
  g.translate(8, 8); circ(g, 0, 0, 5.6, '#2fb37c'); g.save(); g.beginPath(); g.arc(0, 0, 5.6, 0, 7); g.clip(); g.rotate(a);
  g.fillStyle = '#f7e08a'; g.fillRect(-6, -1.5, 12, 3); g.restore(); circ(g, -2, -2.6, 1.1, '#d9ffe9');
});
const ratSp = sprite(34, 18, '#33303c', (g, dir, k) => { // ratinho de corda: k = giro da chave e das patinhas
  g.translate(17, 17); g.scale(dir, 1); g.strokeStyle = '#e59aa5'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-8, -4); g.quadraticCurveTo(-13, -8 + k, -15, -3); g.stroke();
  g.fillStyle = '#9aa0ae'; g.beginPath(); g.moveTo(11, -3); g.quadraticCurveTo(4, -12, -4, -10.5); g.quadraticCurveTo(-10, -9, -9, -2); g.lineTo(9, -2); g.fill();
  circ(g, 2.5, -10, 2.4, '#e8b1ba'); circ(g, 11, -3.4, 1.2, '#e0667a'); circ(g, 6.5, -5.6, 1, '#17151d');
  circ(g, -5, -1.6, 1.5, '#4a4655'); circ(g, 5, -1.6, 1.5, '#4a4655');
  g.fillStyle = '#e8c04a'; g.fillRect(-4.5, -13, 1.2, 3); g.fillRect(-6.4 + k * 0.6, -15, 5 - k * 1.2, 2.4);
});
const featherSp = sprite(44, 28, '#5a2440', (g, a) => {
  g.translate(22, 5); g.rotate(a);
  for (const [t, l, c] of [[0.42, 15, '#4aa3df'], [-0.42, 15, '#f2b33d'], [0, 19, '#ef5d8f']]) { g.save(); g.rotate(t); g.fillStyle = c; g.beginPath(); g.ellipse(0, l / 2, 2.3, l / 2, 0, 0, 7); g.fill(); g.restore(); }
  circ(g, 0, 0.5, 1.7, '#8a5a3c');
});
const boxSp = sprite(40, 32, '#4a2f1a', (g) => { // caixinha de brinquedos
  circ(g, 12, 11, 5, '#2fb37c'); circ(g, 11, 9.5, 1, '#d9ffe9'); circ(g, 25, 10, 5.6, '#d9578f'); g.strokeStyle = '#f39bc0'; g.lineWidth = 1.1; g.beginPath(); g.ellipse(25, 10, 2.4, 5, 0.5, 0, 7); g.stroke();
  g.strokeStyle = '#8a5a3c'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(18, 16); g.lineTo(20, 3); g.stroke(); circ(g, 20, 3, 1.8, '#f2b33d');
  g.fillStyle = '#c98f55'; g.fillRect(5, 14, 30, 17); g.fillStyle = '#b07842'; g.fillRect(5, 14, 30, 3); g.fillStyle = '#dda768'; g.beginPath(); g.moveTo(5, 14); g.lineTo(1, 18); g.lineTo(5, 20); g.fill(); g.beginPath(); g.moveTo(35, 14); g.lineTo(39, 18); g.lineTo(35, 20); g.fill();
  g.fillStyle = '#6b4325'; for (const [x, y, q] of [[20, 25, 2.6], [16.6, 22, 1.2], [19, 20.4, 1.2], [21.6, 20.4, 1.2], [24, 22, 1.2]]) circ(g, x, y, q, '#6b4325');
});
const handSp = sprite(14, 14, '#2b2b33', (g) => {
  g.fillStyle = '#ffffff'; for (const [x, y] of [[3.2, 4], [5.6, 2.2], [8, 2.2], [10.2, 3.6]]) { g.beginPath(); g.roundRect(x - 0.9, y, 1.9, 7, 0.9); g.fill(); }
  g.beginPath(); g.roundRect(2.4, 6.5, 9, 5.5, 2.4); g.fill(); g.beginPath(); g.ellipse(2.2, 8, 1.2, 2.2, -0.6, 0, 7); g.fill();
});
const starSp = sprite(11, 11, '#8a5a10', (g) => { g.translate(5.5, 5.7); g.fillStyle = '#ffd93b'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.9 : 4.6, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = '#fff3b0'; g.fillRect(-1, -2, 1, 2); });
const burstSp = (word) => sprite(168, 104, '#3a1420', (g) => { // balão de impacto
  g.translate(84, 52);
  for (const [k, c] of [[1, '#e5383b'], [0.86, '#ffb703'], [0.7, '#fff3b0']]) {
    g.fillStyle = c; g.beginPath();
    for (let i = 0; i < 28; i++) { const r = (i % 2 ? 0.72 : 0.9 + ((i * 7) % 5) * 0.025) * k, a = (i * Math.PI) / 14; g.lineTo(Math.cos(a) * 82 * r, Math.sin(a) * 50 * r); } g.fill();
  }
  g.rotate(-0.1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `900 ${word.length > 5 ? 27 : 33}px "Arial Black", Impact, sans-serif`;
  g.lineWidth = 7; g.strokeStyle = '#3a1420'; g.strokeText(word, 0, 2); g.fillStyle = '#e5383b'; g.fillText(word, 0, 2);
});
const ORN = ['#e04848', '#f0c03c', '#4a90e0', '#c060d0', '#f08a3c', '#48c0b0'];
const ornSps = ORN.map((c) => sprite(12, 12, '#33202a', (g) => { g.fillStyle = '#e8d8a0'; g.fillRect(5, 1, 2, 2); circ(g, 6, 6.5, 3.6, c); circ(g, 5, 5.3, 1, '#ffffff'); }));
const heartSp = sprite(11, 10, '#7a2038', (g) => { circ(g, 3.6, 3.6, 2.3, '#f2637e'); circ(g, 7.4, 3.6, 2.3, '#f2637e'); g.fillStyle = '#f2637e'; g.beginPath(); g.moveTo(1.5, 4.6); g.lineTo(9.5, 4.6); g.lineTo(5.5, 9); g.fill(); });
const zSp = sprite(9, 9, '#3a4a78', (g) => { g.fillStyle = '#eef3ff'; g.fillRect(2, 1, 5, 1); g.fillRect(5, 2, 1, 1); g.fillRect(4, 3, 1, 1); g.fillRect(3, 4, 1, 1); g.fillRect(2, 5, 1, 1); g.fillRect(2, 6, 5, 1); });
const laserSp = sprite(9, 9, null, (g) => { circ(g, 4.5, 4.5, 4, 'rgba(255,40,40,.35)'); circ(g, 4.5, 4.5, 2, '#ff2a2a'); g.fillStyle = '#ffd0d0'; g.fillRect(4, 4, 1, 1); });

// Árvore: base do tronco em (TX, TY); andares onde o gato pisa; encaixes dos enfeites.
const TW = 112, TH = 150, TX = 56, TY = 146;
const TIERS = [{ y: -38, w: 30 }, { y: -68, w: 23 }, { y: -96, w: 15 }];
const SLOTS = [[-30, -24], [-11, -21], [10, -23], [29, -25], [-22, -52], [0, -50], [21, -53], [-13, -82], [12, -81], [0, -107]];
const treeSp = sprite(TW, TH, '#14301f', (g) => {
  g.translate(TX, TY); g.fillStyle = '#7a4b2a'; g.fillRect(-4, -18, 8, 18); g.fillStyle = '#a8423c'; g.fillRect(-10, -8, 20, 8); g.fillStyle = '#e0b84c'; g.fillRect(-10, -8, 20, 2);
  const layer = (top, bot, w, c, d) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, top); g.lineTo(w, bot); for (let x = w; x > -w; x -= 8) { g.lineTo(x - 4, bot + 5); g.lineTo(Math.max(x - 8, -w), bot); } g.fill();
    g.fillStyle = d; g.beginPath(); g.moveTo(0, top + 5); g.lineTo(w * 0.8, bot - 1); g.lineTo(w * 0.25, bot + 1); g.fill();
  };
  layer(-74, -18, 43, '#2f7d46', '#276a3b'); layer(-102, -47, 33, '#37904f', '#2d7a43'); layer(-128, -76, 23, '#41a35b', '#358b4c');
  g.strokeStyle = '#f2d67a'; g.lineWidth = 1.4;
  for (const [y, w] of [[-34, 30], [-62, 22], [-90, 14]]) { g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + 12, w, y - 3); g.stroke(); }
  g.fillStyle = '#ffd84a'; g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.4 : 8, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, -130 + Math.sin(a) * r); } g.fill();
});
const giftSp = sprite(54, 22, '#2e2433', (g) => {
  g.fillStyle = '#4a86d0'; g.fillRect(3, 8, 17, 13); g.fillStyle = '#f4e3a0'; g.fillRect(10, 8, 3, 13); circ(g, 9, 6, 2, '#f4e3a0'); circ(g, 14, 6, 2, '#f4e3a0');
  g.fillStyle = RED; g.fillRect(33, 4, 15, 17); g.fillStyle = '#ffffff'; g.fillRect(33, 10, 15, 3); g.fillRect(39, 4, 3, 17);
});
