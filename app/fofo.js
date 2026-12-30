// Escalar paredes, brincadeiras entre gatos e manias fofas.
// Os gatos que estão escalando ficam no modo 'climb'; quem cochila nas costas de outro, no modo 'perch'.

POSES.knead1 = P({ ...POSES.loaf, eye: 0, mouth: 0.3, hdy: -18, fnx: 13, fny: -3.5 });
POSES.knead2 = P({ ...POSES.loaf, eye: 0, mouth: 0.3, hdy: -17.5, ffx: 10, ffy: -3.5 });
POSES.yawn = P({ ...POSES.sit, hdx: 6, hdy: -27.5, ha: -0.4, eye: 0, mouth: 1.4, ear: 0.35 });
POSES.blink = P({ ...POSES.sit, eye: 0.15, ha: 0.08 });
POSES.boop = P({ ...POSES.stand, hdx: 18.5, hdy: -20, ha: 0.12, eye: 0.3, ear: 0.2 });
POSES.wiggle = P({ ...POSES.crouch, hy: -11.5, hx: -11, t3x: -21, t3y: -5, eye: 1.3 });
POSES.tail = P({ ...POSES.stand, hdx: 12, hdy: -15, ha: 0.55, t1x: -6, t1y: 5, t2x: 6, t2y: 11, t3x: 15, t3y: 2, tf: 1, eye: 1.3, ear: 0.3 });
POSES.lick = P({ ...POSES.sit, hdx: 10.5, hdy: -24, ha: 0.3, eye: 0, mouth: 1 });
const rel = (c) => (c.mode === 'ground' || c.mode === 'perch' || c.mode === 'ride'); // parado em algum lugar
const isKitten = () => !!cat.kitten;

// ---------- Escalar ----------
// Paredes possíveis a partir de onde o gato está: bordas da tela (do chão) e laterais de janelas que sobem acima dele.
function climbSpots() {
  const s = S();
  if (!s || cat.mode !== 'ground') return [];
  const out = [], seg = segAt(s, cat.x, 6), m = 13 * K;
  if (!seg) return out;
  const ok = (x) => x >= Math.max(seg[0], REACH.min) && x <= Math.min(seg[1], REACH.max);
  if (s.kind === 'floor') {
    if (!door(-1) && ok(REACH.min)) out.push({ side: -1, x: 0, top: world.top + 40 * K });
    if (!door(1) && ok(REACH.max)) out.push({ side: 1, x: world.W, top: world.top + 40 * K });
  }
  for (const r of world.wins) {
    if (r.id === s.key || r.y > s.y - 45 * K || r.y + r.h < s.y - 6 || r.y < world.top + 30 * K) continue;
    for (const side of [-1, 1]) { // side: de que lado da janela o gato está (-1 = à esquerda)
      const x = side < 0 ? r.x : r.x + r.w, at = x + side * m;
      if (!ok(at) || covered(world.wins.indexOf(r), x - side * 3, r.y + 4)) continue;
      out.push({ side: -side, x, top: r.y, id: r.id, wall: side });
    }
  }
  return out;
}
const wallX = (w) => { if (!w.id) return w.x; const r = world.wins.find((o) => o.id === w.id); return r ? (w.wall < 0 ? r.x : r.x + r.w) : null; };
const climbPose = (ph, fast) => ({ ...(fast ? runPose(ph) : walkPose(ph)), rot: -1.42, ear: 0.3, eye: fast ? 1.35 : 1.15, t3x: -14, t3y: 3 });
function stepClimb() { // chamada pela física: a parede pode ser uma janela que se mexe
  const w = cat.wall, x = w && wallX(w);
  if (x == null) return fallOff(-cat.face * 140, 0);
  cat.x = x - cat.face * 12 * K;
  cat.y = Math.min(cat.y, world.floor);
}
function* climbWall(w) {
  const off = 13 * K * w.side;
  if (!(yield* walkTo(w.x - off))) return;
  cat.face = w.side > 0 ? 1 : -1;
  yield* act('wiggle', 0.6, 14);
  cat.mode = 'climb'; cat.modeBrain = cat.brain; cat.wall = w; cat.key = null; cat.vx = cat.vy = 0; cat.fallFrom = cat.y;
  Sound.scratch();
  const y0 = cat.y, need = y0 - w.top, can = w.id && need < 150 * K && Math.random() < 0.6;
  const goal = can ? need : Math.min(need - 10 * K, rnd(40, 150) * K * (isKitten() ? 0.6 : 1));
  let v = 190 * K, ph = 0, h = 0, t = 0;
  while (h < goal && t < 4) { // sobe cada vez mais devagar, patinhas a mil
    if (cat.mode !== 'climb') return;
    t += dt; v = Math.max(v - (can ? 30 : 120) * K * dt, 45 * K); h += v * dt; ph += dt * 3.2;
    cat.y = y0 - h; pose(climbPose(ph, true), 40);
    if (Math.random() < dt * 5) Sound.scratch();
    yield;
  }
  if (cat.mode !== 'climb') return;
  const top = w.id && surf.get(w.id), lx = w.x + cat.face * 10 * K;
  if (can && top && segAt(top, lx, 2)) { // chegou lá em cima: se puxa para o alto da janela
    cat.y = top.y; attach(top); cat.x = clamp(lx, REACH.min, REACH.max);
    yield* act('land', 0.25, 20); Sound.meow(1.2, 0.35); yield* act('happy', 1.6); return;
  }
  for (let k = 0; k < 0.7; k += dt) { if (cat.mode !== 'climb') return; ph += dt * 6; pose(climbPose(ph, true), 40); cat.y += 6 * K * dt; yield; } // se segura...
  Sound.scratch(); Sound.meow(1.35, 0.3);
  while (cat.mode === 'climb') { // ...e escorrega
    v = Math.min(v + 260 * K * dt, 220 * K); cat.y += v * dt; pose({ ...climbPose(ph, false), eye: 1.4, mouth: 0.8 }, 30);
    if (Math.random() < dt * 8) Sound.scratch();
    const land = cat.y >= y0 ? surf.get(w.from) : null;
    if (cat.y >= y0) { cat.y = y0; if (land && segAt(land, cat.x - cat.face * 0, 6)) attach(land); else fallOff(); break; }
    yield;
  }
  if (cat.mode !== 'ground') return;
  yield* act('land', 0.25, 20);
  yield* act('sit', 0.4); cat.face = -cat.face; // ninguém viu nada
  for (let i = 0; i < 3; i++) { yield* act('groom', 0.45, 9); yield* act({ ...POSES.groom, hdy: -21.5, fny: -17.5 }, 0.35, 9); }
}
function* climb() {
  const all = climbSpots();
  if (!all.length) return;
  const w = pick(all.filter((o) => o.id).length && Math.random() < 0.6 ? all.filter((o) => o.id) : all);
  w.from = cat.key;
  yield* climbWall(w);
}

// ---------- Brincadeiras entre gatos ----------
const pal = (o) => cats.includes(o) && o.mode === 'ground' && o.task === 'idle';
function other(o, gen) { const me = cat; use(o); start('amigo', gen); use(me); } // dá uma ação ao outro gato
function* react(p, t, face) { if (face) cat.face = dirTo(face.x); yield* act(p, t, 10); }
// ---------- Encontros: os dois gatos animados juntos, quadro a quadro ----------
POSES.arch = P({ hx: -10, hy: -18, hr: 6.6, cx: 7, cy: -18.5, cr: 6.2, sag: -5, hdx: 15.5, hdy: -20, ha: 0.1, fnx: 9, ffx: 6.5, bnx: -12, bfx: -9.5, thigh: 6.4,
  t1x: -6, t1y: -9, t2x: -7, t2y: -19, t3x: -3, t3y: -27, ear: 1, eye: 1.45, mouth: 1 });
// Em pé nas patas de trás, esticado para alcançar algo no alto; o rabo apoia no chão.
POSES.reach = P({ hx: -3, hy: -11.5, hr: 6.9, cx: 0.5, cy: -26.5, cr: 6, sag: 0, hdx: 2.5, hdy: -37.5, ha: -0.3, fnx: 5, fny: -38, ffx: 3.5, ffy: -36,
  bnx: 1, bny: 0, bfx: -2.5, bfy: 0, thigh: 6.8, t1x: -7, t1y: 7, t2x: -14, t2y: 9, t3x: -20, t3y: 7, eye: 1.25, ear: 0.2 });
POSES.rear = P({ ...POSES.scratch, cy: -21, hdy: -32, fnx: 9, fny: -22, ffx: 8, ffy: -20, ear: 0.9, eye: 1.2 });
const toLocal = (x, y, c = cat) => [((x - c.x) * c.face) / (K * c.B.scale), (y - c.y) / (K * c.B.scale)];
const headAt = (c, p = c.cur) => [c.x + c.face * p.hdx * K * c.B.scale, c.y + p.hdy * K * c.B.scale]; // centro da cabeça na tela
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
// Estica uma pata da frente na direção do alvo (em unidades do desenho do gato).
function aimPaw(base, tx, ty, ext = 1, far = false, max = 18) {
  const sx = base.cx + 0.5, sy = base.cy + 2, dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy) || 1, L = Math.min(d, max) * ext;
  const fx = sx + (dx / d) * L, fy = Math.min(sy + (dy / d) * L, 0);
  return far ? { ...base, ffx: fx - 1.5, ffy: fy, fnx: base.cx + 3, fny: base.cy } : { ...base, fnx: fx, fny: fy, ffx: base.cx + 2, ffy: base.cy + 1 };
}
// Vai até ficar a `gap` unidades do amigo, de frente para ele.
function* meet(o, gap) {
  if (!cats.includes(o) || o.key !== cat.key) return false;
  const d = (gap * K * (cat.B.scale + o.B.scale)) / 2, seg = segAt(S(), cat.x, 6);
  if (!seg) return false;
  const [a, b] = inset(seg);
  let side = cat.x < o.x ? -1 : 1;
  if (o.x + side * d < a || o.x + side * d > b) side = -side; // sem espaço: vai pelo outro lado
  if (o.x + side * d < a || o.x + side * d > b) return false;
  if (!(yield* walkTo(o.x + side * d))) return false;
  cat.face = dirTo(o.x);
  return cats.includes(o) && o.key === cat.key && Math.abs(Math.abs(cat.x - o.x) - d) < 6 * K;
}
// Conduz os dois gatos: fn(t) devolve [minha pose, pose dele] a cada quadro. O amigo só obedece enquanto está livre.
function* duet(o, secs, fn) {
  const me = cat, b0 = cat.brain;
  if (o.with !== me && !pal(o)) return false;
  if (o.task !== 'amigo' || o.with !== me) {
    o.with = me;
    other(o, (function* () {
      for (let t = 0; o.with === me && me.brain === b0 && cats.includes(me) && me.mode === 'ground' && t < 30; t += dt) yield;
      if (o.with === me) o.with = null;
      cat.purr = false; cat.hideUntil = 0;
      yield* act('sit', 0.5);
    })());
  }
  for (let t = 0; t < secs; t += dt) {
    if (o.with !== me || o.task !== 'amigo' || !cats.includes(o) || o.mode !== 'ground') return false;
    const [a, b] = fn(t);
    if (a) pose(a, 26);
    if (b) { o.goal = b; o.rate = 26; }
    yield;
  }
  return true;
}
const part = (o, quiet) => { if (o.with === cat) o.with = null; o.purr = cat.purr = false; o.hideUntil = cat.hideUntil = 0; };
const friendly = (t, k = 1) => ({ t2x: -9, t2y: -15, t3x: -3 + Math.sin(t * 2.2) * 1.5 * k, t3y: -24 }); // rabo em ponto de interrogação

function* groomFriend(o) { // lambe a cabeça do amigo; às vezes ele retribui
  if (!(yield* meet(o, 25))) return;
  o.face = -cat.face; cat.purr = o.purr = true;
  const licker = (t) => { const s = Math.sin(t * 2 * Math.PI * 1.6); return [{ ...POSES.lick, cx: 4.5, hdx: 12 + s * 0.7, hdy: -24.5 + s * 2.6, ha: 0.35 + s * 0.32, eye: 0, mouth: 1, ...friendly(t, 0.5) }, s]; };
  const licked = (s) => ({ ...POSES.happy, eye: 0, mouth: 0.4, hdx: 8.5 - Math.max(s, 0) * 0.9, ha: -0.4 - Math.max(s, 0) * 0.16, ear: 0.2 + Math.max(s, 0) * 0.4 });
  let h = 0;
  const heart = () => { h -= dt; if (h < 0) { h = 1.1; const [x, y] = headAt(cat); puff('heart', x, y - 12 * K); } };
  const ok = yield* duet(o, 4.5, (t) => { const [p, s] = licker(t); heart(); o.purr = cat.purr = true; return [p, licked(s)]; });
  if (ok && Math.random() < 0.5) yield* duet(o, 3, (t) => { const [p, s] = licker(t); heart(); return [licked(s), p]; });
  part(o);
  yield* act('sit', 1);
}
function* boop(o) { // estica o pescoço devagar até os narizes se tocarem, depois os dois piscam devagar
  if (!(yield* meet(o, 44))) return;
  o.face = -cat.face;
  let touched = false;
  const lean = (t) => {
    const k = ease(t / 0.9) - ease((t - 1.5) / 0.5), flick = touched && t < 1.15 ? 0.5 : 0;
    const blink = t > 1.6 ? 0.15 + 0.85 * Math.abs(Math.cos((t - 1.6) * 1.6)) : 1;
    return { ...POSES.stand, hdx: 14 + 2.3 * k, hdy: -23 + 1.6 * k, ha: 0.12 * k, eye: Math.min(blink, 1 - 0.6 * k), ear: flick, ...friendly(t) };
  };
  const ok = yield* duet(o, 3.4, (t) => {
    if (!touched && t >= 0.9) {
      touched = true; Sound.trill();
      const [a] = headAt(cat), [b, y] = headAt(o); puff('heart', (a + b) / 2, y - 6 * K, 2);
    }
    return [lean(t), lean(t * 0.97)];
  });
  part(o);
  if (ok) yield* act('sit', 0.8);
}
function* headRub(o) { // passa roçando a cabeça e o corpo no amigo, e volta
  for (let pass = 0; pass < 2; pass++) {
    if (!(yield* meet(o, 18))) break;
    const dir = cat.face, seg = segAt(S(), cat.x, 6);
    if (!seg) break;
    const [a, b] = inset(seg), x0 = cat.x, x1 = clamp(o.x + dir * 18 * K * cat.B.scale, a, b);
    if (cat.el) catBox.append(cat.el); // passa por na frente dele
    let ph = cat.ph, h = 0;
    const ok = yield* duet(o, 2.9, (t) => {
      const x = x0 + (x1 - x0) * ease(t / 2.3);
      ph += Math.abs(x - cat.x) / K / cat.B.scale / WALK_LEN; cat.x = x; cat.ph = ph;
      const near = 1 - Math.min(Math.abs(cat.x + dir * 8 * K - o.x) / (22 * K), 1);
      if (near > 0.6) { h -= dt; if (h < 0) { h = 0.8; puff('heart', o.x, o.y - 34 * K); } }
      return [{ ...(t < 2.3 ? walkPose(ph) : POSES.stand), hdy: -20 - near * 1.5, ha: 0.2 + near * 0.35, eye: near > 0.35 ? 0 : 1, t2x: -8, t2y: -17, t3x: -4, t3y: -25 },
        { ...POSES.sit, ha: -0.3 * near, hdx: 6.5 + near * 2.5, hdy: -26 + near, eye: near > 0.35 ? 0 : 0.8, mouth: 0.5 * near, ...friendly(t) }];
    });
    if (!ok || Math.random() < 0.4) break;
    cat.face = -cat.face;
  }
  part(o);
  yield* act('happy', 1.2);
}
function* brawl(o) { // briga de mentirinha: encaram, trocam tapas em pé e somem numa nuvem de poeira
  if (!(yield* meet(o, 30))) return;
  o.face = -cat.face; Sound.hiss();
  const glare = (t, f) => ({ ...POSES.crouch, ear: 1, eye: 1.3, hx: -10 + Math.sin(t * 20 + f) * 0.8, t3x: -19 + Math.sin(t * 14 + f) * 4, t3y: 2 + Math.cos(t * 14 + f) * 3 });
  if (!(yield* duet(o, 0.9, (t) => [glare(t, 0), glare(t, 1.3)]))) return part(o);
  const x0 = cat.x, ox0 = o.x;
  let prev = 0;
  const slap = (c, other, t, f) => { const s = Math.sin(t * 2 * Math.PI * 3.2 + f), [hx, hy] = headAt(other); return aimPaw(POSES.rear, ...toLocal(hx, hy, c), 0.7 + 0.35 * Math.abs(s), s < 0); };
  const me = cat;
  const ok = yield* duet(o, 1.4, (t) => {
    const s = Math.sin(t * 2 * Math.PI * 3.2);
    cat.x = x0 + cat.face * s * 2 * K; o.x = ox0 + o.face * -s * 2 * K;
    if (Math.abs(s) > 0.9 && Math.sign(s) !== prev) { prev = Math.sign(s); Sound.tap(); if (Math.random() < 0.5) parts.push({ kind: 'star', x: (cat.x + o.x) / 2, y: cat.y - 34 * K, vx: rnd(-90, 90), vy: rnd(-240, -120), t: 0, life: 0.6 }); }
    return [slap(me, o, t, 0), slap(o, me, t, Math.PI)];
  });
  if (ok && settings.toon) { // nuvem de poeira de desenho animado, com patas e estrelas voando
    const cx = (cat.x + o.x) / 2, cy = cat.y - 15 * K;
    yield* duet(o, 1.8, (t) => {
      cat.hideUntil = o.hideUntil = now + 0.1;
      for (let i = 0; i < 3; i++) parts.push({ kind: 'dust', x: cx + rnd(-24, 24) * K, y: cy + rnd(-14, 12) * K, vx: rnd(-50, 50), vy: rnd(-50, 30), t: 0, life: rnd(0.3, 0.55) });
      if (Math.random() < dt * 14) { const a = rnd(0, 6.28); parts.push({ kind: 'line', x: cx + Math.cos(a) * 24 * K, y: cy + Math.sin(a) * 15 * K, dx: Math.cos(a) * 11 * K, dy: Math.sin(a) * 8 * K, t: 0, life: 0.1 }); }
      if (Math.random() < dt * 5) parts.push({ kind: 'star', x: cx + rnd(-20, 20) * K, y: cy - 14 * K, vx: rnd(-160, 160), vy: rnd(-320, -160), t: 0, life: 0.7 });
      if (Math.random() < dt * 9) Sound.tap();
      return ['crouch', 'crouch'];
    });
    cat.x = clamp(cx - cat.face * 22 * K, REACH.min, REACH.max); o.x = clamp(cx - o.face * 22 * K, REACH.min, REACH.max); // saem da nuvem
    cat.hideUntil = o.hideUntil = 0;
    for (let i = 0; i < 8; i++) parts.push({ kind: 'dust', x: cx + rnd(-20, 20) * K, y: cy + rnd(-10, 10) * K, vx: rnd(-90, 90), vy: rnd(-60, 10), t: 0, life: rnd(0.4, 0.7) });
  }
  const loser = Math.random() < 0.5 ? o : cat;
  if (pal(o) || o.with === cat) { const m = cat; use(o); part(m); start('amigo', (function* () { if (loser === cat) yield* act('dizzy', 1.4); else { yield* act('sit', 0.3); yield* act('groom', 1.2, 9); } })()); use(m); }
  part(o);
  if (loser === cat) yield* act('dizzy', 1.4);
  if (Math.random() < 0.4) Sound.meow(1.3, 0.3);
  yield* act('sit', 0.3); yield* stroll(true); yield* act('groom', 1.2, 9);
}
function* pounce(o) { // rebola o bumbum e dá o bote no rabo do amigo, que pula arrepiado
  if (!pal(o)) return;
  const tail = () => o.x - o.face * 22 * K * o.B.scale, back = tail() - o.face * 34 * K;
  if (!segAt(S(), back, 0) || !(yield* walkTo(back))) return;
  cat.face = dirTo(o.x);
  for (let t = 0; t < 1.3; t += dt) { pose({ ...POSES.wiggle, hx: -11 + Math.sin(t * (10 + t * 16)) * (0.5 + t), t3y: -5 + Math.sin(t * 9) * 3, eye: 1.4 }, 30); yield; }
  if (!pal(o) || o.key !== cat.key) return;
  const s = S(), tx = clamp(tail(), REACH.min, REACH.max);
  cat.vy = -480; cat.vx = (tx - cat.x) / ((2 * 480) / PHYS.g); cat.aim = { key: s.key, x: tx, sx: s.x }; cat.mode = 'air'; cat.key = null; cat.fallFrom = cat.y;
  while (cat.mode === 'air') { pose(cat.vy < 0 ? 'jump' : { ...POSES.jump, fnx: 18, fny: 1, ffx: 15, ffy: 2, bnx: -14, bfx: -11 }, 24); yield; }
  const me = cat;
  if (pal(o)) {
    use(o); Sound.meow(1.5, 0.25); fallOff(0, -620);
    start('susto', (function* () { // pula reto, arrepiado; depois vai tirar satisfação
      while (cat.mode === 'air') { pose('arch', 40); yield; }
      yield* act('arch', 0.5, 25); cat.face = dirTo(me.x); Sound.hiss();
      yield* act({ ...POSES.crouch, ear: 1 }, 0.4, 16);
      if (cats.includes(me) && me.key === cat.key) { yield* walkTo(me.x - dirTo(me.x) * 26 * K, true); cat.face = dirTo(me.x); yield* act('bat', 0.15, 30); Sound.tap(); }
      yield* act('sit', 0.8);
    })());
    use(me);
  }
  yield* act({ ...POSES.batlow, fny: 0, fnx: 16 }, 0.35, 24); // segura o rabo com as patas
  yield* act('happy', 0.5); yield* stroll(true);
}

function* tagAlong(o, secs) { // vai atrás do amigo para todo lado (filhotes adoram)
  let still = 0;
  for (let t = 0; t < secs; t += dt) {
    if (!cats.includes(o) || cat.mode !== 'ground') return;
    if (o.mode === 'ground' && o.key !== cat.key) { if (!canReach(o.key) || !(yield* travel(o.key, o.x - o.face * 24 * K))) return; continue; }
    const seg = segAt(S(), cat.x, 6), want = o.x - o.face * 24 * K * Math.max(o.B.scale, cat.B.scale);
    if (!seg) return;
    const d = clamp(want, ...inset(seg)) - cat.x;
    if (Math.abs(d) > 6 * K && o.mode === 'ground') { advance(d, Math.abs(d) > 120 * K); still = 0; }
    else { cat.face = dirTo(o.x); still += dt; pose(still > 3 ? 'loaf' : 'sit', 7); }
    yield;
  }
  yield* act('sit', 1);
}
// Cochila nas costas do amigo deitado.
const backY = (o) => o.y - (o.goal === 'sleep' ? 12 : 15) * K * o.B.scale;
function stepPerch() {
  const o = cat.on;
  if (!cats.includes(o) || o.mode !== 'ground' || !['loaf', 'sleep'].includes(o.goal)) return fallOff(-cat.face * 80, -200);
  cat.x = o.x - o.face * 3 * K; cat.y = backY(o); cat.key = o.key;
}
function* perchNap(o) {
  if (!(yield* walkTo(o.x - o.face * 20 * K))) return;
  if (!cats.includes(o) || !['loaf', 'sleep'].includes(o.goal) || o.key !== cat.key) return;
  cat.face = o.face; yield* act('crouch', 0.35, 14);
  const x0 = cat.x, y0 = cat.y;
  pose('jump', 24); cat.mode = 'hop'; cat.modeBrain = cat.brain;
  for (let t = 0; t < 0.32; t += dt) { // pulinho até as costas dele
    if (cat.mode !== 'hop' || !cats.includes(o)) { if (cat.mode === 'hop') fallOff(); return; }
    const k = t / 0.32; cat.x = x0 + (o.x - o.face * 3 * K - x0) * k; cat.y = y0 + (backY(o) - y0) * k - Math.sin(k * Math.PI) * 22 * K; yield;
  }
  if (!['loaf', 'sleep'].includes(o.goal)) return fallOff();
  cat.mode = 'perch'; cat.on = o; if (cat.el) catBox.append(cat.el);
  Sound.thud(0.1); if (Math.random() < 0.5) Sound.trill();
  const end = now + rnd(20, 45);
  yield* nap(() => now > end || cat.mode !== 'perch');
  if (cat.mode === 'perch') fallOff(cat.face * 160, -280); // desce com um pulinho
}

// ---------- Manias ----------
function* chaseTail() { // gira em volta de si atrás do próprio rabo; às vezes fica tonto
  yield* act('tail', 0.6, 14); // olha para o rabo, abaixado
  const x0 = cat.x, f0 = cat.face, turns = pick([1.5, 2, 2.5]), per = rnd(0.5, 0.62);
  for (let t = 0; t < turns * per; t += dt) {
    if (cat.mode !== 'ground') { cat.sq.x = 1; return; }
    const k = t / (turns * per), sp = Math.sin(k * Math.PI), ph = (t / per) * Math.PI * 2; // acelera e desacelera
    const c = Math.cos(ph * (0.75 + 0.25 * sp));
    cat.face = (c >= 0 ? 1 : -1) * f0; cat.sq.x = Math.max(Math.abs(c), 0.3); cat.sq.vx = 0; // de lado ao virar: parece um giro
    cat.x = clamp(x0 + Math.sin(ph) * 5 * K * f0, REACH.min, REACH.max);
    pose('tail', 30); yield;
  }
  cat.sq.x = 1; cat.face = f0;
  if (Math.random() < 0.45) { yield* act('dizzy', 1.2); yield* act('sit', 0.6); } else { yield* act('sit', 0.5); yield* act('groom', 1.2, 9); } // pegou o rabo: dá uma lambida
}
function* knead() { // amassa pãozinho e ronrona
  yield* act('loaf', 0.6, 8);
  cat.purr = true;
  const t = rnd(5, 10);
  for (let k = 0; k < t; k += 0.7) { yield* act('knead1', 0.35, 14); yield* act('knead2', 0.35, 14); }
  cat.purr = false;
  if (Math.random() < 0.4) { const e = now + rnd(15, 30); yield* nap(() => now > e); } else yield* act('loaf', 2, 5);
}
function* yawn() { yield* act('sit', 0.4); yield* act('yawn', 1.1, 7); yield* act('sit', 0.3); yield* act('blink', 0.8, 8); }
// Escolhe uma brincadeira com o amigo, conforme ele está.
function* playWith(o) {
  if (!cats.includes(o)) return;
  if (['sleep', 'loaf'].includes(o.goal)) {
    const r = Math.random(), small = cat.B.scale <= o.B.scale * 0.95 || isKitten();
    if (r < (small ? 0.45 : 0.15) && !cats.some((c) => c.on === o && c.mode === 'perch')) return yield* perchNap(o);
    if (r < 0.6) return yield* groomFriend(o);
    const t = now + rnd(15, 35); return yield* nap(() => now > t); // dorme junto
  }
  const k = pick([...(isKitten() || o.kitten ? ['pounce', 'pounce', 'brawl', 'boop', 'groom', 'bat'] : ['boop', 'boop', 'groom', 'head', 'brawl', 'pounce', 'bat']), ...(MOODS[cat.mood] || {}).play || []]);
  if (k === 'pounce') return yield* pounce(o);
  if (k === 'brawl') return yield* brawl(o);
  if (k === 'boop') return yield* boop(o);
  if (k === 'groom') return yield* groomFriend(o);
  if (k === 'head') return yield* headRub(o);
  cat.face = dirTo(o.x); // patada e pega-pega
  yield* act('crouch', 0.6, 14); yield* act('bat', 0.14, 30); Sound.tap();
  if (pal(o)) { const me = cat; use(o); Sound.meow(1.25, 0.3); start('foge', flee()); use(me); }
  yield* act('sit', 0.4); yield* stroll(true);
}

// ---------- Lâmpadas penduradas na roda-gigante ----------
// Fica de olho numa lâmpada do fio (a cabeça acompanha o balanço), dá patadas mirando nela e,
// quando ela balança muito, derruba e sai correndo atrás. As do segundo andar ele pega pulando.
function* batOrnament() {
  if (!wheel || !canReach('floor')) return;
  const low = wheel.orn.map((_, i) => i).filter((i) => wheel.orn[i].on && !behind(...ornPos(i)));
  if (!low.length) return;
  const i = pick(low), [ox, oy] = ornPos(i), side = cat.x < ox ? -1 : 1;
  const high = (cat.y - oy) / (K * cat.B.scale) > 27; // lá no alto: precisa ficar em pé
  if (!(yield* travel('floor', clamp(ox + side * (high ? 7 : 15) * K * cat.B.scale, REACH.min, REACH.max)))) return;
  cat.face = -side;
  const on = () => wheel && wheel.orn[i].on && cat.mode === 'ground';
  const aim = () => toLocal(...ornPos(i));
  const look = (base) => { const [x, y] = aim(), a = Math.atan2(y - base.hdy, Math.max(x - base.hdx, 2)); return { ...base, ha: clamp(a * 0.7, -0.8, 0.3), eye: 1.3 }; };
  const up = { ...POSES.reach, fnx: 4.5, fny: -29, ffx: 3, ffy: -27 }; // em pé, patas encolhidas no peito
  for (let t = 0; t < 1.4 && on(); t += dt) { pose(look({ ...POSES.sit, t3x: -17 + Math.sin(t * 8) * 3 }), 20); yield; } // hipnotizado
  if (high) for (let t = 0; t < 0.5 && on(); t += dt) { pose(look(up), 9); yield; } // se ergue devagar
  for (let n = 0; n < 7 && on(); n++) {
    const hit = yield* pawSwat(i, side, look, aim, high ? up : POSES.sit, high && n % 2 === 1);
    if (!on()) break;
    if (hit && ((Math.abs(wheel.orn[i].sw) > 0.55 && Math.random() < 0.5) || n === 6)) { unhang(i, -side * rnd(140, 280)); break; }
    for (let t = 0, w = rnd(0.35, 0.9); t < w && on(); t += dt) { // olha balançar (em pé, se equilibrando)
      pose(look(high ? { ...up, cx: up.cx + Math.sin(t * 5) * 0.8, hdx: up.hdx + Math.sin(t * 5) * 0.8 } : { ...POSES.sit, eye: 1.35, t3x: -17 + Math.sin(t * 10) * 3 }), high ? 14 : 16);
      yield;
    }
  }
  if (high) yield* act('sit', 0.4, 10);
  if (wheel && wheel.orn[i].on) return yield* act('sit', 0.6);
  yield* act('crouch', 0.3, 18);
  yield* playYarn('orn');
}
function* pawSwat(i, side, look, aim, base, far) {
  const k = far ? ['ffx', 'ffy'] : ['fnx', 'fny'], max = base === POSES.sit ? 18 : 27;
  for (let t = 0; t < 0.16; t += dt) { pose(look({ ...base, [k[0]]: base.cx + 2.5, [k[1]]: base.cy - 2 }), 30); yield; } // encolhe a pata
  let hit = false;
  for (let t = 0; t < 0.24; t += dt) {
    if (!wheel || !wheel.orn[i].on) return hit;
    const [x, y] = aim();
    pose(look(aimPaw(base, x, y, 1.06, far, max)), 48);
    if (!hit && t > 0.07 && Math.hypot(x - base.cx - 0.5, y - base.cy - 2) < max + 4) { hit = true; knock(i, side); }
    yield;
  }
  return hit;
}
function knock(i, side) { const o = wheel.orn[i]; o.vs = (o.vs || 0) - side * rnd(4, 7); Sound.jingle(); }
const looseNum = () => bodies.find((b) => b.type === 'num' && !b.held && b.key && !busy(b) && canReach(b.key) && !behind(b.x, b.y));
const looseOrn = () => bodies.find((b) => b.type === 'orn' && !b.held && b.key && !busy(b) && canReach(b.key) && !behind(b.x, b.y));

// ---------- Brinquedos: um gato brinca de cada vez, os outros arrumam o que fazer ----------
const busy = (b) => !!b.player && b.player !== cat && cats.includes(b.player) && now < (b.until || 0);
const claim = (b) => { if (b) { b.player = cat; b.until = now + 3; } return b; };
const freeToy = (t) => bodies.find((b) => b.type === t && !b.held && !busy(b));
const othersToy = () => bodies.find((b) => ['ball', 'yarn', 'rat', 'orn'].includes(b.type) && !b.held && b.key && busy(b) && canReach(b.key));
function* watchToy(b) { // senta perto e acompanha com os olhos; às vezes rouba
  const s = surf.get(b.key), seg = s && segAt(s, b.x, 6);
  if (!seg) return;
  const side = cat.x < b.x ? -1 : 1;
  if (!(yield* travel(b.key, clamp(b.x + side * rnd(45, 90) * K, ...inset(seg))))) return;
  for (let t = 0, end = rnd(4, 9); t < end; t += dt) {
    if (!bodies.includes(b) || b.held) return;
    cat.face = dirTo(b.x); cat.look = [0, 0];
    pose(t > end * 0.6 ? { ...POSES.wiggle, hx: -11 + Math.sin(t * 20) * 1.2 } : t > 1.5 ? 'loaf' : 'sit', t > end * 0.6 ? 30 : 7);
    yield;
  }
  if (Math.random() < 0.45 && b.key === cat.key && Math.abs(b.x - cat.x) < 160 * K) { // rouba!
    claim(b);
    if (!(yield* walkTo(b.x - dirTo(b.x) * 20 * K, true))) return;
    yield* act('batlow', 0.12, 34);
    if (Math.abs(b.x - cat.x) < 36 * K && !b.held) { b.vx = cat.face * rnd(250, 480); b.used = now; Sound.tap(); if (b.type === 'rat') { b.stun = now + 1; Sound.squeak(1.7); } }
    yield* act('happy', 1);
  } else yield* act('groom', 1.2, 9);
}
function* passBall(b, o) { // chuta a bolinha para o amigo, que devolve
  claim(b);
  const to = dirTo(o.x), behindX = b.x - Math.sign(o.x - b.x) * 20 * K;
  if (!(yield* travel(b.key, behindX))) return;
  cat.face = Math.sign(o.x - cat.x) || to;
  yield* act('crouch', 0.4, 16); yield* act('batlow', 0.12, 34);
  if (!b.held && Math.abs(b.x - cat.x) < 36 * K && cats.includes(o)) {
    b.vx = clamp((o.x - b.x) * 1.4, -560, 560); b.used = now; b.until = 0; Sound.tap();
    if (pal(o)) other(o, (function* () { yield* act('crouch', 0.5, 14); yield* playYarn('ball'); })());
  }
  yield* act('sit', 1.2);
}
function* sitOnToy(b) { // se couber, senta: até em cima do novelo
  claim(b);
  if (!(yield* travel(b.key, b.x))) return;
  if (!bodies.includes(b) || Math.abs(b.x - cat.x) > 8 * K) return;
  yield* act('sit', 0.4);
  for (let t = 0, end = rnd(6, 14); t < end && bodies.includes(b) && !b.held && Math.abs(b.x - cat.x) < 10 * K; t += dt) { claim(b); pose(t > 1 ? 'loaf' : 'sit', 5); yield; }
  yield* act('stand', 0.3);
}
function* ambushRat(r) { // espera escondido no caminho do ratinho e dá o bote
  const s = surf.get(r.key), seg = s && segAt(s, r.x, 6);
  if (!seg) return;
  const ahead = clamp(r.x + (Math.sign(r.vx) || pick([-1, 1])) * rnd(90, 160) * K, ...inset(seg));
  if (!(yield* travel(r.key, ahead, true))) return;
  for (let t = 0; t < 8; t += dt) {
    if (!bodies.includes(r) || r.held || r.key !== cat.key) return;
    cat.face = dirTo(r.x);
    pose({ ...POSES.wiggle, hx: -11 + Math.sin(t * 18) * (Math.abs(r.x - cat.x) < 70 * K ? 1.4 : 0.3) }, 24);
    if (Math.abs(r.x - cat.x) < 30 * K) {
      yield* act('batlow', 0.12, 34);
      if (Math.abs(r.x - cat.x) < 38 * K && !r.held) { r.stun = now + rnd(0.8, 1.6); r.turn = 0; r.key = null; r.vy = -rnd(160, 300); r.vx = cat.face * 60; r.hits = (r.hits || 0) + 1; Sound.squeak(1.8); puff('heart', cat.x, cat.y - 34 * K); }
      return yield* act('happy', 1.2);
    }
    yield;
  }
}
// Laser e varinha: nem todo mundo corre atrás. Uns caçam, outros só assistem, e quem cansa vai fazer outra coisa.
function lureMood() {
  const hunters = cats.filter((c) => c !== cat && c.task === 'laser').length, max = cats.length > 4 ? 2 : 3;
  const p = cats.length === 1 ? 1 : hunters >= max ? 0.12 : ({ brincalhao: 0.97, dorminhoco: 0.35, timido: 0.4, arteiro: 0.85 }[cat.mood] || (isKitten() ? 0.9 : 0.7));
  if (Math.random() < p) return start('laser', huntLaser());
  if (Math.random() < 0.7) return start('olha', watchLure());
  cat.bored = now + rnd(15, 35); // nem liga
}
function* watchLure() {
  for (let t = 0, end = rnd(5, 12); t < end && luring(); t += dt) {
    const q = lure(); cat.face = dirTo(q.x);
    pose(Math.abs(q.x - cat.x) < 140 * K && Math.sin(t * 0.9) > 0.3 ? { ...POSES.wiggle, hx: -11 + Math.sin(t * 20) } : t > 3 ? 'loaf' : 'sit', 12);
    yield;
  }
}

// ---------- Personalidade ----------
// Multiplica a vontade de cada ação; 'play' acrescenta preferências nas brincadeiras com os amigos.
const MOODS = {
  brincalhao: { ball: 2.2, yarn: 2.2, rat: 2, zoom: 2.5, tail: 1, pass: 2, orn: 2, nap: 0.4, loaf: 0.5, knead: 0.5, play: ['brawl', 'pounce', 'brawl'] },
  dorminhoco: { nap: 3, loaf: 2.2, knead: 2.5, yawn: 2.5, siton: 2, box: 2, zoom: 0.25, climb: 0.3, stroll: 0.6, explore: 0.5, play: ['groom', 'groom'] },
  carinhoso: { follow: 2.5, visit: 2.2, tagalong: 2, meow: 1.6, play: ['groom', 'boop', 'head', 'head', 'boop'] },
  aventureiro: { explore: 2.4, climb: 3, ride: 2.2, wander: 2.5, stroll: 1.4, loaf: 0.6, nap: 0.6 },
  arteiro: { mug: 3, scratch: 2.4, batorn: 3, watchtoy: 1.8, ambush: 2, knock: 3, num: 2, play: ['pounce', 'pounce', 'bat'] },
  timido: { visit: 0.4, follow: 0.4, box: 3, watchtoy: 2, loaf: 1.5, zoom: 0.5, wander: 0.5, play: ['boop'] },
};
const moodWeight = (act) => { const m = MOODS[cat.mood], w = m && m[act]; return typeof w === 'number' ? w : 1; };
