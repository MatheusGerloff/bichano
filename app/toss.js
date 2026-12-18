'use strict';
// Arremesso em estilo desenho animado: voa girando, quica, esborracha na parede, escorrega e fica tonto.
const WORDS = { wall: ['POF!', 'TUM!', 'SPLAT!'], floor: ['BOING!', 'TOIM!'], ceil: ['BONC!', 'TOC!'] };
const SPLAT_V = 1250, FLY_G = 1600;

function launch(vx, vy) {
  cat.mode = 'air'; cat.key = null; cat.aim = null; cat.skip = null; cat.fallFrom = cat.y;
  cat.vx = vx; cat.vy = vy; cat.face = Math.sign(vx) || cat.face;
  cat.toss = { t: 0, hits: 0, spin: clamp(vx * 0.006, -13, 13), splat: null, tree: false, trail: 0 };
  Sound.whoosh(); if (Math.random() < 0.6) Sound.meow(1.4, 0.45);
  start('toss', tossed());
}
function squash(x, y) { cat.sq.x = x; cat.sq.y = y; cat.sq.vx = cat.sq.vy = 0; }

function fx(kind, x, y, speed) {
  const n = clamp(Math.round(speed / 230), 3, 12);
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28), v = rnd(120, 200 + speed * 0.16);
    parts.push({ kind: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, t: 0, life: rnd(0.5, 1) });
  }
  if (!settings.toon) return;
  const side = kind === 'wall' ? Math.sign(x - cat.x) : 0, h = cat.toss.hits, word = h >= 3 ? 'x' + h + '!' : pick(WORDS[kind]);
  parts.push({ kind: 'burst', word, x: clamp(x - side * 62 * K, 40 * K, world.W - 40 * K) + (kind === 'ceil' ? 55 * K : 0), y: clamp(y + (kind === 'ceil' ? 34 : -44) * K, 26 * K, world.floor - 20 * K), vx: 0, vy: -14, t: 0, life: 0.85 });
}
function crack(x, y, nx, ny) { // rachadura na borda da tela
  if (!settings.toon) return;
  const segs = [], base = Math.atan2(ny, nx);
  for (let i = 0; i < 7; i++) {
    let a = base + (i - 3) * 0.46 + rnd(-0.12, 0.12), px = 0, py = 0;
    for (let k = 0; k < 4; k++) {
      const l = rnd(6, 15) * K, qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l;
      segs.push([px, py, qx, qy]);
      if (k === 1) segs.push([qx, qy, qx + Math.cos(a + 0.9) * l * 0.6, qy + Math.sin(a + 0.9) * l * 0.6]);
      px = qx; py = qy; a += rnd(-0.5, 0.5);
    }
  }
  // Desenhada uma vez só, numa camada atrás do gato.
  const el = document.createElement('canvas'), g = el.getContext('2d'), n = 150 * KP;
  el.width = el.height = n; el.style.width = el.style.height = n / dpr + 'px';
  for (const [c, w, o] of [['#1c1f26', KP * 1.1, 0], ['#ffffff', KP * 0.45, KP * 0.6]]) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath();
    for (const s of segs) { g.moveTo(n / 2 + s[0] * dpr + o, n / 2 + s[1] * dpr + o); g.lineTo(n / 2 + s[2] * dpr + o, n / 2 + s[3] * dpr + o); }
    g.stroke();
  }
  place(el, Math.round(x * dpr - n / 2), Math.round(y * dpr - n / 2));
  cracksLayer.append(el);
  parts.push({ kind: 'crack', el, x, y, vx: 0, vy: 0, t: 0, life: 7 });
}
function quake(speed) { // a pancada sacode a árvore e faz os objetos pularem
  if (speed < 1400) return;
  if (tree && !tree.fallen && treeFree()) tree.va += rnd(0.35, 0.6) * pick([-1, 1]);
  for (const b of bodies) if (b.key && !b.held) { b.key = null; b.vy = -rnd(140, 230); }
}

// Batida em parede ou teto. dir = lado da parede (+1 direita, -1 esquerda, 0 teto).
function bump(dir, at, speed, win) {
  const t = cat.toss; t.hits++;
  if (dir) cat.x = at - dir * 13 * K; else cat.y = at + 40 * K;
  const px = dir ? at : cat.x, py = dir ? cat.y - 18 * K : at;
  fx(dir ? 'wall' : 'ceil', px, py, speed); quake(speed);
  if (speed > SPLAT_V) {
    if (!win) crack(px, py, -dir, dir ? 0 : 1);
    Sound.splat();
    t.splat = { t: 0, hold: clamp(speed / 5200, 0.28, 0.62), dir, win: win && win.id, off: win ? cat.y - win.y : 0, squeak: 0 };
    cat.mode = 'splat'; cat.vx = cat.vy = 0; cat.rot = 0; t.spin = 0;
    if (dir) { cat.face = dir; cat.x = at - dir * 7 * K; }
    cat.cur = { ...POSES[dir ? 'splat' : 'tumble'] };
    if (dir) squash(0.36, 1.32); else squash(1.5, 0.45);
  } else {
    Sound.boing(); t.spin = -t.spin * 0.8;
    if (dir) { cat.vx *= -0.62; cat.vy -= 90; squash(0.62, 1.22); } else { cat.vy *= -0.5; squash(1.25, 0.65); }
  }
}
function stepSplat() {
  const t = cat.toss, s = t.splat; s.t += dt;
  const w = s.win && world.wins.find((q) => q.id === s.win);
  if (w) { cat.x = edgeX(w, -s.dir) - s.dir * 7 * K; cat.y = w.y + s.off; } // grudado na janela
  cat.x = clamp(cat.x, 7 * K, world.W - 7 * K); cat.y = Math.min(cat.y, world.floor - 4); // sem sair da tela se a janela for arrastada
  if (s.t < s.hold) { if (s.dir) squash(0.36, 1.32); else squash(1.5, 0.45); return; }
  const k = s.t - s.hold;
  let done = !s.dir || k > 1.15 || (s.win && (!w || cat.y > w.y + w.h + 10 * K));
  if (s.dir) { // escorrega devagar, rangendo
    const v = 45 + k * 190;
    cat.y += v * dt; s.off += v * dt; squash(0.44 + k * 0.2, 1.28 - k * 0.16);
    s.squeak -= dt; if (s.squeak < 0) { s.squeak = 0.3; Sound.squeak(1 - k * 0.3); }
    if (cat.y >= world.floor - 4) { cat.y = world.floor - 4; done = true; }
  }
  if (done) { t.splat = null; cat.mode = 'air'; cat.vx = -s.dir * 110; cat.vy = s.dir ? -120 : 60; t.spin = -s.dir * 2.5; }
}
function stepToss() {
  const t = cat.toss; t.t += dt;
  if (cat.mode === 'splat') return stepSplat();
  const x0 = cat.x, y0 = cat.y, m = 13 * K;
  cat.vy = Math.min(cat.vy + FLY_G * dt, 2600);
  cat.x += cat.vx * dt; cat.y = Math.min(cat.y + cat.vy * dt, world.floor); cat.rot += t.spin * dt;
  const speed = Math.hypot(cat.vx, cat.vy), cy = cat.y - 16 * K, dir = Math.sign(cat.vx);
  t.trail -= dt;
  if (speed > 750 && t.trail < 0) { t.trail = 0.022; parts.push({ kind: 'line', x: cat.x + rnd(-8, 8) * K, y: cy + rnd(-12, 12) * K, dx: -cat.vx * 0.035, dy: -cat.vy * 0.035, vx: 0, vy: 0, t: 0, life: 0.2 }); }
  for (const b of bodies) { // atropela os brinquedos
    const dy = Math.max(0, b.y - cat.y, cat.y - 28 * K - b.y); // distância até o corpo...
    const dx = Math.max(0, Math.min(x0, cat.x) - b.x, b.x - Math.max(x0, cat.x)); // ...em todo o trecho percorrido neste passo
    if (b.held || speed < 400 || Math.hypot(dx, dy) > (R[b.type] + 12) * K) continue;
    b.key = null; b.vx = cat.vx * 0.75 + rnd(-60, 60); b.vy = Math.min(cat.vy * 0.4, 0) - 220;
  }
  for (const o of cats) { // strike: derruba os outros gatos
    if (o === cat || o.mode !== 'ground' || speed < 700 || Math.abs(o.y - cat.y) > 30 * K || o.x < Math.min(x0, cat.x) - 18 * K || o.x > Math.max(x0, cat.x) + 18 * K) continue;
    const me = cat;
    use(o); launch(me.vx * 0.7 + rnd(-80, 80), -rnd(260, 520)); use(me);
    cat.vx *= 0.75;
  }
  if (tree && !tree.fallen && !t.tree && treeFree() && speed > 500 && Math.abs(cat.x - tree.x) < Math.max(24 * K, Math.abs(cat.vx) * dt) && cat.y > world.floor - 125 * K) {
    t.tree = true; tree.va += clamp(cat.vx * 0.0013, -2.8, 2.8); cat.vx *= 0.7;
    for (let i = 0; i < 3; i++) unhang(Math.floor(rnd(0, SLOTS.length)), cat.vx * rnd(0.3, 0.8));
  }
  if (dir) {
    if (door(dir)) { if (dir < 0 ? cat.x < -6 * K : cat.x > world.W + 6 * K) return leave(dir); } // voa para o outro monitor
    else if (dir < 0 ? cat.x < m : cat.x > world.W - m) return bump(dir, dir < 0 ? 0 : world.W, Math.abs(cat.vx));
    for (let i = 0; i < world.wins.length; i++) { // lateral das janelas, vindo de fora
      const w = world.wins[i], e = edgeX(w, -dir);
      if (e < 30 * K || e > world.W - 30 * K || cy < w.y + 6 * K || cy > w.y + w.h) continue;
      if ((e - x0) * dir >= m - 1 && (e - cat.x) * dir < m && !covered(i, e + dir * 4, cy)) return bump(dir, e, Math.abs(cat.vx), w);
    }
  }
  if (cat.vy < 0 && cat.y - 38 * K < world.top) return bump(0, world.top, Math.abs(cat.vy));
  if (cat.vy <= 0) return;
  const s = landing(cat.x, y0, cat.y, null, null);
  if (!s || (s.kind === 'icon' && speed > 700)) return;
  const v = cat.vy;
  if ((v > 620 || Math.abs(cat.vx) > 900) && t.t < 9) { // quica no chão
    t.hits++; cat.y = s.y; cat.vy = -Math.max(v * 0.5, 260); cat.vx *= 0.72; t.spin = cat.vx * 0.008 + rnd(-2, 2);
    squash(1.4, 0.55); Sound.boing(); Sound.thud(0.7); quake(v);
    for (let i = 0; i < 7; i++) parts.push({ kind: 'dust', x: cat.x + rnd(-10, 10) * K, y: s.y - 2 * K, vx: rnd(-130, 130), vy: rnd(-50, -10), t: 0, life: rnd(0.35, 0.7) });
    if (v > 900) fx('floor', cat.x, s.y - 6 * K, v);
    return;
  }
  const hits = t.hits; attach(s); cat.landed = hits; squash(1.25, 0.7); Sound.thud(0.5);
  if (s.kind === 'tree' && tree) tree.va += cat.face * 0.3;
}
function* tossed() {
  pose('tumble', 18);
  while (cat.mode !== 'ground') { pose(cat.mode === 'splat' && cat.toss.splat.dir ? 'splat' : 'tumble', 30); yield; }
  yield* act('land', 0.25, 22);
  const n = cat.landed || 0;
  if (n > 0) { // tonto, com estrelinhas girando
    let tw = 0;
    for (let t = 0, T = clamp(1.4 + n * 0.5, 1.8, 4.5); t < T; t += dt) {
      pose('dizzy', 8); tw -= dt; if (tw < 0) { tw = 0.55; Sound.tweet(); }
      yield;
    }
    for (let i = 0; i < 4; i++) yield* act({ ...POSES.sit, eye: 0, hdx: i % 2 ? 4.5 : 8.5 }, 0.09, 40); // sacode a cabeça
    Sound.meow(0.8, 0.5); yield* act({ ...POSES.sit, ear: 0.9, eye: 0.6, mouth: 1 }, 0.6, 18);
    yield* act('groom', 1.6);
  } else yield* act('sit', 0.8);
}
// Rotação e elasticidade do corpo, a cada passo.
function stepElastic() {
  const q = cat.sq;
  if (cat.mode !== 'splat') for (const k of ['x', 'y']) { q['v' + k] += ((1 - q[k]) * 420 - q['v' + k] * 15) * dt; q[k] = clamp(q[k] + q['v' + k] * dt, 0.3, 1.6); }
  if (Math.abs(q.x - 1) + Math.abs(q.y - 1) + Math.abs(q.vx) + Math.abs(q.vy) < 0.01) { q.x = q.y = 1; q.vx = q.vy = 0; }
  if (cat.mode === 'held') { // balança pendurado conforme o mouse
    const h = hist[0], v = h && now > h[0] ? (cursor.x - h[1]) / (now - h[0]) : 0;
    cat.rot += (clamp(v * 0.0007, -0.9, 0.9) - cat.rot) * Math.min(dt * 9, 1);
  } else if (!cat.toss && cat.rot) {
    cat.rot = Math.atan2(Math.sin(cat.rot), Math.cos(cat.rot)) * Math.exp(-dt * 16); // gato sempre termina de pé
    if (Math.abs(cat.rot) < 0.02) cat.rot = 0;
  }
}

// ---------- Desenho dos efeitos ----------
const cracksLayer = document.getElementById('cracks');
const cleanLayer = (layer) => { for (const el of [...layer.children]) if (!parts.some((q) => q.el === el)) el.remove(); };
const bursts = {};
const burstImg = (w) => (bursts[w] ||= burstSp(w).draw());
function drawFx(q) {
  const a = clamp((q.life - q.t) * 4, 0, 1), X = Math.round(q.x * dpr), Y = Math.round(q.y * dpr);
  const box = (x, y, w, h) => dirty.push([Math.floor(x) - 3, Math.floor(y) - 3, Math.ceil(w) + 6, Math.ceil(h) + 6]);
  G.globalAlpha = a;
  if (q.kind === 'star') blit(starImg, 5, 5, q.x, q.y);
  else if (q.kind === 'dust') {
    const r = (2 + q.t * 9) * KP; G.globalAlpha = a * 0.8; G.fillStyle = '#e9e2d3'; G.strokeStyle = '#8d8474'; G.lineWidth = Math.max(1, KP / 2);
    G.beginPath(); G.arc(X, Y, r, 0, 7); G.fill(); G.stroke(); box(X - r, Y - r, 2 * r, 2 * r);
  } else if (q.kind === 'line') {
    const x2 = X + q.dx * dpr, y2 = Y + q.dy * dpr;
    for (const [c, w] of [['#5b5b66', KP * 1.4], ['#ffffff', KP * 0.8]]) { G.strokeStyle = c; G.lineWidth = w; G.beginPath(); G.moveTo(X, Y); G.lineTo(x2, y2); G.stroke(); }
    box(Math.min(X, x2), Math.min(Y, y2), Math.abs(x2 - X), Math.abs(y2 - Y));
  } else if (q.kind === 'burst') {
    const im = burstImg(q.word), k = KP * 0.38 * (q.t < 0.12 ? 0.4 + (q.t / 0.12) * 0.85 : Math.max(1, 1.25 - (q.t - 0.12) * 2)), w = im.width * k, h = im.height * k;
    G.drawImage(im, Math.round(X - w / 2), Math.round(Y - h / 2), Math.round(w), Math.round(h)); box(X - w / 2, Y - h / 2, w, h);
  } else if (q.kind === 'crack') {
    const o = clamp((q.life - q.t) / 2, 0, 0.9).toFixed(2);
    if (q.op !== o) q.el.style.opacity = q.op = o;
  }
  G.globalAlpha = 1;
}
function drawDizzy() {
  for (let i = 0; i < 4; i++) { const a = now * 5 + i * 1.571; blit(starImg, 5, 5, cat.x + cat.face * 6 * K + Math.cos(a) * 13 * K, cat.y - 37 * K + Math.sin(a) * 4 * K); }
}
