'use strict';
// Roda-gigante de Ano Novo: vai até a metade da tela, com cabines, luzes penduradas e um 2027 no meio.
// Medidas em unidades do desenho; "alto" = distância do chão. Ângulo 0 = embaixo, crescendo para a direita e para cima.
let wheel = null;
const CAB = { w: 38, floor: 44, base: 47 }; // cabine: largura, piso e fundo, contados a partir do eixo para baixo
const NUM = '2027';
const wopt = (k) => settings[k] ?? CATALOG.wheel.find((o) => o[0] === k)[3]; // ajuste escolhido, ou o padrão
const spinV = () => ({ slow: 0.09, fast: 0.27 }[wopt('wheelSpeed')] || 0.15);
const backTime = () => wopt('numBack') * 60 || Infinity;
const dense = () => ({ few: 0, many: 2 }[wopt('lightAmount')] ?? 1);
const isDeco = (t) => t === 'orn' || t === 'num';
let geo = { key: '', R: 90, hub: 144, N: 8, dw: 26, dh: 37, shelf: 60, HW: 150, HT: 245, lamps: [] };

function layout() {
  const key = [world.W, world.H, world.floor, K, wopt('wheelSize'), wopt('lightAmount')].join();
  if (key === geo.key) return;
  const U = (world.floor - world.H * ({ small: 0.62, big: 0.32 }[wopt('wheelSize')] || 0.5)) / K, R = Math.round(clamp(Math.min((U - CAB.base - 11) / 2, world.W / K / 2 - 66), 46, 260));
  const dw = Math.min((R - 19) / 2, 31), side = []; for (let x = R + 5; x <= R + 52; x += [10.5, 6.7, 4.8][dense()]) side.push(x);
  geo = { key, R, hub: R + CAB.base + 7, N: clamp(Math.floor((2 * Math.PI * R) / 66), 5, 12), dw, dh: dw * 1.45, shelf: Math.min(2 * dw + 14, R - 4), HW: R + 64, HT: 2 * R + CAB.base + 16 };
  geo.lamps = [...side.map((x) => -x).reverse(), ...side].map((x) => [x, garland(Math.abs(x))]);
  R_num();
}
const R_num = () => { R.num = geo.dh / 2; };
// Fio de luzes de cada lado: do pé da roda até o poste de fora, com barriga.
const garland = (x) => { const a = geo.R * 0.42, b = geo.R + 58, t = clamp((x - a) / (b - a), 0, 1); return 78 - 18 * t - Math.sin(t * Math.PI) * 20; };

const homeKey = () => [wopt('wheelPos'), wopt('wheelPos') === 'free' && settings.wheelX, world.W].join();
const wheelHome = () => world.W * ({ free: settings.wheelX ?? 0.72, left: 0.27, center: 0.5 }[wopt('wheelPos')] || 0.72);
function newWheel(x) {
  layout();
  return {
    x: x ?? wheelHome(), pos: homeKey(), a: rnd(0, 6.28), va: 0, until: now + 60, next: now + 150, call: 0, vis: true, clear: true,
    cab: Array.from({ length: geo.N }, () => ({ sw: 0, vs: 0 })),
    orn: geo.lamps.map((_, i) => ({ c: i % ORN.length, on: true })), num: [0, 1, 2, 3].map((c) => ({ c, on: true, sw: 0, vs: 0 })),
  };
}
const wy = (up) => world.floor - up * K;
const cabAng = (i) => Math.atan2(Math.sin(wheel.a + (i * 2 * Math.PI) / geo.N), Math.cos(wheel.a + (i * 2 * Math.PI) / geo.N));
const pivot = (i) => { const a = wheel.a + (i * 2 * Math.PI) / geo.N; return [wheel.x + Math.sin(a) * geo.R * K, wy(geo.hub - Math.cos(a) * geo.R)]; };
// Ponto da cabine i, que balança pendurada no eixo.
function cabPt(i, lx, ly) {
  const [x, y] = pivot(i), s = wheel.cab[i].sw, c = Math.cos(s), n = Math.sin(s);
  return [x + (lx * c - ly * n) * K, y + (lx * n + ly * c) * K];
}
const shelfUp = () => geo.hub - geo.dh / 2;
const numX = (i) => wheel.x + (i - 1.5) * geo.dw * K;
const numPos = (i) => { const o = wheel.num[i], h = geo.dh / 2; return [numX(i) + Math.sin(o.sw) * h * K, wy(shelfUp() + Math.cos(o.sw) * h)]; };
const ornPos = (i) => { const [x, up] = geo.lamps[i], a = wheel.orn[i].sw || 0; return [wheel.x + (x + Math.sin(a) * 4.5) * K, wy(up - Math.cos(a) * 4.5)]; };

// Por padrão a roda fica atrás das janelas (opção wheelFront: por cima). O gato só usa os pedaços à vista.
const behind = (x, y) => !settings.wheelFront && covered(world.wins.length, x, y);
const overlaps = (l, t, r, b) => !settings.wheelFront && world.wins.some((w) => w.x < r && w.x + w.w > l && w.y < b && w.y + w.h > t);
const wheelClear = () => !!wheel && !overlaps(wheel.x - (geo.R + 20) * K, wy(geo.HT - 8), wheel.x + (geo.R + 20) * K, world.floor - 2);
const onWheel = () => cat.mode === 'ground' && !!S() && S().kind === 'wheel';
const riding = (c, i, how) => !!c.ride && c.ride.i === i && c.ride.how === how && ['ride', 'hop'].includes(c.mode);
// Dentro da cabine cabem dois; no teto e pendurado, um.
const seatFree = (i, how) => cats.filter((c) => c !== cat && (riding(c, i, how) || (how === 'roof' && c.key === 'cab' + i))).length < (how === 'in' ? 2 : 1);
const seatMate = (i, me = cat) => cats.find((c) => c !== me && c.mode === 'ride' && riding(c, i, 'in'));

function wheelSurfaces() {
  if (!wheel) return;
  for (let i = 0; i < geo.N; i++) {
    const [x, y] = pivot(i), w = 15 * K;
    if (y > world.top + 30 * K && !behind(x, y - 4)) surf.set('cab' + i, { key: 'cab' + i, kind: 'wheel', x: x - w, w: 2 * w, y: y - K, segs: [[x - w, x + w]] });
  }
  const y = wy(shelfUp()), h = geo.shelf * K, l = wheel.x - h, r = wheel.x + h;
  if (overlaps(l, y - 40 * K, r, y + 4)) return;
  surf.set('shelf', { key: 'shelf', kind: 'wheel', x: l, w: 2 * h, y, segs: [[l, r]] });
  const segs = [], d = (geo.dw * K) / 2;
  wheel.num.forEach((o, i) => { if (!o.on) return; const x = numX(i), p = segs.at(-1); if (p && x - d - p[1] < 2) p[1] = x + d; else segs.push([x - d, x + d]); });
  if (segs.length) surf.set('num', { key: 'num', kind: 'wheel', x: wheel.x - 2 * geo.dw * K, w: 4 * geo.dw * K, y: y - geo.dh * K, segs });
}
function wheelLanded(s, push = 1) { // alguém pousou: a cabine balança, os números bambeiam
  if (!wheel) return;
  if (s.key.startsWith('cab')) wheel.cab[+s.key.slice(3)].vs += clamp((cat.x - s.x - s.w / 2) / K, -10, 10) * 0.05 * push + cat.face * 0.35 * push;
  if (s.key === 'num') wheel.num.forEach((o, i) => { if (o.on && Math.abs(numX(i) - cat.x) < geo.dw * K) o.vs += cat.face * rnd(0.8, 1.6) * push; });
}
function unhang(i, vx = rnd(-120, 120)) { // solta uma lâmpada do fio
  const o = wheel.orn[i];
  if (!o.on) return;
  const [x, y] = ornPos(i);
  o.on = false; o.sw = o.vs = 0; o.fell = now;
  spawn('orn', x, Math.min(y, world.floor - 12), { c: o.c, vx, vy: -80 }); Sound.jingle();
}
function dropNum(i, dir, v = rnd(110, 260)) { // derruba um número do 2027
  const o = wheel.num[i];
  if (!o.on) return;
  const [x, y] = numPos(i);
  o.on = false; o.fell = now;
  spawn('num', x, y, { c: o.c, a: o.sw, vx: dir * v, vy: -rnd(90, 200) }); o.sw = o.vs = 0; Sound.jingle(); Sound.thud(0.4);
}
function rehang(b) { // soltou perto de um encaixe vazio: volta para o lugar
  if (!wheel || !isDeco(b.type)) return;
  const list = b.type === 'orn' ? wheel.orn : wheel.num, pos = b.type === 'orn' ? ornPos : numPos;
  let best = null;
  list.forEach((o, i) => { if (o.on) return; const [x, y] = pos(i), d = Math.hypot(x - b.x, y - b.y); if (!behind(x, y) && d < 32 * K && (!best || d < best.d)) best = { d, i }; });
  if (best) { Object.assign(list[best.i], { c: b.c, on: true, sw: 0, vs: b.type === 'num' ? 1.2 : 3 }); drop(b); Sound.jingle(); }
}
function swing(o, k, damp, max) {
  o.vs += (-o.sw * k - o.vs * damp) * dt; o.sw = clamp(o.sw + o.vs * dt, -max, max);
  if (Math.abs(o.sw) < 0.004 && Math.abs(o.vs) < 0.02) o.sw = o.vs = 0;
}
function stepWheel() {
  layout();
  for (const b of bodies) if (isDeco(b.type) && !b.held && now - Math.max(b.born, b.used || 0) > backTime()) { drop(b); parts.push({ kind: 'star', x: b.x, y: b.y, vx: 0, vy: -120, t: 0, life: 0.6 }); }
  if (!wheel) return;
  if (wheel.cab.length !== geo.N || wheel.geo !== geo.key) { // mudou o tamanho da tela ou dos gatos
    if (wheel.cab.length !== geo.N) { for (const c of cats) if (c.mode === 'ride') { const me = cat; use(c); fallOff(); use(me); } wheel.cab = Array.from({ length: geo.N }, () => ({ sw: 0, vs: 0 })); }
    wheel.geo = geo.key;
  }
  if (drag !== wheel && wheel.pos !== homeKey()) { wheel.pos = homeKey(); wheel.x = wheelHome(); }
  if (wheel.orn.length !== geo.lamps.length) wheel.orn = geo.lamps.map((_, i) => ({ c: i % ORN.length, on: true })); // mudou a quantidade de luzes
  wheel.x = clamp(wheel.x, Math.min(geo.HW * K, world.W / 2), Math.max(world.W - geo.HW * K, world.W / 2));
  // Gira quando alguém está nela ou esperando; sozinha, só de vez em quando, para não gastar à toa.
  if (now > wheel.next && world.idle < 120 && !settings.eco && wheel.vis && wopt('wheelSpin') === 'some') { wheel.until = now + 40; wheel.next = wheel.until + rnd(90, 180); }
  const on = wopt('wheelSpin') === 'always' || (now < wheel.until && wopt('wheelSpin') !== 'cats') || now < wheel.call || cats.some((c) => c.mode === 'ride' || String(c.key).startsWith('cab'));
  const v0 = wheel.va;
  wheel.va += ((on ? spinV() : 0) - wheel.va) * Math.min(dt * 0.6, 1);
  if (!on && Math.abs(wheel.va) < 0.004) wheel.va = 0;
  wheel.a = (wheel.a + wheel.va * dt) % (2 * Math.PI);
  const kick = clamp(wheel.va - v0, -0.2, 0.2);
  wheel.cab.forEach((o, i) => { o.vs += kick * Math.cos(cabAng(i)) * 1.5; if (o.sw || o.vs) swing(o, 9, 0.7, 0.7); });
  for (const o of wheel.orn) if (o.on && (o.sw || o.vs)) { o.vs ||= 0; o.sw ||= 0; swing(o, 38, 1.6, 1.3); }
  wheel.num.forEach((o, i) => { if (!o.on || (!o.sw && !o.vs)) return; swing(o, 46, 2.4, 0.7); if (Math.abs(o.sw) > 0.46) dropNum(i, Math.sign(o.sw)); });
  wheel.orn.forEach((o, i) => { if (!o.on && now - o.fell > backTime() + 3) { o.on = true; o.sw = 0; o.vs = 2; } });
  wheel.num.forEach((o, i) => { if (!o.on && now - o.fell > backTime() + 3) { o.c = [i, 0, 1, 2, 3].find((c) => !wheel.num.some((q) => q.on && q.c === c)) ?? o.c; o.on = true; o.sw = 0; o.vs = 0.8; } });
}
// Arrastar com o mouse: só as partes desenhadas pegam o clique; pelos vãos ele passa para a área de trabalho.
// Com a roda por cima das janelas, só o 2027 e a base pegam, para não atrapalhar o que está embaixo.
function overWheel() {
  if (!wheel || !wheel.vis || behind(cursor.x, cursor.y)) return false;
  const dx = Math.abs(cursor.x - wheel.x) / K, up = (world.floor - cursor.y) / K, foot = geo.R * 0.5 + 11;
  if (up < 0 || dx > geo.R + 24) return false;
  if ((up < 7 && dx < foot) || (dx < geo.shelf && Math.abs(up - geo.hub) < geo.dh / 2 + 5)) return true;
  if (settings.wheelFront) return false;
  if (Math.abs(Math.hypot(dx, up - geo.hub) - geo.R) < 6 || (up < geo.hub && Math.abs(dx - geo.R * 0.5 * (1 - up / geo.hub)) < 5)) return true; // aro e pés
  return wheel.cab.some((_, i) => { const [x, y] = cabPt(i, 0, 24); return Math.abs(cursor.x - x) < 18 * K && Math.abs(cursor.y - y) < 23 * K; });
}
function dragWheel() { // anda pelo chão; as cabines balançam e quem está em cima vai junto
  const x0 = wheel.x, half = Math.min(geo.HW * K, world.W / 2);
  wheel.x = clamp(cursor.x - wheel.grip, half, world.W - half);
  const d = wheel.x - x0;
  if (!d) return;
  wheel.moved += Math.abs(d); worldDirty = true;
  for (const o of wheel.cab) o.vs += clamp(d / K, -12, 12) * 0.03;
  for (const o of wheel.orn) if (o.on) o.vs = (o.vs || 0) + clamp(d / K, -12, 12) * 0.05;
}
function dropWheel() { // soltou: guarda o lugar
  if (wheel.moved < 3) return;
  settings.wheelPos = 'free'; settings.wheelX = wheel.x / world.W; wheel.pos = homeKey(); Sound.thud(0.4);
  api.save({ wheelX: settings.wheelX });
}
function wheelToss(t, speed) { // gato arremessado atravessa a roda: ela dispara, os números e as luzes voam
  if (!wheel || speed < 500) return;
  const cy = cat.y - 16 * K, dx = cat.x - wheel.x, dy = cy - wy(geo.hub);
  if (behind(cat.x, cy)) return;
  if (!t.wheel && Math.hypot(dx, dy) < (geo.R + 12) * K) {
    t.wheel = true; wheel.va = clamp(wheel.va + cat.vx * (dy > 0 ? 1 : -1) * 0.0006, -2, 2); wheel.until = Math.max(wheel.until, now + 8);
    for (const o of wheel.cab) o.vs += clamp(cat.vx * -0.0006, -1.6, 1.6) * rnd(0.5, 1); Sound.jingle();
  }
  const hop = Math.abs(cat.vx) * dt / 2;
  if (Math.abs(dy) < (geo.dh / 2 + 14) * K) wheel.num.forEach((o, i) => { if (o.on && Math.abs(numX(i) - cat.x) < geo.dw * K / 2 + 8 * K + hop) { dropNum(i, Math.sign(cat.vx) || 1, Math.abs(cat.vx) * rnd(0.3, 0.6)); cat.vx *= 0.9; } });
  wheel.orn.forEach((o, i) => { const [x, y] = ornPos(i); if (o.on && Math.abs(x - cat.x) < 12 * K + hop && Math.abs(y - cy) < 22 * K) unhang(i, cat.vx * rnd(0.3, 0.7)); });
}
function shakeWheel() { if (!wheel) return; for (const o of wheel.cab) o.vs += rnd(-0.7, 0.7); for (const o of wheel.num) o.vs += rnd(-1, 1); for (const o of wheel.orn) o.vs = (o.vs || 0) + rnd(-3, 3); }
const wheelBusy = () => !!wheel && wheel.vis && (wheel.va !== 0 || wheel.cab.some((o) => o.sw || o.vs));
const decoBusy = () => !!wheel && wheel.vis && (wheel.orn.some((o) => o.on && (o.sw || o.vs)) || wheel.num.some((o) => o.on && (o.sw || o.vs)));

// ---------- Passear na roda ----------
// Pendurado pelas patas da frente no fundo da cabine, com o resto do corpo solto.
POSES.hang = P({ hx: -1.5, hy: -13, hr: 6.6, cx: 0.5, cy: -26, cr: 5.9, hdx: 4, hdy: -33, ha: -0.25, fnx: 6, fny: -43, ffx: 0, ffy: -43, bnx: 1.5, bny: 0, bfx: -3.5, bfy: 1, thigh: 6,
  t1x: -4, t1y: 6, t2x: -6, t2y: 13, t3x: -10, t3y: 18, eye: 1.3, ear: 0.4 });
const HANG = 43;
const hangY = (i) => { const [x, y] = cabPt(i, 0, CAB.base); return [x, y + HANG * K * cat.B.scale]; };
const seatY = (i) => cabPt(i, (cat.ride && cat.ride.off) || 0, CAB.floor - (cat.B.scale < 0.85 ? 4 : 0));
function stepRide() { // o gato vai junto com a cabine
  const r = cat.ride;
  if (!wheel || !r || !wheel.cab[r.i]) return fallOff();
  if (r.how === 'in') { const m = seatMate(r.i), to = m ? (cat.id < m.id ? -9 : 9) : 0; r.off = (r.off || 0) + (to - (r.off || 0)) * Math.min(dt * 6, 1); } // abre espaço para o amigo
  const [x, y] = r.how === 'in' ? seatY(r.i) : hangY(r.i);
  if (behind(x, y - 14 * K) || y > world.floor) { cat.y = Math.min(cat.y, world.floor - 1); return fallOff(); }
  cat.x = x; cat.y = y;
}
function* letGo(vx = 0, vy = 0) { fallOff(vx, vy); yield; } // o yield devolve a vez para a queda
function* hopTo(at, T = 0.42, h = 18) { // pulo em arco até um alvo que se mexe
  const x0 = cat.x, y0 = cat.y;
  cat.mode = 'hop'; cat.modeBrain = cat.brain; cat.key = null; cat.fallFrom = y0;
  for (let t = 0; t < T; t += dt) {
    if (cat.mode !== 'hop') return false;
    const p = wheel && at(), k = t / T;
    if (!p) { yield* letGo(); return false; }
    if (Math.abs(p[0] - cat.x) > 3 * K) cat.face = dirTo(p[0]);
    cat.x = clamp(x0 + (p[0] - x0) * k, REACH.min, REACH.max); cat.y = Math.min(y0 + (p[1] - y0) * k - Math.sin(k * Math.PI) * h * K, world.floor);
    pose(k < 0.75 ? 'jump' : 'land', 24); yield;
  }
  return cat.mode === 'hop';
}
function* hopOn(key, at, T, h) { // pula e fica em pé numa superfície da roda
  if (!(yield* hopTo(at, T, h))) return false;
  const s = surf.get(key);
  if (!s || !segAt(s, cat.x, 4)) { yield* letGo(); return false; }
  attach(s); wheelLanded(s, 0.7); Sound.thud(0.25); yield* act('land', 0.2, 22);
  return cat.key === key;
}
// Espera no chão a cabine certa passar e pula: para dentro ('in'), para o teto ('roof') ou agarrado no fundo ('hang').
function* board(how) {
  const s = cat.B.scale, up = HANG * s + CAB.base + 9, a0 = Math.acos(clamp((geo.hub - up - 9) / geo.R, -0.9, 0.95));
  const dirx = how === 'hang' ? Math.sin(a0) * geo.R : -10 + (cat.id % 3) * 10;
  const ready = (i) => {
    if (!seatFree(i, how)) return false;
    const a = cabAng(i);
    if (how !== 'hang') return Math.abs(a) < 0.3;
    const h = geo.hub - Math.cos(a) * geo.R - up; // folga entre as patas penduradas e o chão
    return a > 0 && h > 0 && h < 30;
  };
  if (!(yield* travel('floor', wheel.x + dirx * K, true))) return -1;
  for (let t = 0; t < 26; t += dt) {
    if (!wheelClear() || cat.mode !== 'ground' || cat.key !== 'floor') return -1;
    wheel.call = now + 1;
    const i = wheel.cab.findIndex((_, k) => ready(k));
    if (i >= 0 && Math.abs(wheel.va) < 0.5) {
      const at = how === 'in' ? () => seatY(i) : how === 'hang' ? () => hangY(i) : () => { const [x, y] = pivot(i); return [x, y - K]; };
      cat.face = dirTo(at()[0]); cat.ride = { i, how };
      yield* act('crouch', 0.22, 18);
      if (!wheel || cat.mode !== 'ground' || !seatFree(i, how)) return -1;
      if (how === 'roof') return (yield* hopOn('cab' + i, at, 0.5, 26)) ? i : -1;
      if (!(yield* hopTo(at, 0.4, how === 'in' ? 16 : 4))) return -1;
      cat.mode = 'ride'; cat.modeBrain = cat.brain; cat.ride = { i, how }; wheel.cab[i].vs += cat.face * 0.5; Sound.thud(0.3);
      if (how === 'hang') { Sound.scratch(); if (Math.random() < 0.6) Sound.meow(1.3, 0.3); }
      return i;
    }
    cat.face = dirTo(wheel.x + (how === 'hang' ? 0 : 4 * K)); // olha as cabines passando
    pose({ ...POSES.sit, ha: -0.32, eye: 1.25, t3x: -17 + Math.sin(t * 7) * 3 }, 12); yield;
  }
  return -1;
}
function* rideWheel(how = pick(['in', 'in', 'in', 'roof', 'roof', 'hang', 'hang', 'hang'])) {
  if (!wheelClear()) return;
  if (how === 'in' && Math.random() < 0.45) { const o = cats.find((c) => c !== cat && pal(c) && c.key === 'floor'); if (o) { Sound.trill(); other(o, rideWheel('in*')); } } // chama um amigo para ir junto
  if (how === 'in*') how = 'in';
  const i = yield* board(how);
  if (i < 0) return;
  if (how === 'roof') return yield* onRoof(i);
  if (how === 'hang') return yield* hangOn(i);
  yield* inCabin(i);
}
const high = (i) => Math.cos(cabAng(i)) < -0.75; // lá no alto
function* inCabin(i, turns = rnd(0.9, 1.6)) { // passeia olhando a vista; perto do chão, desce
  const T = (turns * 2 * Math.PI) / spinV();
  let mood = 'sit', left = 2, top = false;
  for (let t = 0; t < T + 60 && cat.mode === 'ride'; t += dt) {
    left -= dt;
    if (high(i) && !top) { top = true; mood = 'happy'; left = 3; Sound.meow(1.15, 0.35); puff('heart', cat.x, cat.y - 34 * K); }
    if (!high(i)) top = false;
    const m = seatMate(i);
    if (!m && mood === 'mate') left = -1;
    if (left < 0 && m && Math.random() < 0.6) { left = rnd(2.5, 5); mood = 'mate'; cat.face = dirTo(m.x); if (Math.random() < 0.4) puff('heart', (cat.x + m.x) / 2, cat.y - 36 * K); }
    if (left < 0) { left = rnd(2, 6); mood = pick(cat.mood === 'dorminhoco' ? ['loaf', 'sleep', 'sit'] : ['sit', 'sit', 'look', 'loaf', 'wave', 'groom']); if (Math.random() < 0.35) cat.face = -cat.face; }
    if (mood === 'mate') pose(Math.sin(t * 5 + cat.id) > 0.2 ? 'lick' : 'happy', 9); // um lambe, o outro ronrona
    else if (mood === 'wave') pose({ ...POSES.sit, fnx: 12 + Math.sin(t * 11) * 2.5, fny: -24, eye: 0.9, mouth: 0.6 }, 26); // dá tchauzinho
    else if (mood === 'look') pose({ ...POSES.sit, hdx: 9, hdy: -25, ha: 0.25 + Math.sin(t) * 0.2, eye: 1.3 }, 8);
    else pose(mood, 7);
    if (t > T && Math.abs(cabAng(i)) < 0.35) return yield* hopDown(i);
    yield;
  }
  if (cat.mode === 'ride') yield* letGo(cat.face * 60, -200);
}
function* hopDown(i) {
  const x = clamp(wheel.x + (cat.x < wheel.x ? -1 : 1) * rnd(34, 60) * K, REACH.min, REACH.max);
  wheel.cab[i].vs -= cat.face * 0.4;
  if (!(yield* hopTo(() => [x, world.floor], 0.42, 14))) return;
  attach(surf.get('floor')); Sound.thud(0.3); yield* act('land', 0.25, 22); yield* act('happy', 1.2);
}
function* onRoof(i) { // em cima da cabine: equilibra, senta, cochila
  const key = 'cab' + i, T = rnd(18, 48);
  for (let t = 0, left = 0, m = 'stand'; t < T + 45 && cat.key === key; t += dt) {
    left -= dt;
    if (left < 0) { left = rnd(2, 6); m = t < 2 ? 'grip' : pick(['sit', 'sit', 'loaf', 'happy', 'groom']); if (t < 2) left = 0.8; }
    if (Math.abs(wheel.cab[i].sw) > 0.22 || Math.abs(wheel.va) > 0.6) pose('grip', 20); else pose(m, 8);
    if (t > T && Math.abs(cabAng(i)) < 0.4) return yield* hopDown(i);
    yield;
  }
}
function* hangOn(i) { // balança as patinhas; depois solta ou se puxa para dentro
  const T = rnd(5, 13);
  for (let t = 0; t < T && cat.mode === 'ride'; t += dt) {
    const k = Math.sin(t * 7), slip = t > T - 1.2;
    pose({ ...POSES.hang, bnx: 1.5 + k * 3.2, bfx: -3.5 - k * 3, bny: Math.max(k, 0) * -3, bfy: Math.max(-k, 0) * -3, hx: -1.5 + Math.sin(t * 2.4) * 2, t3x: -10 + Math.sin(t * 5) * 5, rot: Math.sin(t * 2.4) * 0.05, ear: slip ? 0.9 : 0.4, mouth: slip ? 1 : 0 }, 20);
    if (Math.random() < dt * 0.6) wheel.cab[i].vs += cat.face * 0.25;
    if (slip && Math.random() < dt * 5) Sound.scratch();
    yield;
  }
  if (cat.mode !== 'ride') return;
  if (seatFree(i, 'in') && Math.random() < 0.55) { // se puxa para dentro da cabine
    cat.ride = { i, how: 'in' };
    if (!(yield* hopTo(() => seatY(i), 0.5, 12))) return;
    cat.mode = 'ride'; cat.modeBrain = cat.brain; wheel.cab[i].vs += cat.face * 0.6; Sound.thud(0.25);
    return yield* inCabin(i, rnd(0.4, 0.9));
  }
  Sound.meow(1.35, 0.35); yield* letGo(wheel.va * geo.R * K, 0);
}
// Sobe até o letreiro pela cabine e derruba os números do 2027 a patadas.
function* knockNumbers() {
  if (!wheelClear() || !wheel.num.some((o) => o.on)) return;
  if (cat.key !== 'shelf') {
    if (Math.random() < 0.4 && canReach('shelf')) { if (!(yield* travel('shelf', undefined, true))) return; } else {
      const i = yield* board('in');
      if (i < 0) return;
      const gap = () => cat.y - wy(shelfUp()); // a cabine passa na altura do letreiro
      for (let t = 0; t < 40 && cat.mode === 'ride' && !(gap() < 8 * K && gap() > -30 * K); t += dt) { cat.face = dirTo(wheel.x); pose({ ...POSES.sit, eye: 1.3, ha: -0.15 }, 10); yield; }
      if (cat.mode !== 'ride') return;
      const side = Math.sign(cat.x - wheel.x) || 1;
      yield* act('crouch', 0.3, 18);
      if (cat.mode !== 'ride' || !(yield* hopOn('shelf', () => [wheel.x + side * (geo.shelf - 9) * K, wy(shelfUp())], 0.45, 16))) return;
    }
  }
  for (let n = pick([1, 2, 2, 4]); n > 0 && cat.key === 'shelf'; n--) {
    const left = wheel.num.map((_, i) => i).filter((i) => wheel.num[i].on).sort((a, b) => Math.abs(numX(a) - cat.x) - Math.abs(numX(b) - cat.x));
    if (!left.length) break;
    yield* batNumber(left[0]);
  }
  if (cat.key !== 'shelf') return;
  const rest = wheel.num.map((_, i) => i).filter((i) => wheel.num[i].on);
  if (rest.length && Math.random() < 0.5) { // sobe em cima dos números
    const i = pick(rest);
    if (yield* hopOn('num', () => (wheel.num[i].on ? [numX(i), wy(shelfUp() + geo.dh)] : null), 0.4, 16)) for (const p of ['sit', pick(['happy', 'groom']), 'loaf']) { if (cat.key === 'num') yield* act(p, rnd(1.5, 4), 8); }
  } else { yield* act('happy', 1.4); yield* act('sit', rnd(1, 3)); }
}
function* batNumber(i) {
  const o = wheel.num[i], side = numX(i) < cat.x ? 1 : -1, w = geo.dw / 2 + 11 * cat.B.scale;
  const x = clamp(numX(i) + side * w * K, wheel.x - (geo.shelf - 4) * K, wheel.x + (geo.shelf - 4) * K);
  if (!(yield* walkTo(x))) return;
  const face = dirTo(numX(i)), ok = () => wheel && o.on && cat.key === 'shelf';
  cat.face = face;
  yield* act({ ...POSES.sit, ha: 0.1, eye: 1.3 }, rnd(0.5, 1.2), 12); // mira
  for (let k = 0; k < 6 && ok(); k++) {
    yield* act({ ...POSES.sit, fnx: 6, fny: -15, eye: 1.3 }, 0.14, 30);
    if (!ok()) break;
    yield* act(aimPaw(POSES.sit, ...toLocal(numX(i) - face * geo.dw * 0.3 * K, wy(shelfUp() + geo.dh * 0.6)), 1.05), 0.12, 46);
    if (!ok()) break;
    o.vs += face * rnd(1.3, 2.3) * (1 + k * 0.25); Sound.tap(); wheel.num.forEach((q, j) => { if (q.on && Math.abs(j - i) === 1) q.vs += face * 0.4; });
    yield* act({ ...POSES.sit, eye: 1.3, ha: 0.1 }, rnd(0.15, 0.4), 16);
    if (k === 5 && ok()) dropNum(i, face);
  }
  yield* act({ ...POSES.crouch, hdy: -11, ha: 0.5, eye: 1.35 }, 0.9, 14); // espia o número caindo
}
function boardByHand(c) { // o usuário soltou o gato em cima de uma cabine
  if (!wheel) return false;
  for (let i = 0; i < geo.N; i++) {
    const [x, y] = cabPt(i, 0, 24);
    if (Math.abs(c.x - x) > 18 * K || Math.abs(c.y - 14 * K - y) > 24 * K || behind(x, y) || !seatFree(i, 'in')) continue;
    cat.mode = 'ride'; cat.ride = { i, how: 'in' }; cat.key = null; cat.toss = null; wheel.cab[i].vs += 0.5; Sound.thud(0.3);
    start('roda', inCabin(i, 1)); cat.modeBrain = cat.brain;
    return true;
  }
  return false;
}

// ---------- Desenho ----------
// Traço liso, na resolução real da tela. Cada parte é desenhada uma vez só; girar e balançar é só mover as camadas prontas.
const wheelEl = document.getElementById('wheel'), INK = '#1c1533';
const CABC = [['#ff6d86', '#e23557', '#a81d3f'], ['#4fd6cd', '#1fa39f', '#10706f'], ['#ffcf5c', '#f7a11b', '#b96c08'], ['#a987f5', '#7747d8', '#4c27a0'], ['#73b4ff', '#3479dc', '#1c4d9c'], ['#ff9d63', '#ee6424', '#ac3d0c']];
const PALETTE = {
  color: [['#ff4545', '#ff9a8a'], ['#ffc21f', '#ffe99a'], ['#2f8dff', '#a5d2ff'], ['#33d06a', '#b4f5c4'], ['#ff5fc0', '#ffc2e8'], ['#ff8a2b', '#ffd2a3']],
  gold: [['#ffb21f', '#fff0b8'], ['#ff9a1a', '#ffe09a']], white: [['#ffe9c0', '#ffffff'], ['#f3f6ff', '#ffffff']],
  ice: [['#3b9dff', '#cfe8ff'], ['#3b9dff', '#cfe8ff'], ['#e6f3ff', '#ffffff'], ['#e6f3ff', '#ffffff']], pink: [['#ff5fc0', '#ffd0ec'], ['#9a63ff', '#dcc8ff'], ['#ff86a8', '#ffe0e8'], ['#c44dff', '#edc8ff']],
}; // cores do pisca-pisca: vidro e brilho
const mini = (i) => { const p = PALETTE[wopt('lightColor')] || PALETTE.color; return p[i % p.length]; };
let W = null; // peças prontas
const newCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function artOf(w, h, ox, oy, line, fn, ss = 1) { // line = espessura do contorno (0 = sem)
  const q = KP * ss, c = newCv(Math.ceil(w * q), Math.ceil(h * q)), g = c.getContext('2d');
  c.q = q; g.scale(q, q); g.translate(ox, oy); g.lineCap = g.lineJoin = 'round'; fn(g);
  if (!line) return c;
  const m = newCv(c.width, c.height), n = m.getContext('2d'); // silhueta escura, espalhada em volta: contorno sem serrilhado
  n.drawImage(c, 0, 0); n.globalCompositeOperation = 'source-in'; n.fillStyle = INK; n.fillRect(0, 0, m.width, m.height);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over';
  for (let i = 0; i < 16; i++) g.drawImage(m, Math.cos(i * Math.PI / 8) * line * q, Math.sin(i * Math.PI / 8) * line * q);
  return c;
}
function layer(parent, im) {
  const c = newCv(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0);
  c.style.width = im.width / im.q * K + 'px'; c.style.height = im.height / im.q * K + 'px';
  parent.append(c); return c;
}
const bar = (g, x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const tube = (g, x0, y0, x1, y1, w, [a, b, c]) => { // cano com luz de um lado e sombra do outro
  const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w * 0.24, ny = (x1 - x0) / l * w * 0.24;
  bar(g, x0, y0, x1, y1, w, c); bar(g, x0 + nx, y0 + ny, x1 + nx, y1 + ny, w * 0.52, b); bar(g, x0 + nx * 1.3, y0 + ny * 1.3, x1 + nx * 1.3, y1 + ny * 1.3, w * 0.16, a);
};
const NAVY = ['#aebcff', '#4a5cc9', '#2b3785'], PEARL = ['#ffffff', '#ded8f2', '#a79dcb'];
// Lampadazinha de pisca-pisca: soquete verde e vidro em forma de gota, pendurada em (0,0).
function miniBulb(g, x, y, a, i, lit) {
  const [c, hi] = mini(i);
  g.save(); g.translate(x, y); g.rotate(a);
  if (lit) { const [r, m] = { soft: [5, '40'], strong: [11, 'a0'] }[wopt('lightGlow')] || [8, '70'], q = g.createRadialGradient(0, 4, 0.4, 0, 4, r); q.addColorStop(0, c + 'dd'); q.addColorStop(0.3, c + m); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(-r, 4 - r, 2 * r, 2 * r); }
  g.fillStyle = '#15512f'; g.beginPath(); g.roundRect(-1, -0.4, 2, 2.4, 0.5); g.fill();
  g.beginPath(); g.moveTo(-0.95, 1.8); g.bezierCurveTo(-2, 3.4, -1.3, 5.4, 0, 7); g.bezierCurveTo(1.3, 5.4, 2, 3.4, 0.95, 1.8); g.closePath();
  g.fillStyle = lit ? hi : c; g.globalAlpha = lit ? 1 : 0.9; g.fill(); g.globalAlpha = 1; g.strokeStyle = lit ? c : INK + '88'; g.lineWidth = 0.35; g.stroke();
  g.fillStyle = '#ffffff'; g.globalAlpha = lit ? 1 : 0.6; g.beginPath(); g.ellipse(-0.35, 3.7, 0.4, lit ? 1.2 : 0.8, 0, 0, 7); g.fill();
  g.restore();
}
const WIRE = '#1d5a38';
const cabArt = (k, part) => artOf(48, 58, 24, 6, 0.75, (g) => { // teto, hastes e cesto; 'front' = só a parede da frente, que cobre o gato
  const [a, c, d] = CABC[k % CABC.length], h = CAB.w / 2, down = (y0, y1) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(0.45, c); q.addColorStop(1, d); return q; };
  if (part !== 'front') {
    tube(g, -h + 3, 6, -h + 3, 34, 1.9, PEARL); tube(g, h - 3, 6, h - 3, 34, 1.9, PEARL);
    g.save(); g.beginPath(); g.moveTo(-h - 1, 8); g.quadraticCurveTo(-h + 3, 0.5, -8, -0.8); g.lineTo(8, -0.8); g.quadraticCurveTo(h - 3, 0.5, h + 1, 8); g.closePath(); g.fillStyle = down(-1, 9); g.fill(); g.clip();
    g.globalAlpha = 0.85; g.fillStyle = '#fff7e6'; for (const x of [-2, 0, 2]) { g.beginPath(); g.moveTo(x * 3.4 - 1.6, -1); g.lineTo(x * 3.4 + 1.6, -1); g.lineTo(x * 7.8 + 2.5, 9); g.lineTo(x * 7.8 - 2.5, 9); g.fill(); } g.restore();
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff7e6' : c; g.beginPath(); g.arc(-h - 1 + (i + 0.5) * (2 * h + 2) / 8, 8, (h + 1) / 8, 0, Math.PI); g.fill(); }
    circ(g, 0, 0, 2.6, '#b9790f'); circ(g, -0.2, -0.3, 2, '#ffd75e'); circ(g, -0.7, -0.8, 0.7, '#fffbe0');
  }
  g.beginPath(); g.moveTo(-h, 31); g.lineTo(h, 31); g.lineTo(h - 1.5, 41); g.quadraticCurveTo(h - 3, CAB.base, h - 9, CAB.base); g.lineTo(-h + 9, CAB.base); g.quadraticCurveTo(-h + 3, CAB.base, -h + 1.5, 41); g.closePath(); g.fillStyle = down(31, CAB.base); g.fill();
  g.strokeStyle = '#ffffff66'; g.lineWidth = 0.5; g.beginPath(); g.roundRect(-h + 3.5, 34.6, 2 * h - 7, 9, 3); g.stroke();
  g.fillStyle = '#fff7e6'; g.beginPath(); g.roundRect(-h - 0.6, 30, 2 * h + 1.2, 2.6, 1.2); g.fill(); g.fillStyle = '#d8cbb0'; g.fillRect(-h, 31.8, 2 * h, 0.6);
  g.fillStyle = '#ffe28a'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.5 : 3.4, t = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(t) * r, 39 + Math.sin(t) * r); } g.closePath(); g.fill();
});
const numCache = {};
function numArt(c) {
  const st = wopt('numStyle'), key = [c, geo.dw, geo.dh, KP, st].join();
  if (numCache[c] && numCache[c].key === key) return numCache[c].im;
  const w = geo.dw + 6, h = geo.dh + 6;
  const im = artOf(w, h, w / 2, h / 2, 1, (g) => {
    g.font = `900 ${geo.dh * 1.36}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText(NUM[c]), k = Math.min((geo.dw - 1.5) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), 1.2), v = geo.dh / m.actualBoundingBoxAscent;
    const q = g.createLinearGradient(0, -geo.dh / 2, 0, geo.dh / 2); const col = st === 'neon' ? ['#3a1766', '#2c1052', '#240c46', '#1a0835'] : st === 'color' ? [CABC[[0, 1, 2, 3][c]][0], CABC[c][1], CABC[c][1], CABC[c][2]] : ['#fff6bf', '#ffcb3d', '#f9ab1c', '#e0720c'];
    [0, 0.48, 0.52, 1].forEach((p, i) => q.addColorStop(p, col[i]));
    g.translate(0, geo.dh / 2); g.scale(k, v); g.translate(0, -geo.dh / 2); g.fillStyle = q; g.fillText(NUM[c], 0, geo.dh / 2);
    g.globalCompositeOperation = 'source-atop'; for (const [cor, l] of st === 'neon' ? [['#ff3fae', 7], ['#ff8fd2', 4.4], ['#ffffff', 1.8]] : [['#fffbe0', 1.8]]) { g.strokeStyle = cor; g.lineWidth = l; g.strokeText(NUM[c], 0, geo.dh / 2); }
  });
  numCache[c] = { key, im };
  return im;
}

function buildWheel() {
  const { R: r, hub, N, HW, HT } = geo, w = 2 * HW, h = HT + 2;
  wheelEl.replaceChildren(); for (const f of (W && W.front) || []) if (f) f.remove();
  wheelEl.style.width = w * K + 'px'; wheelEl.style.height = h * K + 'px';
  const Y = (up) => HT - up, legs = r * 0.5, bulbs = [];
  // Fios soltos: enrolados nas pernas e em arcos embaixo do letreiro.
  const wires = [];
  for (const s of [-1, 1]) { const p = []; for (let k = 0; k <= 60; k++) { const t = 0.06 + k / 60 * 0.9; p.push([s * legs * t + Math.sin(k * 0.62) * 3.4, Y(hub * (1 - t))]); if (k % [8, 5, 3][dense()] === 2) bulbs.push([...p.at(-1), Math.sin(k * 0.62) * -0.7]); } wires.push(p); }
  const hung = [], arcs = Math.max(3, Math.round(geo.shelf / 14)), aw = 2 * geo.shelf / arcs, sag = (t) => Math.sin(t * Math.PI) * 8 + 2;
  for (let a = 0; a < arcs; a++) { const p = []; for (let k = 0; k <= 16; k++) p.push([-geo.shelf + (a + k / 16) * aw, Y(shelfUp()) + 2 + sag(k / 16)]); hung.push(p); }
  const hungB = []; for (let a = 0; a < arcs; a++) for (const t of [[0.25, 0.75], [0.14, 0.38, 0.62, 0.86], [0.08, 0.25, 0.42, 0.58, 0.75, 0.92]][dense()]) hungB.push([-geo.shelf + (a + t) * aw, Y(shelfUp()) + 2 + sag(t), 0]);
  const wire = (g, p) => { g.strokeStyle = WIRE; g.lineWidth = 0.7; g.beginPath(); for (const q of p) g.lineTo(...q); g.stroke(); };
  const back = artOf(w, h, HW, 0, 0.8, (g) => {
    const m = 0.42; tube(g, -legs * m, Y(hub * (1 - m)), legs * m, Y(hub * (1 - m)), 3, NAVY);
    for (const s of [-1, 1]) {
      tube(g, 0, Y(hub), s * legs, Y(3), 5.4, NAVY);
      tube(g, s * (r + 58), Y(60), s * (r + 58), Y(3), 2.8, NAVY); circ(g, s * (r + 58), Y(62), 2.8, '#d9931a'); circ(g, s * (r + 58) - 0.3, Y(62.4), 2.1, '#ffd75e'); circ(g, s * (r + 58) - 0.8, Y(63), 0.7, '#fffbe0');
      g.fillStyle = '#5a35b5'; g.beginPath(); g.roundRect(s * (r + 58) - 6 + (s > 0 ? -1 : 1), Y(3.6), 12, 3.6, 1.2); g.fill();
    }
    g.fillStyle = '#5a35b5'; g.beginPath(); g.roundRect(-legs - 11, Y(5), 2 * legs + 22, 5, 1.6); g.fill(); g.fillStyle = '#ffd75e'; g.fillRect(-legs - 10, Y(4.7), 2 * legs + 20, 1);
  });
  { const g = back.getContext('2d'); g.setTransform(KP, 0, 0, KP, HW * KP, 0); g.globalCompositeOperation = 'source-over'; // fios finos e lâmpadas apagadas, sem contorno grosso
    for (const s of [-1, 1]) { const p = []; for (let x = r * 0.42; x <= r + 58; x += 1.5) p.push([s * x, Y(garland(x))]); wire(g, p); }
    wires.forEach((p) => wire(g, p)); bulbs.forEach(([x, y, a], i) => miniBulb(g, x, y, a, i)); }
  const D = 2 * r + 38, c0 = D / 2, ring = [4, 6, 8][dense()] * N, rimB = [], ss = 1.5;
  for (let i = 0; i < ring; i++) { const a = (i + 0.5) * 2 * Math.PI / ring; rimB.push([Math.sin(a) * (r + 1.5), Math.cos(a) * (r + 1.5), -a]); }
  for (let i = 0; i < N; i++) for (const f of [0.46, 0.6, 0.72]) { const a = i * 2 * Math.PI / N; rimB.push([Math.sin(a) * r * f, Math.cos(a) * r * f, -a + 0.9]); }
  const rim = artOf(D, D, c0, c0, 0.7, (g) => {
    const circle = (q, l, c) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); };
    for (let i = 0; i < N; i++) { const a = i * 2 * Math.PI / N, b = a + Math.PI / N, p = (t, q) => [Math.sin(t) * q, Math.cos(t) * q];
      bar(g, ...p(b, r * 0.36), ...p(a, r * 0.82), 0.9, '#9d92c9'); bar(g, ...p(b, r * 0.36), ...p(a + 2 * Math.PI / N, r * 0.82), 0.9, '#9d92c9');
      tube(g, 0, 0, ...p(a, r), 2.2, PEARL); bar(g, ...p(b, r * 0.82), ...p(b, r), 1.2, '#c9c0e6'); }
    for (const [q, l, c] of [[r * 0.36, 2.4, '#5a35b5'], [r * 0.36, 1, '#a987f5'], [r * 0.82, 2.4, '#5a35b5'], [r * 0.82, 1, '#a987f5'], [r, 4.6, '#a81d3f'], [r, 3, '#ee4766'], [r + 0.5, 0.8, '#ffb3c1']]) circle(q, l, c);
    circ(g, 0, 0, 6, '#b9790f'); circ(g, 0, 0, 4.8, '#ffd75e'); circ(g, 0, 0, 2, '#fff6bf');
    for (let i = 0; i < N; i++) { const a = i * 2 * Math.PI / N; circ(g, Math.sin(a) * r, Math.cos(a) * r, 3.4, '#ffd75e'); }
  }, ss);
  { const g = rim.getContext('2d'); g.setTransform(KP * ss, 0, 0, KP * ss, c0 * KP * ss, c0 * KP * ss); g.globalCompositeOperation = 'source-over'; rimB.forEach(([x, y, a], i) => miniBulb(g, x, y, a, i)); }
  const litArt = (ww, hh, ox, oy, list, k, q) => artOf(ww, hh, ox, oy, 0, (g) => list.forEach(([x, y, a], i) => { if (i % 2 === k) miniBulb(g, x, y, a, i, true); }), q);
  W = { key: '', front: [], cabs: [], lights: [[], []], step: -1, hung: hungB };
  layer(wheelEl, back);
  for (const k of [0, 1]) W.lights[k].push(layer(wheelEl, litArt(w, h, HW, 0, bulbs, k)));
  const spin = W.spin = document.createElement('div'); spin.className = 'spin'; spin.style.width = spin.style.height = D * K + 'px'; spin.style.left = (HW - c0) * K + 'px'; spin.style.top = (Y(hub) - c0) * K + 'px';
  wheelEl.append(spin); layer(spin, rim);
  for (const k of [0, 1]) W.lights[k].push(layer(spin, litArt(D, D, c0, c0, rimB, k, ss)));
  for (let i = 0; i < N; i++) { const c = layer(wheelEl, cabArt(i)); c.style.transformOrigin = `${24 * K}px ${6 * K}px`; W.cabs.push(c); W.front.push(null); }
  W.sign = newCv(Math.ceil(w * KP), Math.ceil(h * KP)); W.sign.style.width = W.sign.width / KP * K + 'px'; W.sign.style.height = W.sign.height / KP * K + 'px';
  W.shelf = artOf(2 * geo.shelf + 8, 24, geo.shelf + 4, 3, 0.8, (g) => { const q = g.createLinearGradient(0, 0, 0, 5); q.addColorStop(0, '#a987f5'); q.addColorStop(0.4, '#6d42cc'); q.addColorStop(1, '#452393'); g.fillStyle = q; g.beginPath(); g.roundRect(-geo.shelf, 0, 2 * geo.shelf, 4.6, 1.4); g.fill(); g.fillStyle = '#ffd75e'; g.fillRect(-geo.shelf + 0.6, 0, 2 * geo.shelf - 1.2, 1.1); });
  { const g = W.shelf.getContext('2d'); g.setTransform(KP, 0, 0, KP, (geo.shelf + 4) * KP, 3 * KP); g.globalCompositeOperation = 'source-over'; g.translate(0, -Y(shelfUp())); hung.forEach((p) => wire(g, p)); }
  wheelEl.append(W.sign);
}
const lit = (step, k) => step === 2 || step === k;
function drawSign(step) { // letreiro e lâmpadas soltas: redesenhados só quando algo pisca, balança ou cai
  const sig = step + wheel.orn.map((o) => (o.on ? o.c + ':' + (o.sw || 0).toFixed(2) : '-')).join() + '|' + wheel.num.map((o) => (o.on ? o.c + ':' + o.sw.toFixed(3) : '-')).join();
  if (sig === W.key) return;
  W.key = sig;
  const g = W.sign.getContext('2d'), Y = (up) => geo.HT - up;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W.sign.width, W.sign.height);
  const at = (x, y, a) => { g.setTransform(KP, 0, 0, KP, (geo.HW + x) * KP, y * KP); if (a) g.rotate(a); };
  at(0, Y(shelfUp())); g.drawImage(W.shelf, -geo.shelf - 4, -3, W.shelf.width / KP, W.shelf.height / KP);
  at(0, 0); W.hung.forEach(([x, y, a], i) => miniBulb(g, x, y, a, i, lit(step, i % 2)));
  wheel.num.forEach((o, i) => { if (!o.on) return; const im = numArt(o.c); at((i - 1.5) * geo.dw, Y(shelfUp()), o.sw); g.drawImage(im, -im.width / KP / 2, -geo.dh / 2 - im.height / KP / 2, im.width / KP, im.height / KP); });
  at(0, 0); wheel.orn.forEach((o, i) => { if (o.on) miniBulb(g, geo.lamps[i][0], Y(geo.lamps[i][1]), -(o.sw || 0), o.c, lit(step, i % 2)); });
}
function drawOrn(b) { // lampadazinha caída
  const X = Math.round(b.x * dpr), Y = Math.round(b.y * dpr), r = 12 * KP;
  G.save(); G.translate(X, Y); G.scale(KP, KP); G.rotate(b.key ? 1.5 + b.a : b.a); miniBulb(G, 0, -4, 0, b.c || 0, Math.floor(now / 0.8) % 2 === 0); G.restore();
  dirty.push([X - r, Y - r, 2 * r, 2 * r]);
}
function drawNum(b) { // número solto, na tela cheia dos brinquedos
  const im = numArt(b.c), w = im.width, h = im.height, X = Math.round(b.x * dpr), Y = Math.round(b.y * dpr), r = Math.hypot(w, h) / 2;
  G.save(); G.imageSmoothingEnabled = true; G.translate(X, Y); G.rotate(b.a); G.drawImage(im, -w / 2, -h / 2, w, h); G.restore();
  dirty.push([Math.floor(X - r) - 1, Math.floor(Y - r) - 1, Math.ceil(2 * r) + 2, Math.ceil(2 * r) + 2]);
}
// Pedaços da roda que nenhuma janela tapa, como recorte da camada inteira.
function wheelClip(L, T, w, h) {
  if (settings.wheelFront) return '';
  const o = [];
  for (const q of world.wins) {
    const l = Math.max(q.x - L - 1, 0), t = Math.max(q.y - T - 1, 0), r = Math.min(q.x + q.w - L + 1, w), b = q.y + q.h > world.floor - 4 ? h : Math.min(q.y + q.h - T + 1, h);
    if (l < r && t < b) o.push([l, t, r, b].map((v) => Math.round(v * dpr) / dpr));
  }
  if (!o.length) return '';
  const xs = [...new Set([0, w, ...o.flatMap((q) => [q[0], q[2]])])].sort((a, b) => a - b), ys = [...new Set([0, h, ...o.flatMap((q) => [q[1], q[3]])])].sort((a, b) => a - b), out = [];
  for (let j = 0; j + 1 < ys.length; j++) {
    let from = null;
    for (let i = 0; i < xs.length; i++) {
      const open = i + 1 < xs.length && !o.some((q) => q[0] <= xs[i] && q[2] >= xs[i + 1] && q[1] <= ys[j] && q[3] >= ys[j + 1]);
      if (open && from === null) from = xs[i];
      if (!open && from !== null) { out.push(`M${from} ${ys[j]}H${xs[i]}V${ys[j + 1]}H${from}Z`); from = null; }
    }
  }
  return out.length ? out.join('') : 'none';
}
function drawWheel() {
  if (!wheel) { if (W) { wheelEl.replaceChildren(); for (const f of W.front) if (f) f.remove(); W = null; wheelEl.style.display = 'none'; } return; }
  const key = [geo.key, KP, dpr, wopt('lightColor'), wopt('lightGlow'), wopt('numStyle')].join();
  if (!W || W.size !== key) { buildWheel(); W.size = key; W.clip = undefined; }
  const L = Math.round((wheel.x - geo.HW * K) * dpr) / dpr, T = Math.round((world.floor - geo.HT * K) * dpr) / dpr;
  const clip = wheelClip(L, T, 2 * geo.HW * K, (geo.HT + 2) * K);
  wheel.vis = clip !== 'none';
  if (clip !== W.clip) { W.clip = clip; wheelEl.style.display = wheel.vis ? 'block' : 'none'; wheelEl.style.clipPath = clip && clip !== 'none' ? `path("${clip}")` : ''; }
  const put = (c, i, x0, y0) => { const [x, y] = pivot(i); place(c, Math.round((x - x0) * dpr) - Math.round(24 * KP), Math.round((y - y0) * dpr) - Math.round(6 * KP), ` rotate(${wheel.cab[i].sw.toFixed(3)}rad)`); };
  wheel.cab.forEach((_, i) => { // a parede da frente da cabine fica por cima do gato que está dentro
    const ins = cats.filter((q) => q.el && q.mode === 'ride' && q.ride.i === i && q.ride.how === 'in'), c = ins.at(-1);
    if (!c) { if (W.front[i]) { W.front[i].remove(); W.front[i] = null; } return; }
    if (!W.front[i]) { W.front[i] = layer(catBox, cabArt(i, 'front')); W.front[i].className = 'cab'; W.front[i].style.transformOrigin = `${24 * K}px ${6 * K}px`; }
    if (ins[1] && ins[0].el.nextSibling !== c.el) ins[0].el.after(c.el);
    if (c.el.nextSibling !== W.front[i]) c.el.after(W.front[i]);
    put(W.front[i], i, 0, 0);
  });
  if (!wheel.vis) return;
  place(wheelEl, L * dpr, T * dpr);
  const rot = `rotate(${(-wheel.a).toFixed(4)}rad)`;
  if (W.rot !== rot) W.spin.style.transform = W.rot = rot;
  for (let i = 0; i < geo.N; i++) put(W.cabs[i], i, L, T);
  const mode = wopt('lightMode'), step = mode === 'on' ? 2 : Math.floor(now / ({ slow: 1.8, fast: 0.35 }[mode] || 0.8)) % 2; // dois grupos alternados; 2 = todas acesas
  if (step !== W.step) { W.step = step; W.lights.forEach((g, k) => g.forEach((c) => { c.style.opacity = lit(step, k) ? '1' : '0'; })); }
  drawSign(step);
}
