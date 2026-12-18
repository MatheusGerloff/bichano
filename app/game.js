'use strict';
const stage = document.getElementById('stage'), G = stage.getContext('2d');
let world = null, surf = new Map(), settings = {
  cats: [{ id: 1, breed: 'comum', coat: 'laranja' }], size: 2, sound: true, toss: true, toon: true, tree: false, treeFront: false,
  box: 'off', boxX: 0.93, toys: [], tidy: 0, eco: false,
};
let dpr = 1, K = 2, KP = 2, dt = 0, now = 0, cursor = { x: -999, y: -999 }, laserOn = false, worldDirty = true;
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

// Todos os gatos vivem na mesma página. `cat` é sempre o gato da vez: use(c) troca, e o resto do código cuida de um só.
const newCat = (id) => ({
  id, brain: null, shakeLog: [], lastVel: [0, 0], shakePrev: null, B: BREED0, coat: 'laranja', voice: 1, el: null, g: null, sig: '', drawAt: 0,
  x: 300, y: 0, vx: 0, vy: 0, key: null, sx: 0, sw: 0, face: 1, mode: 'air', aim: null, skip: null, fallFrom: 0,
  cur: { ...POSES.fall }, goal: 'fall', rate: 10, ph: 0, look: [0, 0], blink: 3, task: '', act: '', pet: 0,
  rot: 0, sq: { x: 1, y: 1, vx: 0, vy: 0 }, toss: null, landed: 0,
});
let cats = [newCat(1)], cat = cats[0];
function use(c) { if (c) { cat = c; Sound.voice(c.voice); } }
// Gatos que saíram por uma borda (até o programa confirmar) e gatos chegando de outro monitor.
const left = new Set(), arrivals = new Map();
const door = (side) => !!(settings.doors && settings.doors[side < 0 ? 'l' : 'r']);
function syncCats(list) { // acrescenta, atualiza ou retira gatos conforme as configurações
  list = list.filter((o) => !left.has(o.id));
  for (const c of cats) if (!list.some((o) => o.id === c.id)) { if (drag === c) drag = null; if (c.el) c.el.remove(); }
  const old = cats;
  cats = list.map((o) => old.find((q) => q.id === o.id) || newCat(o.id));
  list.forEach((o, i) => {
    const c = cats[i];
    c.coat = o.coat; c.B = breedOf(o.breed, o.kitten); c.kitten = !!o.kitten; c.mood = o.mood || CATALOG.moods[(o.id - 1) % CATALOG.moods.length][0]; c.drawAt = 0;
    c.voice = (o.kitten ? 1.45 : 1) * (1 + (((o.id * 7) % 5) - 2) * 0.06);
    if (world && !old.includes(c)) { if (arrivals.has(c.id)) arrive(c); else { c.x = rnd(0.15, 0.85) * world.W; c.y = world.top; use(c); fallOff(); } }
  });
  use(cats[0]);
}
// Chega pela borda: andando, caindo ou ainda voando do arremesso.
function arrive(c) {
  const m = arrivals.get(c.id), inward = m.from === 'l' ? 1 : -1;
  arrivals.delete(c.id); use(c);
  c.x = m.from === 'l' ? 14 * K : world.W - 14 * K; c.y = clamp(m.y, world.top + 40 * K, world.floor); c.face = inward;
  if (m.toss) { launch(Math.abs(m.vx) * inward, m.vy); return; }
  if (m.walk) {
    attach(surf.get('floor')); c.x = m.from === 'l' ? 12 * K : world.W - 12 * K;
    return start('chega', (function* () { yield* walkTo(c.x + inward * rnd(80, 240) * (K / 2)); yield* act('sit', 1.2); })());
  }
  fallOff(Math.abs(m.vx) * inward, m.vy);
}
// Sai pela borda para o monitor vizinho.
function leave(side, o = {}) {
  const c = cat;
  api.leave({ id: c.id, side, y: c.y, vx: o.vx ?? c.vx, vy: o.vy ?? c.vy, toss: !!(o.toss ?? c.toss), walk: !!o.walk });
  left.add(c.id);
  if (drag === c) drag = null;
  if (c.el) c.el.remove();
  cats = cats.filter((q) => q !== c);
}
let bodies = [], parts = [], tree = null;

// ---------- Brinquedos e partículas ----------
const R = { ball: 5.6, rat: 5, yarn: 7.5, fish: 4, mug: 7, plant: 6, orn: 3.6 };
const FRAGILE = { mug: ['#5c8fd4', '#4f7fc0', '#ffffff', '#7b4a2a'], plant: ['#d9773f', '#ef9157', '#5a3a24', '#58bb62'] };
const fragile = () => bodies.find((b) => FRAGILE[b.type] && !b.held && b.key && canReach(b.key));
function spawn(type, x, y, extra) {
  const b = { type, x, y, vx: 0, vy: 0, a: 0, key: null, sx: 0, held: false, born: now, ...extra };
  bodies.push(b);
  return b;
}
const body = (t) => bodies.find((b) => b.type === t && !b.held);
const drop = (b) => { bodies = bodies.filter((o) => o !== b); };
function puff(kind, x, y, n = 1) {
  for (let i = 0; i < n; i++) parts.push({ kind, x: x + rnd(-8, 8), y, vx: rnd(-14, 14), vy: rnd(-46, -26), t: 0, life: rnd(1, 1.6) });
}
function shatter(b) {
  Sound.crash(); drop(b);
  for (let i = 0; i < 14; i++) {
    parts.push({ kind: 'shard', c: pick(FRAGILE[b.type]), x: b.x, y: b.y, vx: rnd(-170, 170), vy: rnd(-300, -60), t: 0, life: rnd(0.8, 1.6) });
  }
}
// Leva junto quem está sobre a superfície s (menos quando só a borda esquerda foi redimensionada).
function carry(o, s) {
  const dx = s.x - o.sx, resizedLeft = Math.abs(s.w - o.sw) > 1 && Math.abs(s.x + s.w - o.sx - o.sw) < 1;
  if (!resizedLeft) o.x += dx;
  o.sx = s.x; o.sw = s.w;
  return dx;
}
function stepBody(b) {
  if (b.held) return;
  const r = R[b.type] * K, bouncy = ['yarn', 'orn', 'ball'].includes(b.type);
  if (b.key) {
    const s = surf.get(b.key);
    if (s) { carry(b, s); b.y = s.y - r; }
    if (b.type === 'rat') stepRat(b);
    if (!segAt(s, b.x, 2)) { b.key = null; b.vy = 0; } else {
      b.x += b.vx * dt;
      b.vx *= Math.exp(-dt * (FRAGILE[b.type] ? 7 : b.type === 'fish' ? 6 : b.type === 'rat' ? (b.wind > 0 ? 0 : 7) : 0.9));
      if (Math.abs(b.vx) < 4) b.vx = 0;
      if (bouncy) b.a += (b.vx * dt) / r;
    }
  } else {
    const y0 = b.y + r;
    b.vy += PHYS.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt * 0.02;
    const s = b.vy > 0 && landing(b.x, y0, b.y + r);
    if (s) {
      const hitV = b.vy;
      b.y = s.y - r;
      if (FRAGILE[b.type] && hitV > 420) return shatter(b);
      if (hitV > 160 && bouncy) {
        b.vy = -hitV * (b.type === 'ball' ? 0.74 : b.type === 'yarn' ? 0.45 : 0.35);
        if (b.type === 'ball') Sound.tap();
        if (b.type === 'orn') Sound.jingle();
      } else {
        b.vy = 0; b.key = s.key; b.sx = s.x; b.sw = s.w;
        if (!bouncy) b.a = 0;
        Sound.tap();
      }
    }
  }
  const side = b.x < r ? -1 : b.x > world.W - r ? 1 : 0;
  if (side && door(side) && Math.sign(b.vx) === side && Math.abs(b.vx) > 25) return sendToy(b, side); // rola para o monitor vizinho
  if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * 0.6; } else if (b.x > world.W - r) { b.x = world.W - r; b.vx = -Math.abs(b.vx) * 0.6; }
}
// Brinquedo que sai por uma borda com monitor do outro lado: some aqui e aparece lá.
function sendToy(b, side) {
  api.leave({ toy: { type: b.type, c: b.c, wind: b.wind || 0, a: b.a }, side, y: b.y, vx: b.vx, vy: b.vy });
  drop(b);
}
function toyArrives(m) {
  const t = m.toy || {};
  if (!world || !R[t.type]) return;
  const r = R[t.type] * K + 2;
  spawn(t.type, m.from === 'l' ? r : world.W - r, clamp(m.y, world.top + 20 * K, world.floor - r), { c: t.c, a: t.a || 0, wind: +t.wind || 0, vx: clamp(+m.vx || 0, -1400, 1400), vy: clamp(+m.vy || 0, -1400, 1400), used: now });
  schedule();
}
function landing(x, y0, y1, only, skip) {
  let best = null;
  for (const s of surf.values()) {
    if ((only && s.key !== only) || s.key === skip) continue;
    if (y0 <= s.y + 3 && y1 >= s.y && segAt(s, x, 3) && (!best || s.y < best.y)) best = s;
  }
  return best || (y1 >= world.floor ? surf.get('floor') : null);
}

// ---------- Árvore ----------
function newTree(x) { return { x: x ?? world.W * 0.72, a: 0, va: 0, fallen: 0, orn: SLOTS.map((_, i) => ({ c: i % ORN.length, on: true })) }; }
const lift = () => Math.max(0, Math.abs(Math.sin(tree.a)) - 0.27) * 53; // caída, repousa sobre o chão
const treePos = (lx, ly) => [
  tree.x + (lx * Math.cos(tree.a) - ly * Math.sin(tree.a)) * K,
  world.floor + (lx * Math.sin(tree.a) + ly * Math.cos(tree.a) - lift()) * K,
];
// Por padrão a árvore e os enfeites ficam atrás das janelas (opção treeFront: por cima). O gato só usa a árvore à vista.
const behind = (x, y) => !settings.treeFront && covered(world.wins.length, x, y);
const treeFree = () => {
  const l = tree.x - 30 * K, r = tree.x + 30 * K, t = world.floor - 110 * K;
  return settings.treeFront || !world.wins.some((w) => w.x < r && w.x + w.w > l && w.y < world.floor - 2 && w.y + w.h > t);
};
const onTree = () => cat.mode === 'ground' && String(cat.key).startsWith('tree');
function treeSurfaces() {
  if (!tree || tree.fallen || !treeFree()) return;
  TIERS.forEach((t, i) => {
    const [x, y] = treePos(0, t.y), hw = t.w * K;
    surf.set('tree' + i, { key: 'tree' + i, kind: 'tree', x: x - hw, w: hw * 2, y, segs: [[x - hw, x + hw]] });
  });
}
// Centro da bolinha pendurada, balançando no ganchinho.
const ornPos = (i) => { const [x, y] = SLOTS[i], a = tree.orn[i].sw || 0; return treePos(x + Math.sin(a) * 5.5, y - 5.5 + Math.cos(a) * 5.5); };
function unhang(i, vx = rnd(-120, 120)) {
  if (!tree.orn[i].on) return;
  tree.orn[i].on = false;
  const [x, y] = ornPos(i);
  spawn('orn', x, Math.min(y, world.floor - 12), { c: tree.orn[i].c, vx, vy: -80 });
  Sound.jingle();
}
function stepTree() {
  if (!tree) return;
  tree.x = clamp(tree.x, 46 * K, Math.max(world.W - 46 * K, 46 * K));
  if (!tree.fallen) {
    const load = cats.reduce((n, c) => n + (c.mode === 'ground' && String(c.key).startsWith('tree') ? ((c.x - tree.x) / K) * 0.02 : 0), 0);
    tree.va += (-tree.a * 26 - tree.va * 1.1 + load) * dt;
    tree.a += tree.va * dt;
    if (Math.abs(tree.va) > 1 && Math.random() < dt * 2) unhang(Math.floor(rnd(0, SLOTS.length)));
    const kick = (tree.va - (tree.pva || 0)) * 1.2; tree.pva = tree.va;
    for (const o of tree.orn) { // pêndulo: balança com as patadas e com a árvore
      if (!o.on || (!o.vs && !o.sw && !kick)) continue;
      o.vs = (o.vs || 0) - kick + (-(o.sw || 0) * 38 - (o.vs || 0) * 1.6) * dt; o.sw = clamp((o.sw || 0) + o.vs * dt, -1.3, 1.3);
      if (Math.abs(o.sw) < 0.004 && Math.abs(o.vs) < 0.02) o.sw = o.vs = 0;
    }
    if (Math.abs(tree.a) > 0.27) { tree.fallen = Math.sign(tree.a); tree.va = tree.fallen * 0.5; }
  } else if (Math.abs(tree.a) < 1.42 || tree.va * tree.fallen < 0) {
    tree.va += tree.fallen * 7 * dt;
    tree.a += tree.va * dt;
    if (Math.abs(tree.a) >= 1.42) {
      const hard = Math.abs(tree.va) > 0.8;
      tree.a = 1.42 * tree.fallen;
      tree.va = hard ? -tree.va * 0.25 : 0;
      if (hard) { Sound.thud(1.6); SLOTS.forEach((_, i) => { if (Math.random() < 0.75) unhang(i, rnd(-260, 260)); }); }
    }
  }
}
function raiseTree() { tree.fallen = 0; tree.a = 0.12; tree.va = 0; Sound.jingle(); }

// ---------- Corpo do gato ----------
const H = () => 32 * K;
const S = () => surf.get(cat.key);
const dirTo = (x) => Math.sign(x - cat.x) || cat.face;
function start(name, gen) { cat.task = name; cat.brain = gen; cat.purr = false; }
function pose(n, rate = 10) { cat.goal = n; cat.rate = rate; }
function fallOff(vx = 0, vy = 0) {
  cat.mode = 'air'; cat.key = null; cat.aim = null; cat.skip = null; cat.toss = null; cat.vx = vx; cat.vy = vy; cat.fallFrom = cat.y;
  start('fall', falling());
}
function attach(s) {
  cat.mode = 'ground'; cat.key = s.key; cat.sx = s.x; cat.sw = s.w; cat.y = s.y;
  cat.vx = cat.vy = 0; cat.aim = cat.toss = null; cat.shakeLog = [];
}
function stepCat() {
  if (cat.mode === 'ground') {
    const s = S();
    if (!s) return fallOff();
    if (Math.abs(s.x - cat.sx) + Math.abs(s.y - cat.y) > 400) return fallOff(); // a janela "teleportou" (encaixe, atalho)
    const dx = carry(cat, s);
    cat.y = s.y;
    cat.x = clamp(cat.x, 12 * K, world.W - 12 * K);
    if (!segAt(s, cat.x, 5)) fallOff(clamp(dx / Math.max(dt, 0.008), -300, 300));
  } else if (cat.mode === 'climb') stepClimb();
  else if (cat.mode === 'perch') stepPerch();
  else if (cat.toss) stepToss();
  else if (cat.mode === 'air') {
    const y0 = cat.y, t = cat.aim && surf.get(cat.aim.key);
    if (t && cat.vy > 0) { // corrige um pouco se o alvo se mexeu
      const left = (-cat.vy + Math.sqrt(Math.max(cat.vy ** 2 + 2 * PHYS.g * (t.y - cat.y), 0))) / PHYS.g;
      if (left > 0.02) cat.vx += clamp((cat.aim.x + t.x - cat.aim.sx - cat.x) / left - cat.vx, -900 * dt, 900 * dt);
    }
    cat.vy = Math.min(cat.vy + PHYS.g * dt, 1900);
    cat.x += cat.vx * dt; cat.y += cat.vy * dt;
    if (cat.x < 12 * K || cat.x > world.W - 12 * K) { cat.x = clamp(cat.x, 12 * K, world.W - 12 * K); cat.vx *= -0.4; }
    if (cat.vy > 0) {
      const only = t && cat.y <= t.y + 8 ? t.key : null, s = landing(cat.x, y0, cat.y, only, cat.skip);
      if (s) {
        const hitV = cat.vy;
        attach(s);
        Sound.thud(clamp(hitV / 1500, 0.15, 1));
        if (s.kind === 'tree') tree.va += clamp((cat.x - tree.x) / K, -20, 20) * 0.012 + cat.face * 0.18;
      }
    }
  }
}
// Sacudir a janela: conta inversões bruscas de direção.
function watchShake() {
  const s = S();
  if (cat.mode !== 'ground' || !s || s.kind !== 'win') { cat.shakePrev = null; return; }
  if (cat.shakePrev && cat.shakePrev.key === s.key) {
    const d = Math.max((world.t - cat.shakePrev.t) / 1000, 0.008), v = [(s.x - cat.shakePrev.x) / d, (s.y - cat.shakePrev.y) / d];
    for (const k of [0, 1]) {
      if (Math.abs(v[k]) <= 350) continue;
      if (v[k] * cat.lastVel[k] < 0) cat.shakeLog.push(now);
      cat.lastVel[k] = v[k];
    }
    cat.shakeLog = cat.shakeLog.filter((t) => now - t < 1.1);
    if (cat.shakeLog.length >= 6) {
      Sound.meow(1.35, 0.4);
      fallOff(clamp(v[0] * 0.5, -700, 700) || rnd(-300, 300), -480);
    } else if (cat.shakeLog.length >= 2 && cat.task !== 'grip') start('grip', grip());
  }
  cat.shakePrev = { key: s.key, x: s.x, y: s.y, t: world.t };
}

// ---------- Ações (geradores: cada yield é um quadro) ----------
function* wait(t) { while (t > 0) { t -= dt; yield; } }
function* act(p, t, rate) { pose(p, rate); yield* wait(t); }
function* falling() {
  pose('fall', 14);
  if (Math.random() < 0.35) Sound.meow(1.3, 0.35);
  while (cat.mode === 'air') yield;
  const h = cat.y - cat.fallFrom;
  yield* act('land', 0.3, 22);
  if (h > 350) { yield* act('sit', 0.5); yield* act('groom', 1.8); }
}
function* grip() {
  pose('grip', 24); Sound.scratch();
  let calm = 0;
  while (calm < 0.7) { calm = cat.shakeLog.length && now - cat.shakeLog.at(-1) < 0.3 ? 0 : calm + dt; yield; }
  cat.shakeLog = [];
  yield* act('stand', 0.4); Sound.meow(0.85, 0.5); yield* act('sit', 1.5);
}
function advance(d, run, fast = 1) { // um passo na direção d, com as patas no ritmo
  const st = Math.min(Math.abs(d), (run ? 230 : 62) * (K / 2) * dt * fast);
  cat.face = Math.sign(d); cat.x += st * cat.face;
  cat.ph += st / K / cat.B.scale / (run ? RUN_LEN : WALK_LEN);
  pose(run ? 'run' : 'walk', 26);
}
function* walkTo(x, run) {
  const key = cat.key, off0 = S() ? S().x : 0; // o destino acompanha a janela
  let prev = NaN, stuck = 0;
  for (;;) {
    const s = S(), seg = segAt(s, cat.x, 6);
    if (!seg || cat.key !== key) return false;
    const d = clamp(clamp(x + s.x - off0, seg[0], seg[1]), REACH.min, REACH.max) - cat.x;
    if (Math.abs(d) < 2) { pose('stand'); return true; }
    stuck = Math.abs(cat.x - prev) < 0.01 ? stuck + dt : 0; prev = cat.x;
    if (stuck > 0.3) { pose('stand'); return false; } // algo o impede de avançar: desiste
    advance(d, run);
    yield;
  }
}
function* jumpTo(key, lx) {
  const t = surf.get(key);
  if (!t) return false;
  cat.face = dirTo(lx);
  yield* act('crouch', rnd(0.28, 0.5), 14);
  const tt = surf.get(key);
  if (!tt || cat.mode !== 'ground') return false;
  lx += tt.x - t.x;
  const y0 = cat.y, top = Math.min(y0, tt.y) - 20 - Math.abs(lx - cat.x) * 0.12;
  cat.vy = -Math.sqrt(2 * PHYS.g * (y0 - top));
  cat.vx = (lx - cat.x) / (-cat.vy / PHYS.g + Math.sqrt((2 * (tt.y - top)) / PHYS.g));
  cat.skip = tt.y > y0 + 12 ? cat.key : null;
  cat.aim = { key, x: lx, sx: tt.x }; cat.mode = 'air'; cat.key = null; cat.fallFrom = y0;
  pose('jump', 20);
  while (cat.mode === 'air') { if (cat.vy > 250) pose('fall', 10); yield; }
  yield* act('land', 0.2, 24);
  return true;
}
// Vai até (key, x), replanejando a cada salto.
function* travel(key, x, run) {
  for (let i = 0; i < 14; i++) {
    const s = surf.get(key);
    if (!s || cat.mode !== 'ground') return false;
    const gx = x === undefined ? undefined : clamp(x, s.x, s.x + s.w);
    const want = gx === undefined ? undefined : segAt(s, gx, 6);
    if (cat.key === key && (!want || want === segAt(S(), cat.x, 6))) return gx === undefined ? true : yield* walkTo(gx, run);
    const r = reachable(surf, cat.key, cat.x).filter((n) => n.s.key === key && n.first && (!want || n.seg === want)).sort((a, b) => a.cost - b.cost)[0];
    if (!r || !(yield* walkTo(r.first.tx, run))) return false;
    yield* jumpTo(r.first.key, r.first.lx);
  }
  return false;
}
const canReach = (key) => key && (cat.key === key || reachable(surf, cat.key, cat.x).some((n) => n.s.key === key));

function* nap(until) {
  yield* act('loaf', 2, 5);
  pose('sleep', 3);
  let z = 1;
  while (!until()) {
    z -= dt;
    if (z < 0) { z = 2.2; puff('z', cat.x + cat.face * 12 * K, cat.y - 18 * K); }
    yield;
  }
  yield* act('loaf', 0.8, 4);
  if (Math.random() < 0.5) yield* act('yawn', 1.1, 7);
  yield* act('stretch', 1.5, 6);
}
function* explore() {
  const opts = reachable(surf, cat.key, cat.x).filter((n) => n.s.key !== cat.key && n.s.kind !== 'tree');
  if (!opts.length) return;
  const w = opts.filter((o) => o.s.kind === 'win'), n = w.length && Math.random() < 0.6 ? pick(w) : pick(opts), [a, b] = inset(n.seg);
  yield* travel(n.s.key, rnd(a, b));
  yield* act('sit', rnd(1, 3));
}
function* stroll(run) {
  const seg = segAt(S(), cat.x, 6);
  if (!seg) return;
  const [a, b] = inset(seg);
  yield* walkTo(clamp(cat.x + rnd(120, run ? 700 : 420) * pick([-1, 1]), a, b), run);
  yield* act('stand', 0.5);
}
// Brinca com a bolinha (ou novelo, ou enfeite caído). Rápida: corre junto, colado nela, e empurra com a pata
// quando alcança. No ar: corre por baixo de olho nela e só dá o tapa quando ela chega perto. Devagar: agacha e dá o bote.
function* playYarn(type = 'yarn') {
  let hits = 0, cool = 0;
  const end = now + rnd(14, 24);
  while (now < end && hits < 8) {
    const y = claim(freeToy(type));
    if (!y || cat.mode !== 'ground') return;
    const seg = segAt(S(), cat.x, 6);
    if (!seg) return;
    cool -= dt;
    const reach = 24 * K * cat.B.scale, dx = y.x - cat.x;
    if (!y.key) { // no ar
      const above = cat.y - y.y, gx = clamp(y.x + y.vx * 0.2, ...inset(seg)), d = gx - cat.x;
      if (cool <= 0 && y.vy > -80 && Math.abs(dx) < reach && above > 4 * K && above < 42 * K * cat.B.scale) {
        cat.face = dirTo(y.x); cool = 0.5;
        yield* act('bat', 0.12, 36);
        if (bodies.includes(y) && !y.held && Math.abs(y.x - cat.x) < reach * 1.2 && cat.y - y.y < 48 * K) { y.vx = cat.face * rnd(150, 320); y.vy = -rnd(220, 420); y.used = now; Sound.tap(); hits++; }
        continue;
      }
      if (Math.abs(d) > 6 * K) advance(d, Math.abs(d) > 40 * K);
      else { cat.face = dirTo(y.x); pose({ ...POSES.crouch, hdy: -15, ha: -0.3 - clamp(above / (150 * K), 0, 0.4), eye: 1.3 }, 14); }
      yield; continue;
    }
    if (y.key !== cat.key) { // foi parar em outro lugar
      if (!canReach(y.key) || !(yield* travel(y.key, y.x - (Math.sign(y.vx) || Math.sign(dx) || 1) * 20 * K, true))) return;
      continue;
    }
    if (Math.abs(y.vx) > 35 * K) { // rolando rápido: corre colado nela
      const dir = Math.sign(y.vx), gx = clamp(y.x - dir * 14 * K * cat.B.scale, ...inset(seg)), d = gx - cat.x;
      if (cool <= 0 && Math.sign(dx) === dir && Math.abs(dx) < reach) { // alcançou: patada para a frente sem parar de correr
        cool = rnd(0.4, 0.8);
        for (let t = 0; t < 0.15; t += dt) { if (Math.abs(y.x - cat.x) > 10 * K) advance(dir * 40 * K, true, clamp((Math.abs(y.vx) * 1.15) / (115 * K), 1, 1.9)); pose({ ...runPose(cat.ph), fnx: 21, fny: -3, ffx: 16, ffy: -1.5, ear: 0.5, eye: 1.25 }, 40); yield; }
        if (bodies.includes(y) && !y.held && y.key && Math.abs(y.x - cat.x) < reach * 1.2) {
          y.vx = dir * clamp(Math.abs(y.vx) + rnd(40, 150), 0, 520); y.used = now; Sound.tap(); hits++;
          if (Math.random() < 0.3) { y.key = null; y.vy = -rnd(120, 260); } // quica
        }
        continue;
      }
      if (Math.sign(dx) !== dir) { // vem na direção dele: agacha de frente e rebate quando chegar, sem dar meia-volta
        cat.face = dirTo(y.x);
        if (cool <= 0 && Math.abs(dx) < reach * 0.8) {
          cool = 0.6; yield* act('batlow', 0.1, 34);
          if (bodies.includes(y) && !y.held && Math.abs(y.x - cat.x) < reach) { y.vx = cat.face * rnd(150, 360); y.used = now; Sound.tap(); hits++; }
          continue;
        }
        pose({ ...POSES.crouch, ear: 0.4, eye: 1.3 }, 20); cat.look = [cat.face, 0];
        yield; continue;
      }
      if (Math.sign(d) === dir && Math.abs(d) > 1) advance(d, true, clamp((Math.abs(y.vx) * 1.1 + Math.abs(d) * 1.6) / (115 * K), 1, 2.2)); // dispara para alcançar e acompanhar
      else if (Math.abs(d) > 1 && seg[0] + 2 < cat.x && cat.x < seg[1] - 2) advance(dir * Math.abs(y.vx) * dt * 0.85, true); // perto demais: só segura o passo, nunca volta de ré
      else { cat.face = dir; pose({ ...POSES.crouch, ear: 0.4 }, 20); } // encostou na borda: espera ela voltar
      cat.look = [1, 0];
      yield; continue;
    }
    if (Math.abs(dx) > 30 * K) { if (!(yield* walkTo(y.x - Math.sign(dx) * 22 * K, true))) return; continue; } // devagar: chega perto
    cat.face = dirTo(y.x);
    yield* act('crouch', rnd(0.3, 0.9), 14);
    if (!bodies.includes(y) || !y.key || Math.abs(y.vx) > 35 * K) continue; // saiu correndo enquanto mirava
    yield* act('batlow', 0.1, 34);
    if (Math.abs(y.x - cat.x) < 34 * K && !y.held) {
      y.vx = cat.face * rnd(170, 420); y.used = now; hits++;
      if (y.key && Math.random() < 0.5) { y.key = null; y.vy = -rnd(150, 420); }
      Sound.tap();
    }
    cat.face = dirTo(y.x); yield* act({ ...POSES.crouch, eye: 1.3 }, 0.3, 16); // acompanha com os olhos
  }
  yield* act('sit', 2);
}
const freeFish = () => bodies.find((b) => b.type === 'fish' && !b.held && !((b.no || {})[cat.id] > now) && (!b.by || b.by === cat || b.by.task !== 'fish' || !cats.includes(b.by)));
function* eatFish() {
  const f = freeFish();
  if (!f) return;
  f.by = cat; // um peixe, um gato
  for (let t = 0; !f.key && t < 3; t += dt) { cat.face = dirTo(f.x); pose('sit'); yield; }
  if (!f.key || !(yield* travel(f.key, f.x + (f.x > cat.x ? -1 : 1) * 17 * K, true))) { f.no = { ...f.no, [cat.id]: now + 15 }; return; }
  cat.face = dirTo(f.x);
  for (let i = 0; i < 5; i++) {
    if (!bodies.includes(f) || f.held || Math.abs(f.x - cat.x) > 30 * K) return;
    yield* act('eat', 0.35, 16); Sound.crunch();
    yield* act({ ...POSES.eat, hdy: -11 }, 0.25, 16);
  }
  drop(f);
  puff('heart', cat.x + cat.face * 12 * K, cat.y - 30 * K, 3);
  yield* act('groom', 2.5); Sound.meow(1.05); yield* act('happy', 1.5);
}
function* huntLaser() { // persegue o laser ou a pena da varinha
  const tired = now + rnd(15, 40) * (isKitten() ? 1.6 : 1) * ({ brincalhao: 2, dorminhoco: 0.4, timido: 0.6 }[cat.mood] || 1);
  while (luring()) {
    if (now > tired) { cat.bored = now + rnd(10, 25); yield* act('sit', 0.6); return yield* act('groom', 1.5, 9); } // cansou
    const q = lure(), goal = clamp(q.x + spot() * 0.6, REACH.min, REACH.max);
    let best = null; // superfície logo abaixo do alvo
    for (const s of surf.values()) if (s.y >= q.y - 20 && segAt(s, q.x, 10) && (!best || s.y < best.y)) best = s;
    const far = Math.abs(goal - cat.x) > 24 * K;
    if (best && best.key !== cat.key && canReach(best.key)) yield* travel(best.key, goal, true);
    else if (best && best.key === cat.key && far) {
      const seg = segAt(best, cat.x, 6), d = seg ? clamp(goal, ...inset(seg)) - cat.x : 0;
      if (Math.abs(d) < 4) pose('crouch'); else advance(d, true);
    } else if (!far && Math.abs(q.y - cat.y) < 45 * K) {
      cat.face = dirTo(q.x);
      yield* act('crouch', rnd(0.15, 0.5), 16);
      yield* act(q.y < cat.y - 14 * K ? 'bat' : 'batlow', 0.22, 34);
      swat();
    } else if (!far && wandOn && cat.y - q.y < 130 * K && Math.random() < dt * 1.6) yield* leap();
    else { pose(wandOn ? 'sit' : 'crouch'); cat.face = dirTo(q.x); }
    yield;
  }
}
function swat() { // acertou a pena: ela voa para o lado
  if (!wandOn || Math.hypot(feather.x - cat.x, feather.y - cat.y + 18 * K) > 34 * K) return;
  feather.vx += cat.face * rnd(400, 900); feather.vy -= rnd(200, 500); feather.hits = (feather.hits || 0) + 1; Sound.tap();
}
function* leap() { // salto para cima, de patas esticadas
  yield* act('crouch', 0.22, 20);
  if (cat.mode !== 'ground') return;
  const h = clamp(cat.y - feather.y + 4 * K, 20 * K, 110 * K), v = Math.sqrt(2 * PHYS.g * h);
  cat.vy = -v; cat.vx = clamp((feather.x - cat.x) / (v / PHYS.g), -260, 260);
  cat.mode = 'air'; cat.key = cat.aim = cat.skip = null; cat.fallFrom = cat.y;
  let hit = false;
  while (cat.mode === 'air') {
    pose(Math.abs(cat.vy) < 420 ? { ...POSES.jump, fnx: 13, fny: -33, ffx: 10, ffy: -30, rot: -0.35 } : cat.vy < 0 ? 'jump' : 'fall', 22);
    if (!hit && Math.abs(cat.vy) < 420) { hit = true; swat(); }
    yield;
  }
  yield* act('land', 0.25, 22);
}
function* pushMug() {
  const m = fragile();
  if (!m) return;
  const seg = segAt(surf.get(m.key), m.x, 4);
  if (!seg) return;
  const dir = m.x - seg[0] < seg[1] - m.x ? -1 : 1; // empurra para a beirada mais perto
  if (!(yield* travel(m.key, m.x - dir * 22 * K))) return;
  for (let i = 0; i < 9; i++) {
    if (!bodies.includes(m) || !m.key || m.key !== cat.key || !(yield* walkTo(m.x - dir * 22 * K))) break;
    cat.face = dir;
    yield* act('sit', rnd(0.4, 1.3));
    yield* act('bat', 0.14, 30);
    m.vx = dir * rnd(220, 420); Sound.tap();
    yield* act('sit', 0.4);
    if (cat.key === 'floor' && i > 2) return;
  }
  yield* act('sit', 2.5);
}
function* climbTree() {
  if (!tree || tree.fallen) return;
  if (!(yield* travel('tree' + (Math.random() < 0.65 ? 2 : 1), tree.x + rnd(-8, 8) * K, true))) return;
  for (let i = 0; i < 3 && onTree(); i++) {
    yield* act('sit', rnd(0.6, 1.8));
    if (!onTree()) return;
    const near = SLOTS.map((_, k) => k).filter((k) => {
      const [x, y] = ornPos(k);
      return tree.orn[k].on && Math.abs(x - cat.x) < 34 * K && y > cat.y - 34 * K && y < cat.y + 10 * K;
    });
    if (!near.length) continue;
    const k = pick(near), side = -dirTo(ornPos(k)[0]);
    cat.face = -side;
    for (let n = 0; n < 3 && onTree() && tree.orn[k].on; n++) { // patadas mirando, a bolinha balança
      yield* act(aimPaw(POSES.sit, ...toLocal(...ornPos(k)), 1.05), 0.18, 40); knock(k, side); yield* act('sit', rnd(0.25, 0.5), 14);
    }
    if (onTree() && tree.orn[k].on) unhang(k, cat.face * rnd(40, 160));
    yield* act('sit', 0.5);
  }
  if (Math.random() < 0.55) { // balança no ritmo até derrubar
    pose('grip', 16);
    for (let t = 0; onTree() && t < 8; t += dt) {
      tree.va += Math.sign(tree.va || 1) * 1.7 * dt;
      if (Math.random() < dt * 2) Sound.scratch();
      yield;
    }
  } else yield* act('loaf', rnd(4, 10));
}
// ---------- Arranhar a lateral das janelas ----------
let marks = [];
const covered = (i, x, y) => world.wins.slice(0, i).some((o) => x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h);
const edgeX = (w, side) => (side < 0 ? w.x : w.x + w.w);
function scratchSpots() {
  const out = [], ok = new Set(reachable(surf, cat.key, cat.x).map((n) => n.seg));
  world.wins.forEach((w, i) => {
    for (const side of [-1, 1]) {
      const ex = edgeX(w, side), x = ex + side * 16 * K;
      if (x < 24 * K || x > world.W - 24 * K) continue;
      for (const s of surf.values()) {
        const seg = segAt(s, x);
        if (s.key === w.id || s.kind === 'tree' || !seg || !ok.has(seg) || w.y > s.y - 42 * K || w.y + w.h < s.y - 22 * K || covered(i, ex - side * 4, s.y - 28 * K)) continue;
        out.push({ id: w.id, side, key: s.key, x });
      }
    }
  });
  return out;
}
function* scratchWindow(spot) {
  const o = spot || scratchSpots().sort((a, b) => Math.abs(a.x - cat.x) - Math.abs(b.x - cat.x)).slice(0, 3).sort(() => Math.random() - 0.5)[0];
  if (!o || !(yield* travel(o.key, o.x))) return;
  cat.face = -o.side;
  yield* act('sit', 0.4);
  yield* act('scratch', 0.35, 12);
  for (let i = 0, n = Math.floor(rnd(7, 13)); i < n; i++) {
    const w = world.wins.find((q) => q.id === o.id);
    if (!w || Math.abs(edgeX(w, o.side) + o.side * 16 * K - cat.x) > 8 * K) break; // a janela saiu do lugar
    const up = i % 2;
    yield* act({ ...POSES.scratch, fny: up ? -31 : -22, ffy: up ? -21 : -30, hdy: up ? -31.5 : -30.5 }, 0.17, 24);
    Sound.scratch();
    if (i % 2) {
      marks.push({ id: o.id, side: o.side, dy: cat.y - rnd(24, 34) * K - w.y, dx: rnd(1, 4) * K, len: rnd(8, 14) * K, t: now });
      marks = marks.slice(-24);
    }
  }
  yield* act('sit', 1.2);
}
// Anda atrás do mouse, para perto dele e deita esperando.
function* follow(secs) {
  let still = 0;
  for (let t = 0; t < secs; t += dt) {
    const seg = segAt(S(), cat.x, 6);
    if (!seg) return;
    const gap = cursor.x + spot() - cat.x, d = Math.abs(gap) > 30 * K ? clamp(cursor.x + spot() - Math.sign(gap) * 24 * K, ...inset(seg)) - cat.x : 0;
    if (Math.abs(d) > 3) { advance(d, Math.abs(d) > 200 * (K / 2)); still = 0; } else {
      cat.face = dirTo(cursor.x); still += dt;
      pose(still > 2.2 ? 'loaf' : still > 0.15 ? 'sit' : 'stand', 7);
    }
    yield;
  }
  yield* act('loaf', 2, 5);
}
function* petted() {
  pose(cat.goal === 'sleep' || cat.goal === 'loaf' ? { ...POSES.loaf, eye: 0, mouth: 0.6 } : 'happy', 8);
  let h = 0, long = 0;
  while (cat.pet > 0.05) {
    long += dt;
    if (long > 2.5 && cat.goal !== 'sprawl' && segAt(S(), cat.x - cat.face * 20 * K, 4)) pose('sprawl', 5); // se espicha todo
    h -= dt;
    if (h < 0) { h = 0.7; puff('heart', cat.x + cat.face * 6 * K, cat.y - 34 * K); }
    yield;
  }
  if (cat.goal === 'sprawl') yield* act('sprawl', 2.5, 5);
  yield* act('sit', 1.2);
}
function* idle() {
  if (cat.goal === 'walk' || cat.goal === 'run') pose('stand'); // chegou: para de mexer as patas
  const a = [[3, 'sit'], [2, 'groom'], [1.6, 'loaf'], [3, 'stroll'], [4.5, 'explore'], [0.9, 'nap'], [0.5, 'zoom'], [0.6, 'meow'], [0.7, 'stretch']];
  const y = freeToy('yarn'), ball = freeToy('ball'), rat = freeToy('rat'), seenToy = othersToy(), mate = ball && ball.key && friends().find((o) => o.key === ball.key && Math.abs(o.x - ball.x) < 400 * K);
  const seat = bodies.find((b) => ['yarn', 'ball'].includes(b.type) && b.key && !b.held && !b.vx && !busy(b) && canReach(b.key));
  if (door(-1) || door(1)) a.push([1.1, 'wander']);
  if (crowded() && Math.random() < 0.6) { cat.act = 'stroll'; yield* stroll(); return; } // não ficam empilhados
  if (ball && ball.key) a.push([3, 'ball']);
  if (rat && rat.wind > 0) a.push([5, 'rat']);
  if (seenToy) a.push([3.4, 'watchtoy'], ...(seenToy.type === 'rat' && seenToy.wind > 0 ? [[3, 'ambush']] : []));
  if (mate) a.push([2.2, 'pass']);
  if (seat) a.push([1, 'siton']);
  if (cats.length > 1) a.push([3.4, 'visit']);
  if (friends().length) a.push([isKitten() ? 2.2 : 0.6, 'tagalong']);
  if (climbSpots().length) a.push([1.6, 'climb']);
  a.push([isKitten() ? 0.6 : 0.15, 'tail'], [0.8, 'knead'], [0.6, 'yawn']);
  if (looseOrn()) a.push([3, 'orn']);
  if (tree && !tree.fallen && tree.orn.some((o, i) => o.on && SLOTS[i][1] > -60) && treeFree()) a.push([1.8, 'batorn']);
  if (surf.has('box') && canReach('box') && !cats.some((c) => c !== cat && c.key === 'box')) a.push([0.9, 'box']);
  if (fragile()) a.push([1.6, 'mug']);
  if (scratchSpots().length) a.push([2.6, 'scratch']);
  if (Math.abs(cursor.x - cat.x) < 900) a.push([3, 'follow']);
  if (y && y.key) a.push([3, 'yarn']);
  if (tree && !tree.fallen && canReach('tree0')) a.push([2.2, 'tree']);
  for (const x of a) x[0] *= moodWeight(x[1]); // cada um tem seu jeito
  let r = Math.random() * a.reduce((s, [w]) => s + w, 0), n = 'sit';
  for (const [w, k] of a) { r -= w; if (r <= 0) { n = k; break; } }
  if (onTree() && n !== 'loaf') n = 'explore'; // não mora na árvore
  cat.act = n;
  switch (n) {
    case 'groom':
      yield* act('sit', 0.6);
      for (let i = 0; i < 5; i++) { yield* act('groom', 0.45, 9); yield* act({ ...POSES.groom, hdy: -21.5, fny: -17.5 }, 0.35, 9); }
      break;
    case 'loaf': yield* act('loaf', rnd(5, 14), 5); break;
    case 'stroll': yield* stroll(); break;
    case 'explore': yield* explore(); break;
    case 'nap': { const t = now + rnd(20, 50); yield* nap(() => now > t); break; }
    case 'zoom': for (let i = 0; i < 4; i++) yield* stroll(true); break;
    case 'meow': yield* act('sit', 0.5); Sound.meow(); yield* act({ ...POSES.sit, mouth: 1 }, 0.5, 20); yield* act('sit', 1); break;
    case 'stretch': yield* act('stretch', 1.6, 6); yield* act('stand', 0.4); break;
    case 'mug': yield* pushMug(); break;
    case 'yarn': yield* playYarn(); break;
    case 'ball': yield* playYarn('ball'); break;
    case 'rat': yield* chaseRat(); break;
    case 'watchtoy': yield* watchToy(seenToy); break;
    case 'ambush': yield* ambushRat(seenToy); break;
    case 'pass': yield* passBall(ball, mate); break;
    case 'siton': yield* sitOnToy(seat); break;
    case 'visit': yield* visit(); break;
    case 'box': yield* boxNap(); break;
    case 'wander': yield* wander(); break;
    case 'tagalong': yield* tagAlong(pick(friends()), rnd(10, 25)); break;
    case 'climb': yield* climb(); break;
    case 'tail': yield* chaseTail(); break;
    case 'knead': yield* knead(); break;
    case 'yawn': yield* yawn(); break;
    case 'orn': yield* playYarn('orn'); break;
    case 'batorn': yield* batOrnament(); break;
    case 'tree': yield* climbTree(); break;
    case 'scratch': yield* scratchWindow(); break;
    case 'follow': yield* follow(rnd(8, 18)); break;
    default: yield* act('sit', rnd(2, 6));
  }
  yield* wait(0.2);
}
function* wander() { // vai conhecer o outro monitor
  const side = pick([-1, 1].filter(door));
  if (!side || !(yield* travel('floor', side < 0 ? 0 : world.W))) return;
  for (let t = 0; t < 6; t += dt) {
    if (!door(side) || cat.mode !== 'ground' || cat.key !== 'floor') return;
    advance(side * 40 * K, false);
    if (side < 0 ? cat.x <= 12 * K + 0.5 : cat.x >= world.W - 12 * K - 0.5) return leave(side, { walk: true, vx: 0, vy: 0, toss: false });
    yield;
  }
}
function* quietNap() {
  const o = reachable(surf, cat.key, cat.x).filter((n) => n.s.kind !== 'tree' && n.seg[1] - n.seg[0] > 30 * K).sort((a, b) => a.s.y - b.s.y)[0];
  if (o) yield* travel(o.s.key, (o.seg[0] + o.seg[1]) / 2);
  yield* nap(() => world.idle < 5);
  Sound.meow(1.1);
}
function* called() {
  Sound.meow(1.1);
  let b = surf.get('floor');
  for (const s of surf.values()) if (s.y >= cursor.y - 10 && s.y < b.y && segAt(s, cursor.x) && canReach(s.key)) b = s;
  yield* travel(b.key, cursor.x + spot(), true);
  Sound.meow();
  yield* act('happy', 3);
}

function urgent() {
  if (cat.mode !== 'ground') return;
  if (cat.pet > (cat.mood === 'timido' ? 0.8 : 0.5) && !['pet', 'grip', 'toss'].includes(cat.task)) return start('pet', petted());
  if (['fall', 'toss', 'grip', 'pet', 'fish', 'call'].includes(cat.task)) return;
  if (freeFish()) return start('fish', eatFish());
  if (luring() && !['laser', 'olha'].includes(cat.task) && !(cat.bored > now)) return lureMood();
  if (world.idle > 120 && !luring() && cat.task !== 'quiet') start('quiet', quietNap());
}

// ---------- Mouse: carinho e arrastar ----------
let drag = null, capturing = false, lastCur = { x: 0, y: 0 }, hist = [], moves = [];
const overCat = (c = cat) => Math.abs(cursor.x - c.x) < 20 * K * c.B.scale && cursor.y < c.y && cursor.y > c.y - 34 * K * c.B.scale;
// O clique vale para o que aparece na tela: testa os pixels do desenho de cada gato, do que está na frente para trás.
function catAt(x, y, grab) {
  const px = KP / catQ, ox = (OX * KP) / dpr, oy = (OY * KP) / dpr, R0 = Math.max(4, Math.round(5 * catQ)); // folga de uns 5 px em volta do desenho
  for (let el = catBox.lastElementChild; el; el = el.previousElementSibling) {
    const c = cats.find((q) => q.el === el);
    if (!c || !c.g || (grab && c.mode === 'splat') || now < (c.hideUntil || 0)) continue;
    if (Math.abs(x - c.x) > 45 * K * c.B.scale || y > c.y + 6 * K || y < c.y - 50 * K * c.B.scale) continue;
    const X = (Math.round(c.x * dpr) - Math.round(OX * KP)) / dpr, Y = (Math.round(c.y * dpr) - Math.round(OY * KP)) / dpr;
    const u = ox + (x - X - ox) / (c.face * c.sq.x), v = oy + (y - Y - oy) / c.sq.y;
    const cx = Math.round((u * dpr) / px), cy = Math.round((v * dpr) / px);
    const d = c.g.getImageData(cx - R0, cy - R0, 2 * R0 + 1, 2 * R0 + 1).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 100) return c;
  }
  return null;
}
// Carinho é mais generoso: perto do gato já vale.
const catUnder = () => catAt(cursor.x, cursor.y) || cats.findLast((c) => overCat(c));
function hit() {
  const { x, y } = cursor;
  if (overPanel()) return panel;
  if (y > world.floor) return null; // nunca roubar cliques da barra de tarefas
  const b = bodies.findLast((o) => !(o.type === 'orn' && behind(o.x, o.y)) && Math.hypot(o.x - x, o.y - y) < (R[o.type] + 4) * K);
  const c = settings.toss && catAt(x, y, true);
  if (b && (!c || Math.hypot(b.x - x, b.y - y) < R[b.type] * K)) return b; // brinquedo bem debaixo do cursor vence
  if (c) return c;
  if (overBox()) return box;
  if (tree && tree.fallen && tree.va === 0 && !behind(x, y)) {
    const [a, q] = treePos(0, -60);
    if (Math.abs(a - x) < 55 * K && Math.abs(q - y) < 34 * K) return tree;
  }
  return null;
}
function stepMouse() {
  const moved = Math.hypot(cursor.x - lastCur.x, cursor.y - lastCur.y), over = !drag && !luring() && moved < 60 && !overPanel() && catUnder();
  if (over) over.pet = Math.min(over.pet + moved / 160, 1.4);
  for (const c of cats) c.pet = Math.max(c.pet - dt * 0.55, 0);
  Sound.purr(cats.some((c) => c.pet > 0.35 || c.purr));
  lastCur = { ...cursor };
  if (drag) {
    hist.push([now, cursor.x, cursor.y]); hist = hist.filter((h) => now - h[0] < 0.09);
    if (drag.cur) { drag.x = cursor.x; drag.y = cursor.y + 30 * K * drag.B.scale; } else if (drag === box) { box.moved += moved; box.x = clamp(cursor.x, 24 * K, world.W - 24 * K); } else { drag.x = cursor.x; drag.y = cursor.y; }
  }
  wantMouse();
}
// Decide se esta camada pega o clique; chamada também assim que o mouse se mexe, sem esperar o próximo quadro.
let sentAt = 0;
function wantMouse() {
  const want = !!drag || !!hit();
  // Repete o pedido de vez em quando: se a janela e a página se desencontrarem (tela bloqueada, tela cheia), se acertam sozinhas.
  if (want !== capturing || (want && performance.now() - sentAt > 1000)) { capturing = want; sentAt = performance.now(); api.capture(want); document.body.style.cursor = want ? 'grab' : 'default'; }
}
addEventListener('mousemove', (e) => {
  cursor = { x: e.clientX, y: e.clientY };
  if (drag) { moves.push([e.timeStamp, e.clientX, e.clientY]); if (moves.length > 30) moves.shift(); schedule(); }
});
addEventListener('mousedown', (e) => {
  cursor = { x: e.clientX, y: e.clientY };
  let o = hit();
  if (!o) return closePanel();
  if (o === panel) {
    const b = e.target.closest && e.target.closest('[data-toy]');
    o = b && usePanel(b.dataset.toy); // já sai na mão: dá para arremessar direto da caixa
    schedule();
    if (!o) return;
  }
  if (o === tree) return raiseTree();
  drag = o; hist = []; moves = [[e.timeStamp, cursor.x, cursor.y]]; schedule(); // responde já, sem esperar o próximo quadro calmo
  if (o === box) { box.moved = 0; return; }
  if (o.cur) {
    use(o); if (o.el) catBox.append(o.el); // vem para a frente
    cat.mode = 'held'; cat.key = null; cat.toss = null; cat.pet = 0;
    start('held', (function* () { pose('held', 14); Sound.meow(1.2, 0.35); for (;;) yield; })());
  } else { o.held = true; o.key = null; }
});
function release(e) {
  if (!drag) return;
  // Velocidade pelos últimos 100 ms de movimento real do mouse; parou antes de soltar, não arremessa.
  const tUp = e ? e.timeStamp : performance.now(), lastM = moves.at(-1), firstM = moves.find((m) => lastM[0] - m[0] <= 100) || lastM;
  const still = tUp - lastM[0] > 90, t = Math.max((lastM[0] - firstM[0]) / 1000, 0.016);
  const o = drag;
  drag = null;
  if (o === box) {
    if (box.moved < 6) return openPanel(box.x, world.floor - 30 * K);
    settings.boxX = box.x / world.W; return api.save({ boxX: settings.boxX });
  }
  const top = o.cur ? 3400 : 1400, vx = still ? 0 : clamp((lastM[1] - firstM[1]) / t, -top, top), vy = still ? 0 : clamp((lastM[2] - firstM[2]) / t, -top, top);
  if (o.cur) {
    use(o);
    const side = cursor.x < 0 ? -1 : cursor.x > world.W ? 1 : 0; // soltou no outro monitor
    if (side && door(side)) return leave(side, { vx, vy, toss: Math.hypot(vx, vy) > 450 });
    cat.y = Math.min(cat.y, world.floor - 1); cat.x = clamp(cat.x, 14 * K, world.W - 14 * K);
    return Math.hypot(vx, vy) > 450 ? launch(vx, vy) : fallOff(vx * 0.6, vy * 0.6);
  }
  if (o.type === 'rat') { o.wind = 20; o.stun = 0; o.turn = 0; } // soltou: deu corda
  const edge = cursor.x < 0 ? -1 : cursor.x > world.W ? 1 : 0;
  if (edge && door(edge)) { o.held = false; o.y = clamp(cursor.y, world.top, world.floor - 10); o.vx = vx || edge * 200; o.vy = vy; return sendToy(o, edge); } // soltou no outro monitor
  o.used = now; o.held = false; o.x = cursor.x; o.y = Math.min(cursor.y, world.floor - R[o.type] * K - 1); o.vx = vx; o.vy = vy;
  if (o.type === 'orn' && tree && !tree.fallen && treeFree()) { // pendura de volta no encaixe livre mais perto
    let best = null;
    SLOTS.forEach((s, i) => {
      if (tree.orn[i].on) return;
      const [x, y] = treePos(...s), d = Math.hypot(x - o.x, y - o.y);
      if (d < 30 * K && (!best || d < best.d)) best = { d, i };
    });
    if (best) { tree.orn[best.i] = { c: o.c, on: true }; drop(o); Sound.jingle(); }
  }
}
addEventListener('mouseup', release);

// ---------- Desenho ----------
// Camadas, de trás para a frente: árvore, arranhões, gato, e a tela cheia (brinquedos e partículas),
// que só é tocada quando há algo nela. Gato parado atualiza apenas uma tela pequena.
const treeLayer = document.getElementById('tree'), marksLayer = document.getElementById('marks'), catBox = document.getElementById('catbox');
let dirty = [];
const place = (el, X, Y, extra = '') => { const t = `translate(${X / dpr}px,${Y / dpr}px)${extra}`; if (el.pos !== t) { el.pos = t; el.style.transform = t; } };
function blit(c, ox, oy, x, y) {
  const X = Math.round(x * dpr), Y = Math.round(y * dpr), w = c.width * KP, h = c.height * KP;
  dirty.push([X - ox * KP - 1, Y - oy * KP - 1, w + 2, h + 2]);
  G.drawImage(c, X - ox * KP, Y - oy * KP, w, h);
}
const treeImg = treeSp.draw(), giftImg = giftSp.draw(), ornImg = ornSps.map((s) => s.draw()), heartImg = heartSp.draw(), zImg = zSp.draw(), laserImg = laserSp.draw(), handImg = handSp.draw(), starImg = starSp.draw();
let treeSig = '';
function drawTree() {
  const X0 = tree ? Math.round(tree.x * dpr) - (TH + 12) * KP : 0, Y0 = Math.round(world.floor * dpr) - (TH + 12) * KP;
  const W = 2 * (TH + 12) * KP, HH = (TH + 12 + 24) * KP, holes = [];
  if (tree && !settings.treeFront) for (const w of world.wins) { // trechos tapados por janelas, em pixels desta camada
    const l = Math.floor(w.x * dpr) - X0 - 1, t = Math.floor(w.y * dpr) - Y0 - 1, r = Math.ceil((w.x + w.w) * dpr) - X0 + 1;
    const b = w.y + w.h > world.floor - 4 ? HH : Math.ceil((w.y + w.h) * dpr) - Y0 + 1; // encostou na barra de tarefas: tapa até o fim
    if (l < W && r > 0 && t < HH && b > 0) holes.push([Math.max(l, 0), Math.max(t, 0), Math.min(r, W), Math.min(b, HH)]);
  }
  const gone = holes.some(([l, t, r, b]) => l <= 0 && t <= 0 && r >= W && b >= HH);
  const sig = gone ? 'tapada' : tree ? [holes.join(), tree.a.toFixed(4), KP, dpr, tree.orn.map((o) => (o.on ? o.c + ':' + (o.sw || 0).toFixed(2) : '-')).join('')].join() : '';
  const rw = (TH + 12) * KP, rh = (TH + 12) * KP, below = 24 * KP;
  if (sig !== treeSig) {
    treeSig = sig;
    treeLayer.style.display = tree && !gone ? '' : 'none';
    if (tree && !gone) {
      if (treeLayer.width !== 2 * rw || treeLayer.height !== rh + below) {
        treeLayer.width = 2 * rw; treeLayer.height = rh + below;
        treeLayer.style.width = (2 * rw) / dpr + 'px'; treeLayer.style.height = (rh + below) / dpr + 'px';
      }
      const g = treeLayer.getContext('2d'), c = Math.cos(tree.a), s = Math.sin(tree.a), up = lift() * KP;
      g.imageSmoothingEnabled = false;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, treeLayer.width, treeLayer.height);
      g.setTransform(c, s, -s, c, rw, rh - up); g.drawImage(treeImg, -TX * KP, -TY * KP, TW * KP, TH * KP);
      g.setTransform(1, 0, 0, 1, 0, 0);
      tree.orn.forEach((o, i) => {
        if (!o.on) return;
        const [x, y] = SLOTS[i], hx = x, hy = y - 5.5; // ganchinho
        g.setTransform(c, s, -s, c, rw + (hx * c - hy * s) * KP, rh - up + (hx * s + hy * c) * KP); g.rotate(-(o.sw || 0));
        g.drawImage(ornImg[o.c], -6 * KP, -0.5 * KP, 12 * KP, 12 * KP);
      });
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(giftImg, rw - 27 * KP, rh - 21 * KP, 54 * KP, 22 * KP);
      for (const [l, t, r, b] of holes) g.clearRect(l, t, r - l, b - t);
    }
  }
  if (tree) place(treeLayer, Math.round(tree.x * dpr) - rw, Math.round(world.floor * dpr) - rh);
}
function drawBody(b) {
  if (b.type === 'orn') blit(ornImg[b.c], 6, 6, b.x, b.y);
  else if (b.type === 'fish') blit(fishSp.draw(b.a), 13, 9, b.x, b.y);
  else if (b.type === 'mug') blit(mugSp.draw(b.a), 12, 12, b.x, b.y);
  else if (b.type === 'plant') blit(plantSp.draw(b.a), 12, 27, b.x, b.y);
  else if (b.type === 'ball') blit(ballSp.draw(Math.round(b.a * 8) / 8), 8, 8, b.x, b.y);
  else if (b.type === 'rat') blit(ratSp.draw(b.dir < 0 ? -1 : 1, b.vx && b.key ? Math.floor(now * 12) % 2 : 0), 17, 12, b.x, b.y);
  else blit(yarnSp.draw(b.a), 10, 10, b.x, b.y);
}
function markSprite(m) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), t = Math.max(1, Math.round(KP / 2));
  const gap = Math.round(2.2 * KP), h = Math.round(m.len * dpr), w = gap * 3 + t * 2;
  c.width = w; c.height = h + 2 * KP + t; c.style.width = c.width / dpr + 'px'; c.style.height = c.height / dpr + 'px';
  for (let k = 0; k < 4; k++) {
    const x = k * gap, y = (k % 2) * 2 * KP, l = Math.round(h * (k % 3 ? 1 : 0.75));
    g.fillStyle = '#f4f1e6'; g.fillRect(x, y, t, l); g.fillStyle = '#55504a'; g.fillRect(x + t, y + t, Math.max(1, t >> 1), l);
  }
  return c;
}
function drawMarks() {
  if (marks.length) marks = marks.filter((m) => now - m.t < 600 && world.wins.some((w) => w.id === m.id));
  for (const m of marks) m.el ||= markSprite(m);
  if (marksLayer.childElementCount !== marks.length || marks.some((m) => !m.el.isConnected)) marksLayer.replaceChildren(...marks.map((m) => m.el));
  for (const m of marks) {
    const i = world.wins.findIndex((w) => w.id === m.id), w = world.wins[i], x = edgeX(w, m.side) - m.side * m.dx, y = w.y + m.dy;
    const hide = covered(i, x, y + m.len / 2) || y + m.len > w.y + w.h, o = hide ? '0' : clamp((600 - now + m.t) / 60, 0, 0.8).toFixed(2);
    if (m.op !== o) m.el.style.opacity = m.op = o;
    place(m.el, Math.round(x * dpr) - (m.side > 0 ? m.el.width : 0), Math.round(y * dpr));
  }
}
function placeCat(dy) {
  const flip = cat.face < 0 || cat.sq.x !== 1 || cat.sq.y !== 1 ? ` scale(${(cat.face * cat.sq.x).toFixed(3)},${cat.sq.y.toFixed(3)})` : '';
  place(cat.el, Math.round(cat.x * dpr) - Math.round(OX * KP), Math.round((cat.y + dy) * dpr) - Math.round(OY * KP), flip);
}
function drawCatLayer() { // a posição muda a cada quadro; o desenho, só no ritmo que a pose pede
  const px = KP / catQ, sig = [px, dpr, catQ].join(), t = now, g = cat.goal;
  if (cat.sig !== sig || !cat.el) {
    if (cat.el) cat.el.remove();
    const c = cat.el = document.createElement('canvas');
    cat.sig = sig; cat.drawAt = 0;
    c.className = 'cat'; c.width = catCv.w; c.height = catCv.h;
    c.style.width = (c.width * px) / dpr + 'px'; c.style.height = (c.height * px) / dpr + 'px';
    c.style.transformOrigin = `${(OX * KP) / dpr}px ${(OY * KP) / dpr}px`;
    cat.g = c.getContext('2d', { willReadFrequently: true });
    catBox.append(c);
  }
  const hid = now < (cat.hideUntil || 0); // sumiu na nuvem de poeira
  if (cat.hid !== hid) { cat.hid = hid; cat.el.style.visibility = hid ? 'hidden' : ''; }
  placeCat(g === 'grip' ? Math.sin(t * 60) * 0.8 : 0);
  if (now < cat.drawAt) return;
  cat.drawAt = now + drawEvery(cat) * 0.8;
  const p = { ...cat.cur }; // respiração e cauda por cima da pose
  if (!['walk', 'run', 'jump', 'fall', 'grip'].includes(g)) {
    const b = Math.sin(t * (g === 'sleep' ? 1.8 : 2.6)) * (g === 'sleep' ? 0.6 : 0.3);
    p.hr += b * 0.5; p.cr += b; p.hdy -= b * 0.5;
  }
  if (g !== 'sleep') { p.t3x += Math.sin(t * 1.7) * 1.6; p.t3y += Math.cos(t * 1.3) * 1.2; }
  if (g === 'held') { p.bnx += Math.sin(t * 5); p.t3x += Math.sin(t * 6) * 4; }
  if (cat.blink < 0.12 && p.eye > 0.3) p.eye = 0;
  p.rot += cat.rot * cat.face;
  if (g === 'dizzy') { p.hdx += Math.sin(t * 6) * 2.4; p.ha += Math.sin(t * 6) * 0.22; }
  p.twirl = t * 9;
  drawCat(p, cat.coat, cat.look, cat.B, cat.g);
}
// Corações e "Z" são elementos pequeninos, para não acender a tela cheia enquanto um gato dorme.
const puffsLayer = document.getElementById('puffs');
function drawPuff(q) {
  if (!q.el) {
    const im = q.kind === 'z' ? zImg : heartImg, c = q.el = document.createElement('canvas');
    c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
    c.style.width = (im.width * KP) / dpr + 'px'; c.style.height = (im.height * KP) / dpr + 'px';
    puffsLayer.append(c);
  }
  const o = clamp((q.life - q.t) * 3, 0, 1).toFixed(1);
  if (q.op !== o) q.el.style.opacity = q.op = o;
  place(q.el, Math.round(q.x * dpr) - 5 * KP, Math.round(q.y * dpr) - 5 * KP);
}
// A tela cheia dos brinquedos (uns 16 MB) só existe enquanto há algo nela.
let stageUsed = 0;
function fitStage(need) {
  if (need) stageUsed = now;
  const on = need || (stage.width > 1 && now - stageUsed < 4), w = on ? Math.round(innerWidth * dpr) : 1, h = on ? Math.round(innerHeight * dpr) : 1;
  if (stage.width === w && stage.height === h) return;
  stage.width = w; stage.height = h; stage.style.display = on ? '' : 'none'; G.imageSmoothingEnabled = false; dirty = [];
}
function render() {
  const main = cat, hand = !drag && !luring() && cats.some((c) => c.pet > 0.3 && overCat(c));
  for (const d of dirty) G.clearRect(...d);
  dirty = [];
  fitStage(bodies.length > 0 || hand || luring() || cats.some((c) => c.goal === 'dizzy') || parts.some((q) => !['crack', 'z', 'heart'].includes(q.kind)));
  drawMarks();
  drawTree();
  drawBox();
  for (const c of cats) { cat = c; drawCatLayer(); if (c.goal === 'dizzy') drawDizzy(); }
  cat = main;
  for (const b of bodies) if (b.type !== 'orn' || b.held || !behind(b.x, b.y)) drawBody(b);
  if (cracksLayer.firstChild) cleanLayer(cracksLayer);
  if (puffsLayer.firstChild) cleanLayer(puffsLayer);
  for (const q of parts) {
    if (!['shard', 'z', 'heart'].includes(q.kind)) drawFx(q);
    else if (q.kind === 'shard') {
      const X = Math.round(q.x * dpr), Y = Math.round(q.y * dpr), s = 2 * KP;
      G.fillStyle = q.c; G.fillRect(X, Y, s, s); dirty.push([X - 1, Y - 1, s + 2, s + 2]);
    } else {
      drawPuff(q);
    }
  }
  if (hand) blit(handImg, 7, 7, cursor.x + 7 * K, cursor.y + 7 * K + Math.sin(now * 12) * 2);
  if (wandOn && onScreen()) drawWand();
  if (laserOn && onScreen()) blit(laserImg, 4, 4, cursor.x, cursor.y);
}

// ---------- Laço principal ----------
function refreshSurfaces() { surf = buildSurfaces(world, H()); treeSurfaces(); stepBox(); }
function step(d) {
  dt = d; now += d;
  stepTree(); refreshSurfaces();
  const main = cat;
  if (worldDirty) { for (const c of cats) { use(c); watchShake(); } worldDirty = false; }
  for (const c of cats) { use(c); stepCat(); }
  use(main); stepWand(); tidyUp();
  for (const b of [...bodies]) stepBody(b);
  for (const q of parts) {
    q.t += d; q.x += q.vx * d;
    if (q.kind === 'shard' || q.kind === 'star') q.vy += 900 * d;
    q.y += q.vy * d;
    if ((q.kind === 'shard' || q.kind === 'star') && q.y > world.floor - 4) { q.y = world.floor - 4; q.vx = q.vy = 0; }
  }
  parts = parts.filter((q) => q.t < q.life);
  stepMouse(); stepPanel();
  for (const c of [...cats]) { use(c); think(d); }
  use(cats.includes(main) ? main : cats[0]);
}
function think(d) {
  urgent();
  if (['climb', 'hop', 'perch'].includes(cat.mode) && cat.brain !== cat.modeBrain) fallOff(); // outra ordem chegou: solta da parede ou das costas do amigo
  if (!cat.brain || cat.brain.next().done) start('idle', idle());
  stepElastic();
  const g = cat.goal, T = g === 'walk' ? walkPose(cat.ph) : g === 'run' ? runPose(cat.ph) : typeof g === 'string' ? POSES[g] : g;
  const k = 1 - Math.exp(-d * cat.rate);
  for (const n in T) cat.cur[n] += (T[n] - cat.cur[n]) * k;
  cat.blink -= d; if (cat.blink < 0) cat.blink = rnd(2, 6);
  cat.look = [clamp(((lure().x - cat.x) * cat.face) / 250, -1, 1), 0];
}
// Intervalo entre desenhos de um gato (s): fluido em movimento, econômico quando ele está parado.
function drawEvery(c) {
  const g = c.goal, e = settings.eco ? 1.6 : 1;
  if (!rel(c) || g === 'grip' || g === 'run' || c.rot || c.sq.x !== 1 || c.sq.y !== 1) return e / 30;
  if (g === 'walk' || g === 'scratch' || g === 'dizzy' || c.pet > 0 || typeof g === 'object') return e / 24;
  return g === 'sleep' ? e / 5 : e / (cats.length > 3 ? 8 : 10);
}
// Intervalo entre quadros (s): o do gato mais agitado, ou o da física.
function pace() {
  const fast = settings.eco ? 1 / 30 : 1 / 60;
  if (worldDirty || drag || wandOn || cats.some((c) => !rel(c) || c.goal === 'grip') || bodies.some((b) => !b.held && (!b.key || b.vx)) || (tree && (Math.abs(tree.va) > 0.02 || tree.orn.some((o) => o.on && (o.sw || o.vs))))) return fast;
  let t = laserOn || parts.some((q) => !['z', 'heart', 'crack'].includes(q.kind)) ? 1 / 30 : panel || parts.length ? 1 / 12 : 1;
  for (const c of cats) t = Math.min(t, drawEvery(c));
  return t;
}
let last = 0, timer = 0, queued = false, queuedAt = 0, noRaf = 0;
function schedule() {
  if (queued && performance.now() - queuedAt < 1000) return; // já há um quadro a caminho
  if (queued) noRaf = performance.now() + 10000; // o quadro pedido não veio (o Windows pausou o desenho): por um tempo, desenha sem esperar por ele
  queued = false;
  clearTimeout(timer);
  timer = setTimeout(() => { queued = true; queuedAt = performance.now(); if (document.hidden || performance.now() < noRaf) frame(performance.now()); else requestAnimationFrame(frame); }, Math.max(pace() * 1000 - 6, 0));
}
let errs = 0;
addEventListener('error', (e) => console.error('erro: ' + e.message + ' @' + e.lineno));
function frame(t) {
  queued = false;
  if (!world || world.hidden) { // escondido: para de vez até o mundo avisar
    Sound.purr(false); release(); closePanel();
    if (capturing) { capturing = false; api.capture(false); }
    return;
  }
  try {
    for (let d = Math.min((t - last) / 1000, 0.17); d > 0.0005; d -= 0.02) step(Math.min(d, 0.02));
    render();
  } catch (e) { if (errs++ < 20) console.error('quadro: ' + (e && e.stack)); } // um erro nunca pode parar os gatos
  last = t;
  schedule();
}
function resize() {
  dpr = devicePixelRatio || 1;
  stage.width = stage.height = 1; // apaga tudo; volta ao tamanho certo no próximo desenho
  KP = Math.max(1, Math.round(settings.size * dpr)); K = KP / dpr; dirty = []; marks = [];
  setCatQ(KP / Math.max(1, Math.round(KP / 2))); // pixels do gato mais finos que os dos objetos
}
addEventListener('resize', resize);
resize();

api.on('world', (w) => { // chegam só os campos que mudaram
  const first = !world;
  if (first && !(w.wins && w.icons && w.floor)) return;
  const wake = first || (world.hidden && w.hidden === false);
  world = { ...world, ...w };
  if (w.wins) worldDirty = true;
  if (w.cursor && !drag) cursor = w.cursor;
  if (w.doors && settings) settings.doors = w.doors;
  if (first) {
    refreshSurfaces();
    cats.forEach((c, i) => { use(c); cat.x = (w.W * (i + 1)) / (cats.length + 1); cat.y = w.top; fallOff(); });
    use(cats[0]);
    if (settings.tree && settings.primary !== false) tree = newTree();
    for (const c of cats) if (arrivals.has(c.id)) arrive(c);
    use(cats[0]);
  }
  if (wake) { last = performance.now(); capturing = false; api.capture(false); } // voltou a aparecer: começa sem capturar e reavalia
  if (w.cursor && !first && !world.hidden) wantMouse(); // pega o clique sem esperar o próximo quadro
  if (wake || w.wins || (queued && performance.now() - queuedAt > 1000)) schedule();
});
api.on('settings', (s) => {
  settings = s; Sound.set(s.sound); resize(); closePanel();
  for (const id of left) if (s.home && !s.home.includes(id)) left.delete(id); // o programa já sabe que ele saiu
  syncCats(s.home ? s.cats.filter((c) => s.home.includes(c.id)) : s.cats);
  if (!world) return;
  const own = s.tree && s.primary !== false;
  if (own && !tree) tree = newTree();
  if (!own && tree) { tree = null; bodies = bodies.filter((b) => b.type !== 'orn'); }
});
api.on('enter', (m) => { if (m.toy) return toyArrives(m); left.delete(m.id); arrivals.set(m.id, m); }); // chegou aqui (até de volta para a mesma tela)
api.on('cmd', ({ c, tool, id }) => {
  if (!world) return;
  if (c === 'tool') { setTool(tool); return schedule(); }
  if (c === 'box') { // atalho: guarda o laser ou a varinha; senão abre e fecha o painel
    if (laserOn || wandOn) { setTool(null); api.tool(null); } else if (panel) closePanel(); else openPanel(cursor.x, cursor.y);
    return schedule();
  }
  use(cats.find((o) => o.id === id) || (['toss', 'scratch'].includes(c) ? pick(cats) : cats[0]));
  const none = !cats.length; // monitor sem gatos: só os brinquedos funcionam
  const x = clamp((cats.length ? cat.x : cursor.x) + rnd(90, 220) * pick([-1, 1]), 40, world.W - 40), y = Math.max((cats.length ? cat.y : world.floor) - 260, world.top + 10);
  const free = !none && cat.mode === 'ground' && cat.task === 'idle';
  if (c === 'fish') spawn('fish', x, y);
  if (c === 'yarn') {
    bodies = bodies.filter((b) => b.type !== 'yarn');
    spawn('yarn', x, y, { vx: rnd(-120, 120) });
    if (free) start('yarn', playYarn());
  }
  if (c === 'ball' || c === 'rat') {
    makeToy(c, x, y, { vx: rnd(-160, 160) });
    const me = cat;
    for (const o of cats) if (o.mode === 'ground' && o.task === 'idle' && (c === 'rat' || o === me)) { use(o); start(c, c === 'rat' ? chaseRat() : playYarn('ball')); }
    use(me);
  }
  if (c === 'toss' && !none && cat.mode === 'ground') launch(pick([-1, 1]) * rnd(1900, 3000), -rnd(500, 1100));
  if (c === 'scratch' && !none && cat.mode === 'ground' && scratchSpots().length) start('scratch', scratchWindow());
  if (c === 'mug' || c === 'plant') {
    bodies = bodies.filter((b) => b.type !== c);
    const o = !none && cat.mode === 'ground' ? reachable(surf, cat.key, cat.x).filter((n) => n.s.kind === 'win' && n.seg[1] - n.seg[0] > 70 * K) : [];
    if (o.length) { const n = pick(o); spawn(c, pick([n.seg[0] + 30 * K, n.seg[1] - 30 * K]), n.s.y - 12 * K); } else spawn(c, x, cat.y - 12 * K);
    if (free && c === 'mug' && !none) start('mug', (function* () { yield* act('sit', 1); yield* pushMug(); })());
  }
  if (c === 'call') for (const o of id ? [cat] : cats) { use(o); if (o.mode === 'ground') start('call', called()); }
  use(cats[0]);
  if (c === 'clear') clearToys();
  schedule();
  if (c === 'fixtree' && tree) { bodies = bodies.filter((b) => b.type !== 'orn'); tree = newTree(tree.x); Sound.jingle(); }
});
requestAnimationFrame(frame);
api.ready();
