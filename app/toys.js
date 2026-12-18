'use strict';
// Caixinha de brinquedos, bolinha, ratinho de corda e varinha; e a convivência entre os gatos.
let wandOn = false;
const feather = { x: 0, y: 0, vx: 0, vy: 0 };
const onScreen = () => !!world && cursor.x >= 0 && cursor.x <= world.W && cursor.y >= 0 && cursor.y <= world.H;
const luring = () => (laserOn || wandOn) && onScreen(); // laser e varinha valem no monitor onde está o mouse
const lure = () => (wandOn ? feather : cursor); // o que os gatos perseguem
function setTool(t) {
  laserOn = t === 'laser';
  if (t === 'wand' && !wandOn) Object.assign(feather, { x: cursor.x, y: cursor.y + 30 * K, vx: 0, vy: 0 });
  wandOn = t === 'wand';
}
const wandTip = () => [cursor.x + 16 * K, cursor.y - 12 * K];
function stepWand() { // pena presa por um fio: cai, balança e nunca passa do comprimento do fio
  if (!wandOn) return;
  const [tx, ty] = wandTip(), f = feather, L = 34 * K, x0 = f.x, y0 = f.y;
  f.vy += 1500 * dt; f.vx *= Math.exp(-dt * 1.6); f.vy *= Math.exp(-dt * 1.6);
  f.x += f.vx * dt; f.y += f.vy * dt;
  const dx = f.x - tx, dy = f.y - ty, d = Math.hypot(dx, dy);
  if (d > L) { f.x = tx + (dx / d) * L; f.y = ty + (dy / d) * L; }
  f.y = Math.min(f.y, world.floor - 6 * K);
  f.vx = clamp((f.x - x0) / dt, -2500, 2500); f.vy = clamp((f.y - y0) / dt, -2500, 2500);
}
function drawWand() {
  const [tx, ty] = wandTip(), X = (v) => Math.round(v * dpr);
  for (const [c, w, a, b, e, f] of [['#4a2f1a', 2.4, cursor.x, cursor.y, tx, ty], ['#c98f55', 1.3, cursor.x, cursor.y, tx, ty], ['#f4efe6', 0.7, tx, ty, feather.x, feather.y]]) {
    G.strokeStyle = c; G.lineWidth = Math.max(1, w * KP); G.beginPath(); G.moveTo(X(a), X(b)); G.lineTo(X(e), X(f)); G.stroke();
    dirty.push([Math.min(X(a), X(e)) - 3 * KP, Math.min(X(b), X(f)) - 3 * KP, Math.abs(X(e) - X(a)) + 6 * KP, Math.abs(X(f) - X(b)) + 6 * KP]);
  }
  blit(featherSp.draw(clamp(-feather.vx * 0.0016, -1.1, 1.1)), 22, 5, feather.x, feather.y);
}

// ---------- Ratinho de corda ----------
function stepRat(b) {
  if (!(b.wind > 0)) return;
  b.wind -= dt;
  if (now < b.stun) { b.vx = 0; return; }
  b.turn -= dt;
  const c = cats.find((o) => o.key === b.key && Math.abs(o.x - b.x) < 55 * K);
  if (b.turn < 0 || (c && b.turn < 0.4)) {
    b.turn = rnd(0.6, 2.2); b.go = c || Math.random() < 0.75 ? rnd(140, 240) : 0;
    b.dir = c && Math.random() < 0.8 ? Math.sign(b.x - c.x) || 1 : pick([-1, 1]); // foge do gato mais perto
  }
  if (b.x <= R.rat * K + 1) b.dir = 1; else if (b.x >= world.W - R.rat * K - 1) b.dir = -1;
  b.vx = b.wind > 0 ? b.dir * b.go * (K / 2) : 0;
}
function* chaseRat() {
  for (const end = now + 25; now < end;) {
    const r = claim(freeToy('rat'));
    if (!r) return;
    if (!r.key) { pose('crouch'); yield; continue; }
    if (!canReach(r.key)) return;
    if (cat.key !== r.key) { if (!(yield* travel(r.key, r.x, true))) return; yield; continue; }
    cat.face = dirTo(r.x);
    if (Math.abs(r.x - cat.x) > 27 * K) {
      const seg = segAt(S(), cat.x, 6);
      if (!seg) return;
      const d = clamp(r.x, ...inset(seg)) - cat.x;
      if (Math.abs(d) < 4) pose('crouch'); else advance(d, true);
      yield; continue;
    }
    yield* act('crouch', rnd(0.1, 0.3), 20);
    yield* act('batlow', 0.12, 34);
    if (r.key && !r.held && Math.abs(r.x - cat.x) < 36 * K) { // pegou!
      r.stun = now + rnd(0.7, 1.5); r.turn = 0; r.key = null; r.vy = -rnd(120, 260); r.vx = cat.face * rnd(20, 90); r.hits = (r.hits || 0) + 1;
      Sound.squeak(1.7);
      if (Math.random() < 0.3) puff('heart', cat.x, cat.y - 34 * K);
    }
    yield* act('crouch', rnd(0.4, 1));
    if (!(r.wind > 0)) break;
  }
  yield* act('sit', 1.5);
}

// ---------- Convivência ----------
const friends = () => cats.filter((o) => o !== cat && o.mode === 'ground' && canReach(o.key));
const crowded = () => cats.some((o) => o !== cat && o.key === cat.key && Math.abs(o.x - cat.x) < 15 * K);
const spot = () => (cats.length > 1 ? clamp((cats.indexOf(cat) - (cats.length - 1) / 2) * 17 * K, -40 * K, 40 * K) : 0); // lugar de cada um no grupo
function* flee() { yield* act('crouch', 0.2, 20); yield* stroll(true); yield* act('sit', 1); }
function* visit() {
  const o = pick(friends());
  if (!o || !(yield* travel(o.key, o.x + (o.x > cat.x ? -1 : 1) * 26 * K))) return;
  if (!cats.includes(o) || o.key !== cat.key || Math.abs(o.x - cat.x) > 42 * K) return;
  cat.face = dirTo(o.x);
  yield* playWith(o); // fofo.js: cabeçada, lambida, nariz com nariz, briga de mentirinha, bote no rabo, cochilo nas costas
}
function* boxNap() { // gato que é gato entra na caixa
  if (!(yield* travel('box', box.x))) return;
  yield* act('sit', 0.8); yield* act('loaf', rnd(8, 20), 5);
}

// ---------- Caixinha na tela ----------
const box = { ui: 'box', x: 0, moved: 0 };
const boxEl = document.getElementById('box');
const boxFree = () => {
  if (!world || settings.box === 'off' || settings.primary === false) return false;
  return settings.box === 'front' || !world.wins.some((w) => w.x < box.x + 20 * K && w.x + w.w > box.x - 20 * K && w.y < world.floor - 2 && w.y + w.h > world.floor - 32 * K);
};
function stepBox() {
  if (drag !== box) box.x = clamp(settings.boxX * world.W, 24 * K, world.W - 24 * K);
  if (boxFree()) surf.set('box', { key: 'box', kind: 'box', x: box.x - 15 * K, w: 30 * K, y: world.floor - 17 * K, segs: [[box.x - 15 * K, box.x + 15 * K]] });
}
let boxSig = '';
function drawBox() {
  const show = boxFree(), sig = show ? KP + ',' + dpr : '-';
  if (sig !== boxSig) {
    boxSig = sig; boxEl.style.display = show ? '' : 'none';
    boxEl.width = show ? 40 * KP : 1; boxEl.height = show ? 32 * KP : 1;
    boxEl.style.width = boxEl.width / dpr + 'px'; boxEl.style.height = boxEl.height / dpr + 'px';
    const g = boxEl.getContext('2d'); g.imageSmoothingEnabled = false;
    if (show) g.drawImage(boxSp.draw(), 0, 0, 40 * KP, 32 * KP);
  }
  if (show) place(boxEl, Math.round(box.x * dpr) - 20 * KP, Math.round(world.floor * dpr) - 31 * KP);
}
const overBox = () => boxFree() && Math.abs(cursor.x - box.x) < 17 * K && cursor.y > world.floor - 28 * K && cursor.y <= world.floor;

// ---------- Painel de escolha ----------
let panel = null;
const TOY_ART = {
  ball: () => ballSp.draw(0.5), laser: () => laserSp.draw(), rat: () => ratSp.draw(1, 0), wand: () => featherSp.draw(0),
  yarn: () => yarnSp.draw(0.4), fish: () => fishSp.draw(0), mug: () => mugSp.draw(0), plant: () => plantSp.draw(0),
};
function openPanel(x, y) {
  closePanel();
  const el = document.createElement('div');
  el.id = 'panel';
  for (const [id, label] of CATALOG.toys) {
    if (!settings.toys.includes(id)) continue;
    const b = document.createElement('div'), c = document.createElement('canvas'), im = TOY_ART[id](), k = id === 'wand' ? 2 : Math.min(3, 44 / im.width, 44 / im.height);
    b.className = 'toy'; b.dataset.toy = id;
    c.width = c.height = 48;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(im, 24 - (im.width * k) / 2, 24 - (im.height * k) / 2, im.width * k, im.height * k);
    const on = (id === 'laser' && laserOn) || (id === 'wand' && wandOn), t = document.createElement('span');
    t.textContent = on ? 'Guardar' : label;
    b.classList.toggle('on', on);
    b.append(c, t); el.append(b);
  }
  for (const [id, label] of [['clear', 'Recolher tudo'], ['config', 'Configurar']]) {
    const b = document.createElement('div');
    b.className = 'act'; b.dataset.toy = id; b.textContent = label; el.append(b);
  }
  document.body.append(el);
  const r = el.getBoundingClientRect();
  x = clamp(x - r.width / 2, 8, world.W - r.width - 8); y = clamp(y - r.height - 14, world.top + 8, world.floor - r.height - 8);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  panel = { ui: 'panel', el, x, y, w: r.width, h: r.height, away: 0 };
}
function closePanel() { if (panel) { panel.el.remove(); panel = null; } }
const overPanel = (m = 0) => !!panel && cursor.x > panel.x - m && cursor.x < panel.x + panel.w + m && cursor.y > panel.y - m && cursor.y < panel.y + panel.h + m;
function stepPanel() { // some sozinho quando o mouse se afasta
  if (!panel) return;
  panel.away = overPanel(70) ? 0 : panel.away + dt;
  if (panel.away > 1.2) closePanel();
}
function makeToy(type, x, y, extra) {
  if (['mug', 'plant', 'yarn', 'rat'].includes(type)) bodies = bodies.filter((b) => b.type !== type);
  const same = bodies.filter((b) => b.type === type);
  if (same.length >= 3) drop(same[0]);
  return spawn(type, x, y, type === 'rat' ? { wind: 20, turn: 0, dir: 1, go: 0, stun: 0, ...extra } : extra);
}
function usePanel(id) { // devolve o brinquedo que foi para a mão
  if (id === 'clear') { clearToys(); closePanel(); return null; }
  if (id === 'config') { api.config(); closePanel(); return null; }
  if (id === 'laser' || id === 'wand') {
    const t = (id === 'laser' ? laserOn : wandOn) ? null : id;
    setTool(t); api.tool(t); closePanel(); return null;
  }
  closePanel();
  return makeToy(id, cursor.x, Math.min(cursor.y, world.floor - R[id] * K - 1));
}
function clearToys() { bodies = bodies.filter((b) => b.type === 'orn'); marks = []; }
const TIDY = ['ball', 'rat', 'yarn', 'fish'];
function tidyUp() { // brinquedo esquecido volta para a caixa
  if (!settings.tidy) return;
  for (const b of bodies) {
    if (!TIDY.includes(b.type) || b.held || !b.key || b.vx || now - Math.max(b.born, b.used || 0) < settings.tidy * 60) continue;
    drop(b); parts.push({ kind: 'star', x: b.x, y: b.y, vx: 0, vy: -120, t: 0, life: 0.6 });
  }
}
