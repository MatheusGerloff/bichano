// Avança a simulação manualmente; cada cena confere um comportamento.
document.body.style.background = 'linear-gradient(#7fa9d8,#b9d3ee)';
const W0 = {
  W: 1280, H: 720, floor: 680, top: 0, idle: 0, hidden: false,
  icons: [0, 1, 2, 3].map((i) => ({ id: 'i' + i, x: 20, y: 250 + i * 95, w: 60, h: 48 })),
  wins: [{ id: 'A', x: 420, y: 330, w: 420, h: 260 }, { id: 'B', x: 240, y: 480, w: 330, h: 170 }],
};
let march = 0, marched = '', lastX = 0;
let T = 0, cur = { x: 1200, y: 60 }, W1, seen;
const boxes = document.createElement('div');
document.body.prepend(boxes);
requestAnimationFrame = () => 0; // congela o laço normal
const push = () => { T += 16; emit('world', { ...structuredClone(W1), t: T, cursor: { ...cur } }); };
const run = (sec, each, until) => {
  for (let i = 0; i < sec / 0.016; i++) {
    if (each) each(i * 0.016);
    push(); step(0.016);
    if (![cat.x, cat.y, ...Object.values(cat.cur)].every(Number.isFinite)) throw Error('NaN em ' + cat.task + '/' + cat.act);
    seen.add(cat.goal);
    const going = cat.mode === 'ground' && ['walk', 'run'].includes(cat.goal); // andando sem sair do lugar?
    march = going && Math.abs(cat.x - lastX) < 0.01 ? march + 0.016 : 0; lastX = cat.x;
    if (march > 0.5 && !marched) marched = `${cat.task}/${cat.act} x=${Math.round(cat.x)} em ${cat.key}`;
    if (until && until()) return (render(), true);
  }
  render(); // o clique depende do desenho na tela
  return !until;
};
const reset = (set = {}) => {
  march = 0; marched = ''; seen = new Set(); bodies = []; parts = []; setTool(null); closePanel(); left.clear(); arrivals.clear(); enviado.leave = []; wheel = null; marks = []; laserOn = false; cat.pet = 0; cur = { x: 1200, y: 60 };
  W1 = structuredClone(W0); settings = { doors: { l: false, r: false }, primary: true, cats: [{ id: 1, breed: 'comum', coat: 'laranja' }], box: 'off', boxX: 0.9, toys: CATALOG.toys.map((t) => t[0]), tidy: 0, eco: false, size: 2, sound: false, toss: false, toon: true, wheel: false, ...set };
  Sound.set(false); resize(); push(); refreshSurfaces();
  if (set.wheel) { wheel = newWheel(900); wheel.until = 0; }
  syncCats(settings.cats);
  cat.x = 640; cat.y = 660; fallOff(); run(1.5);
};
const stay = () => start('teste', (function* () { pose('sit'); for (;;) yield; })());
const put = (key, x) => { attach(surf.get(key)); cat.x = x; stay(); };
// O gato tocou no brinquedo (tapa parado, empurrão correndo ou tapa no ar)?
const touch = (type) => { const seen = new Map(); return () => { for (const b of bodies) if (b.type === type) { if (!seen.has(b)) seen.set(b, b.used); else if (b.used !== seen.get(b)) return true; } return false; }; };
const BANDO = [['comum', 'laranja'], ['persa', 'branco'], ['siames', 'siames'], ['mainecoon', 'cinza'], ['sphynx', 'rosado'], ['fold', 'azul', true]].map(([breed, coat, kitten], i) => ({ id: i + 1, name: breed, breed, coat, kitten }));
let foto = null;
const C = {
  rota() {
    reset(); cat.x = 1000; let ok;
    start('teste', (function* () { ok = yield* travel('A', 600); stay(); for (;;) yield; })());
    run(25, null, () => ok !== undefined);
    return [ok && cat.key === 'A', 'chão até a janela alta: terminou em ' + cat.key];
  },
  sacudir() {
    reset(); put('A', 640); let g = false;
    run(0.45, (t) => { W1.wins[0].x = 420 + Math.sin(t * 22) * 60; g ||= cat.task === 'grip'; });
    const held = g && cat.mode === 'ground';
    const flew = run(1.5, (t) => { W1.wins[0].x = 420 + Math.sin(t * 34) * 60; }, () => cat.mode === 'air');
    run(0.08);
    return [held && flew, `segurou=${held} voou=${flew}`];
  },
  fechar() { reset(); put('A', 700); W1.wins.shift(); const ok = run(3, null, () => cat.mode === 'ground'); return [ok && cat.key === 'floor' && seen.has('fall'), 'caiu e pousou em ' + cat.key]; },
  peixe() { reset(); emit('cmd', { c: 'fish' }); const e = run(25, null, () => cat.goal === 'eat'); const ok = run(25, null, () => !bodies.length); run(0.4); return [e && ok, 'comeu tudo']; },
  novelo() { reset(); emit('cmd', { c: 'yarn' }); const t = touch('yarn'); const ok = run(20, null, t); run(0.1); return [ok, 'bateu no novelo']; },
  caneca() { reset(); put('A', 700); spawn('mug', 780, 300); run(0.5); start('teste', pushMug()); const ok = run(40, null, () => parts.some((p) => p.kind === 'shard')); run(0.15); return [ok, 'derrubou e quebrou']; },
  laser() { reset(); laserOn = true; cur = { x: 200, y: 660 }; run(6); const a = Math.abs(cat.x - 200) < 70; cur = { x: 640, y: 320 }; run(12); return [a && cat.key === 'A', 'perseguiu até ' + cat.key]; },
  carinho() { reset(); stay(); run(2, (t) => { cur = { x: cat.x + Math.sin(t * 9) * 25, y: cat.y - 40 }; }); return [cat.task === 'pet' && parts.length > 0, cat.task]; },
  cabine() { // espera a cabine, entra, dá a volta e desce
    reset({ wheel: true }); W1.wins = []; run(0.1); let top = 0, err = 0; start('t', rideWheel('in'));
    const got = run(40, null, () => cat.mode === 'ride'); const i = cat.ride && cat.ride.i;
    const front = () => !!W.front[i] && cat.el.nextSibling === W.front[i];
    render(); const cov = front();
    run(90, () => { if (cat.mode === 'ride') { top = Math.max(top, 680 - cat.y); const [x, y] = seatY(i); err = Math.max(err, Math.hypot(x - cat.x, y - cat.y)); } }, () => cat.mode === 'ground');
    render(); return [got && cov && top > 2 * geo.R * K - 20 && err < 4 * K && cat.key === 'floor' && !W.front[i], `entrou=${got} atrás da parede=${cov} subiu ${Math.round(top)} px, desceu em ${cat.key}`];
  },
  dupla() { // dois gatos na mesma cabine, lado a lado, atrás da mesma parede
    reset({ wheel: true }); W1.wins = []; syncCats(BANDO.slice(0, 3)); run(1); const go = (c, how) => { use(c); attach(surf.get('floor')); c.x = 860 + c.id * 20; start('t', rideWheel(how)); }; go(cats[0], 'in*'); go(cats[1], 'in*'); go(cats[2], 'in*'); use(cats[0]);
    const pair = () => cats.filter((c) => c.mode === 'ride' && c.ride.i === cats[0].ride?.i); const ok = run(40, null, () => cats[0].mode === 'ride' && pair().length === 2); let max = 0; run(5, () => { for (let i = 0; i < geo.N; i++) max = Math.max(max, cats.filter((c) => c.mode === 'ride' && c.ride.i === i).length); }); render();
    const p = pair(), gap = p[1] ? Math.abs(p[0].x - p[1].x) / K : 0, f = W.front[cats[0].ride.i], cov = p.every((c) => c.el.compareDocumentPosition(f) & 4); run(150, null, () => cats.every((c) => c.mode === 'ground' && c.key === 'floor'));
    return [ok && max === 2 && gap > 12 && cov && cats.every((c) => c.mode !== 'ride'), `juntos=${ok} no máximo ${max}, distância ${gap.toFixed(0)}, desceram`];
  },
  opcoes() { // todas as combinações de um ajuste por vez, trocadas ao vivo com gatos na roda
    reset({ wheel: true }); W1.wins = []; run(0.1); let n = 0; const R0 = geo.R;
    for (const [k, , , def, list] of CATALOG.wheel) for (const [v] of [...list, [def]]) { start('t', rideWheel(pick(['in', 'hang', 'roof']))); run(6); emit('settings', { ...settings, [k]: v }); run(3); if (wheel.orn.length !== geo.lamps.length || wheel.cab.length !== geo.N || W.cabs.length !== geo.N || !W.lights[0][0].width) throw Error(k + '=' + v); n++; }
    emit('settings', { ...settings, wheelSize: 'big' }); run(0.1); const big = geo.R; emit('settings', { ...settings, wheelSize: 'small', wheelPos: 'left' }); run(0.1);
    return [big > R0 && geo.R <= R0 && wheel.x < 640, n + ' trocas; raio ' + [geo.R, R0, big].join(' < ')];
  },
  emCima() { reset({ wheel: true }); W1.wins = []; run(0.1); start('t', rideWheel('roof')); const on = run(40, null, () => String(cat.key).startsWith('cab')); let top = 0; run(100, () => { if (String(cat.key).startsWith('cab')) top = Math.max(top, 680 - cat.y); }, () => cat.key === 'floor'); return [on && top > 200 && cat.key === 'floor', `no teto da cabine=${on}, subiu ${Math.round(top)} px`]; },
  pendurado() { // agarra no fundo da cabine; nunca atravessa o chão
    let ok = 0, inside = 0, fell = 0, low = 0;
    for (let k = 0; k < 6; k++) { reset({ wheel: true }); W1.wins = []; run(0.1); start('t', rideWheel('hang')); if (run(45, null, () => cat.mode === 'ride' && cat.ride.how === 'hang')) ok++; run(18, () => { low = Math.max(low, cat.y); }, () => { if (cat.mode === 'air') { fell++; return true; } if (cat.ride && cat.ride.how === 'in') { inside++; return true; } return false; }); }
    return [ok === 6 && fell + inside === 6 && low <= 680, `agarrou ${ok}/6, soltou ${fell}, entrou na cabine ${inside}`];
  },
  numeros() { // sobe até o letreiro e derruba números, que caem até o chão
    reset({ wheel: true }); W1.wins = []; run(0.1); let n = 0; start('t', knockNumbers());
    const up = run(90, null, () => cat.key === 'shelf'), fell = run(40, null, () => bodies.some((b) => b.type === 'num')); const down = run(6, null, () => bodies.some((b) => b.type === 'num' && b.key === 'floor')); render();
    const back = (run(300, () => { if (cat.task === 'idle') stay(); }, () => wheel.num.every((o) => o.on) && !bodies.length));
    return [up && fell && down && back && wheel.num.map((o) => o.c).join('') === '0123', `chegou=${up} derrubou=${fell} no chão=${down} voltou sozinho=${back}`];
  },
  recolocar() { // número e lâmpada arrastados de volta; gato largado em cima de uma cabine entra nela
    reset({ wheel: true, toss: true }); W1.wins = []; stay(); run(0.1); dropNum(1, 1); unhang(4); run(4); const r = [];
    for (const [t, p, l] of [['num', () => numPos(1), wheel.num[1]], ['orn', () => ornPos(4), wheel.orn[4]]]) {
      const o = bodies.find((b) => b.type === t); cur = { x: o.x, y: o.y }; run(0.05); const cap = window.capturou;
      dispatchEvent(new MouseEvent('mousedown', { clientX: o.x, clientY: o.y })); const [x, y] = p(); dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y })); step(0.016); cur = { x, y };
      now += 0; hist = []; moves = [[performance.now() - 500, x, y]]; dispatchEvent(new MouseEvent('mouseup')); r.push(cap && l.on && !bodies.includes(o));
    }
    use(cats[0]); drag = cat; cat.mode = 'held'; const [x, y] = cabPt(2, 0, 24); cat.x = x; cat.y = y + 14 * K; cursor = { x, y }; moves = [[performance.now() - 500, x, y]]; release();
    const seat = cat.mode === 'ride' && cat.ride.i === 2; run(1); return [r[0] && r[1] && seat && cat.mode === 'ride', `número=${r[0]} lâmpada=${r[1]} gato na cabine=${seat}`];
  },
  soneca() {
    reset({ coat: 'siames' }); W1.idle = 300;
    const a = run(60, null, () => cat.goal === 'sleep'); run(4);
    W1.idle = 0; run(8); const b = cat.task !== 'quiet';
    W1.idle = 300; run(60, null, () => cat.goal === 'sleep'); run(5);
    return [a && b, 'dormiu e acordou'];
  },
  arranhar() {
    reset(); const n = scratchSpots().length; start('teste', (function* () { yield* scratchWindow(scratchSpots().find((s) => s.id === 'B' && s.key === 'floor')); stay(); })());
    const ok = run(30, null, () => marks.length >= 3); run(0.1);
    const keep = marks, b = W1.wins.pop(); push(); render(); const gone = marks.every((m) => m.id !== 'B'); W1.wins.push(b); push(); marks = keep;
    return [n > 0 && ok && gone, `${n} lugares, ${marks.length} marcas, somem ao fechar=${gone}`];
  },
  seguir() {
    reset(); start('teste', follow(60)); cur = { x: 1100, y: 600 }; run(9); const a = Math.abs(cat.x - 1100) < 75;
    cur = { x: 300, y: 600 }; run(12); return [a && Math.abs(cat.x - 300) < 75 && cat.goal === 'loaf', 'foi e voltou atrás do mouse'];
  },
  espichar() { reset(); stay(); run(5, (t) => { cur = { x: cat.x + Math.sin(t * 9) * 25, y: cat.y - 20 }; }); return [cat.goal === 'sprawl', cat.goal]; },
  vaso() { reset(); put('A', 700); spawn('plant', 790, 300); run(0.5); start('teste', pushMug()); const ok = run(40, null, () => parts.some((p) => p.kind === 'shard')); run(0.15); return [ok, 'derrubou o vaso']; },
  mouse() { // segura, balança e solta em movimento, como uma pessoa
    reset({ toss: true }); stay(); const x = cat.x; cur = { x, y: cat.y - 30 }; run(0.1); const cap = window.capturou;
    dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: cat.y - 30 })); const held = cat.mode === 'held';
    for (let i = 0; i < 12; i++) { cur = { x: x + i * 35, y: 500 - i * 8 }; dispatchEvent(new MouseEvent('mousemove', { clientX: cur.x, clientY: cur.y })); run(0.016); }
    dispatchEvent(new MouseEvent('mouseup')); const v = Math.round(cat.vx); run(0.1);
    return [cap && held && cat.toss && v > 1500, `segurou e soltou a ${v} px/s`];
  },
  parede() { reset(); launch(2800, -500); const ok = run(3, null, () => cat.mode === 'splat'); run(0.2); return [ok && parts.some((q) => q.kind === 'crack') && parts.some((q) => q.kind === 'burst'), 'esborrachou na parede']; },
  escorrega() { reset(); cat.y = 400; launch(-2600, -300); run(3, null, () => cat.mode === 'splat'); const y = cat.y; run(1.2); const d = cat.y - y; const ok = run(12, null, () => cat.mode === 'ground'); return [d > 40 && ok, `escorregou ${Math.round(d)} px e pousou em ${cat.key}`]; },
  teto() { reset(); launch(150, -2600); const ok = run(3, null, () => cat.mode === 'splat'); run(0.1); return [ok && cat.y < 120, 'bateu no teto']; },
  quicar() { reset(); cat.x = 900; launch(850, -800); let sp = false; const ok = run(10, () => { sp ||= cat.mode === 'splat'; }, () => cat.mode === 'ground'); return [ok && !sp && cat.landed > 0, `quicou ${cat.landed}x sem esborrachar`]; },
  janela() { reset(); cat.x = 1150; cat.y = 480; launch(-2200, -150); const ok = run(2, null, () => cat.mode === 'splat'); run(0.15); return [ok && cat.x > 840 && cat.x < 870, 'bateu na lateral da janela em x=' + Math.round(cat.x)]; },
  grudado() { // a janela desce com o gato esborrachado nela
    reset(); cat.x = 1150; cat.y = 560; launch(-2600, -100); const ok = run(2, null, () => cat.mode === 'splat'); W1.wins[0].y += 250; let y = 0; run(1, () => { y = Math.max(y, cat.y); });
    return [ok && y <= 681, `esborrachou=${ok}, ponto mais baixo ${Math.round(y)}`];
  },
  boliche() { reset({ wheel: true }); W1.wins = []; run(0.1); cat.x = 500; spawn('yarn', 600, 640); run(0.5); cat.x = 500; cat.y = 650; launch(2400, -260); let hit = false; run(1, () => { hit ||= bodies.some((b) => b.type === 'yarn' && Math.abs(b.x - 600) > 60); }); reset({ wheel: true }); W1.wins = []; run(0.1); cat.x = 640; cat.y = wy(geo.hub) + 14 * K; launch(2200, -200); let sp = 0; run(1.5, () => { sp = Math.max(sp, Math.abs(wheel.va)); }); const n = wheel.num.filter((o) => !o.on).length; return [hit && n >= 2 && sp > 0.5, `novelo=${hit} números derrubados=${n} giro=${sp.toFixed(2)}`]; },
  tonto() { reset(); launch(2500, -600); const ok = run(15, null, () => cat.goal === 'dizzy'); run(0.9); const still = cat.goal === 'dizzy'; run(0.1); return [ok && still && Math.abs(cat.rot) < 0.05, 'ficou tonto e de pé']; },
  bordas() { // destinos colados nas paredes do monitor
    const bad = [];
    for (const side of [0, 1280]) {
      for (const [n, f] of Object.entries({
        andar: () => start('teste', (function* () { yield* walkTo(side); stay(); for (;;) yield; })()),
        seguir: () => { cur = { x: side, y: 600 }; start('teste', follow(8)); },
        laser: () => { cur = { x: side, y: 660 }; laserOn = true; },
        peixe: () => spawn('fish', side ? 1276 : 4, 600),
        chamar: () => { cur = { x: side, y: 600 }; emit('cmd', { c: 'call' }); },
        janela: () => { W1.wins = [{ id: 'A', x: side ? 900 : -10, y: 500, w: 400, h: 150 }]; run(0.1); attach(surf.get('A')); cat.x = side ? 1200 : 80; start('teste', (function* () { yield* travel('floor', side ? 1270 : 10); stay(); for (;;) yield; })()); },
      })) { reset(); f(); run(16); if (marched) bad.push(n + (side ? ' dir' : ' esq')); }
    }
    marched = ''; return [!bad.length, bad.length ? 'preso em: ' + bad.join(', ') : 'nunca fica marchando na parede'];
  },
  amontoado() { // seis gatos empilhados: pega o que aparece na frente, não um escondido
    reset({ toss: true }); syncCats(BANDO); run(1);
    cats.forEach((c, i) => { use(c); attach(surf.get('floor')); c.x = 600 + i * 9; c.face = 1; stay(); }); use(cats[0]); run(0.3);
    const top = cats.find((c) => c.el === catBox.lastElementChild); cur = { x: top.x + 8, y: top.y - 14 * K * top.B.scale }; run(0.05);
    dispatchEvent(new MouseEvent('mousedown', { clientX: cur.x, clientY: cur.y })); const got = drag; dispatchEvent(new MouseEvent('mouseup')); run(0.2);
    cur = { x: 300, y: 600 }; run(0.05); const empty = hit();
    return [got === top && !empty, `pegou o da frente=${got === top}, clique no vazio passa=${!empty}`];
  },
  forca() { // a força vem do mouse de verdade; parar antes de soltar não arremessa
    reset({ toss: true }); stay(); run(0.2); const M = (n, x, y, t) => dispatchEvent(Object.defineProperty(new MouseEvent(n, { clientX: x, clientY: y }), 'timeStamp', { value: t }));
    const x = cat.x, y = cat.y - 15 * K; cur = { x, y }; run(0.05); M('mousedown', x, y, 1000);
    for (let i = 1; i <= 6; i++) { M('mousemove', x + i * 20, y - i * 4, 1000 + i * 16); run(0.016); }
    M('mouseup', x + 120, y - 24, 1100); const v = Math.round(cat.vx); run(3, null, () => cat.mode === 'ground'); run(0.5);
    cur = { x: cat.x, y: cat.y - 15 * K }; run(0.05); M('mousedown', cur.x, cur.y, 5000); M('mousemove', cur.x + 100, cur.y, 5016); M('mouseup', cur.x + 100, cur.y, 5300);
    return [v > 1100 && v < 1400 && cat.task !== 'toss', `soltou a ${v} px/s; parado antes de soltar: ${cat.task}`];
  },
  sair() { // vai conhecer o monitor da direita, andando
    reset({ doors: { l: false, r: true } }); let ok = false; for (let i = 0; i < 6 && !ok; i++) { start('t', wander()); ok = run(25, null, () => enviado.leave.length > 0); }
    const m = enviado.leave[0] || {}; return [ok && m.side === 1 && m.walk && !cats.length, `saiu pela ${m.side > 0 ? 'direita' : '?'} andando=${m.walk}`];
  },
  chegar() { // chega pela esquerda, andando, e outro chega voando
    reset(); emit('enter', { id: 2, from: 'l', y: 500, vx: 0, vy: 0, walk: true }); emit('settings', { ...settings, cats: BANDO.slice(0, 2), home: [1, 2] });
    const c = cats.find((q) => q.id === 2), a = c.x < 30 * K && c.mode === 'ground'; run(4); const b = c.x > 60 && c.x < 600;
    emit('enter', { id: 3, from: 'r', y: 400, vx: 2200, vy: -300, toss: true }); emit('settings', { ...settings, cats: BANDO.slice(0, 3), home: [1, 2, 3] });
    const d = cats.find((q) => q.id === 3), e = d.vx < -1000 && !!d.toss; run(6, null, () => d.mode === 'ground');
    return [a && b && e && d.mode === 'ground', `entrou na borda=${a} andou para dentro=${b} voando para a esquerda=${e}`];
  },
  volta() { // o outro monitor não estava disponível: o programa devolve o gato para a mesma tela, e ele não pode sumir
    reset({ doors: { l: false, r: true } }); cat.y = 400; launch(2600, -200); const sent = run(2, null, () => enviado.leave.length > 0), m = enviado.leave[0] || {};
    emit('enter', { id: m.id, from: 'r', y: m.y, vx: -m.vx * 0.5, vy: m.vy, toss: true, walk: false }); emit('settings', { ...settings, home: [m.id] });
    const back = cats.some((c) => c.id === m.id); run(4);
    emit('world', { doors: { l: false, r: false } }); const closed = !door(1);
    return [sent && back && cats.length === 1 && closed, `saiu=${sent} voltou=${back} porta fechada pelo vizinho escondido=${closed}`];
  },
  voar() { // arremessado na direção de outro monitor, passa em vez de bater
    reset({ doors: { l: true, r: false } }); cat.y = 400; launch(-2600, -200); const ok = run(2, null, () => enviado.leave.length > 0) && enviado.leave[0].toss;
    reset({ doors: { l: true, r: false } }); cat.y = 400; launch(2600, -200); const wall = run(2, null, () => cat.mode === 'splat');
    return [ok && wall, `atravessou à esquerda=${ok}, bateu na parede da direita=${wall}`];
  },
  arrastar() { // levado com o mouse até o outro monitor
    reset({ toss: true, doors: { l: false, r: true } }); stay(); run(0.2); cur = { x: cat.x, y: cat.y - 15 * K }; run(0.05);
    dispatchEvent(new MouseEvent('mousedown', { clientX: cur.x, clientY: cur.y })); for (let i = 1; i < 10; i++) { cur = { x: cur.x + 90, y: cur.y }; dispatchEvent(new MouseEvent('mousemove', { clientX: cur.x, clientY: cur.y })); run(0.016); }
    cur = { x: 1300, y: 500 }; dispatchEvent(new MouseEvent('mousemove', { clientX: 1300, clientY: 500 })); dispatchEvent(new MouseEvent('mouseup', { clientX: 1300, clientY: 500 }));
    return [enviado.leave.length === 1 && !cats.length && !drag, 'soltou no outro monitor'];
  },
  semGatos() { // monitor sem gatos: brinquedos e comandos não quebram nada
    reset(); emit('settings', { ...settings, home: [] }); for (const c of ['fish', 'ball', 'rat', 'toss', 'scratch', 'call', 'mug', 'box', 'clear']) emit('cmd', { c }); emit('cmd', { c: 'tool', tool: 'laser' }); run(3); render();
    return [!cats.length && catBox.childElementCount === 0, 'nada quebrou'];
  },
  escalar() { // tenta subir pela borda da tela, escorrega e disfarça se lambendo
    reset(); put('floor', 300); let top = 680;
    start('t', (function* () { const w = climbSpots().find((o) => !o.id && o.side < 0); w.from = 'floor'; yield* climbWall(w); stay(); for (;;) yield; })());
    run(15, () => { if (cat.mode === 'climb') top = Math.min(top, cat.y); }, () => cat.task === 'teste' && cat.mode === 'ground'); run(0.1);
    return [680 - top > 25 * K && cat.key === 'floor' && seen.has('groom') && cat.x < 60, `subiu ${Math.round(680 - top)} px, voltou ao chão e se lambeu`];
  },
  escalarJanela() { // sobe pela lateral de uma janela até o alto dela
    let ok = false, n = 0;
    for (; n < 8 && !ok; n++) {
      reset(); W1.wins.unshift({ id: 'C', x: 700, y: 520, w: 300, h: 160 }); run(0.1); put('floor', 560); stay();
      start('t', (function* () { const w = climbSpots().find((o) => o.id === 'C' && o.side > 0); if (!w) return; w.from = 'floor'; yield* climbWall(w); stay(); for (;;) yield; })());
      run(10, null, () => cat.task === 'teste'); ok = cat.key === 'C' && seen.has('happy');
    }
    return [ok, `chegou no alto da janela (tentativa ${n})`];
  },
  carinhos() { // lambida, nariz com nariz, briga de mentirinha, bote no rabo e cochilo nas costas
    const two = (gap = 26) => { reset(); syncCats(BANDO.slice(0, 2)); run(2); cats.forEach((c, i) => { use(c); attach(surf.get('floor')); c.x = 500 + i * gap * K; c.face = i ? -1 : 1; start('idle', (function* () { pose('sit'); for (;;) yield; })()); }); use(cats[0]); run(0.2); return cats; };
    const got = {};
    let [a, b] = two(); let purr = false, hh = 0, gap = 99; start('t', groomFriend(b)); run(9, () => { purr ||= a.purr && b.purr; hh = Math.max(hh, parts.filter((q) => q.kind === 'heart').length); if (b.task === 'amigo') gap = Math.min(gap, Math.abs(a.x - b.x) / K); }); got.lambida = purr && hh > 0 && gap < 30; if (!got.lambida) got.info = [purr, hh, gap.toFixed(1), a.purr, b.purr, a.task, b.task].join();
    [a, b] = two(); start('t', boop(b)); let hearts = 0, touch = 99; run(6, () => { hearts = Math.max(hearts, parts.filter((q) => q.kind === 'heart').length); if (hearts) touch = Math.min(touch, Math.abs(headAt(a)[0] - headAt(b)[0]) / K); }); got.nariz = hearts > 0 && touch < 16;
    [a, b] = two(); start('t', headRub(b)); let rub = 0; run(9, () => { if (b.task === 'amigo' && Math.abs(a.x - b.x) < 12 * K) rub++; }); got.rocar = rub > 10;
    [a, b] = two(); start('t', brawl(b)); let dust = 0, hidden = false, rear = false; run(8, () => { render(); dust = Math.max(dust, parts.filter((q) => q.kind === 'dust').length); hidden ||= a.el.style.visibility === 'hidden' && b.el.style.visibility === 'hidden'; rear ||= typeof b.goal === 'object' && b.goal.cy === POSES.rear.cy; }); render(); got.briga = dust > 5 && hidden && rear && a.el.style.visibility === '' && b.el.style.visibility === '';
    [a, b] = two(60); b.face = -1; start('t', pounce(b)); let jumped = false; run(6, () => { jumped ||= b.mode === 'air'; }); got.bote = jumped && seen.has('jump'); if (!got.bote) got.boteInfo = [...seen].join() + ' ' + b.task + ' ' + a.task + ' ' + Math.round(a.x) + ' ' + Math.round(b.x);
    [a, b] = two(40); use(b); start('dorme', nap(() => false)); use(a); run(2.5); start('t', perchNap(b)); let up = 0; run(8, () => { if (a.mode === 'perch') up += 0.016; });
    const high = a.y < b.y - 10 * K; use(b); start('acorda', (function* () { yield* act('stand', 1); yield* stroll(); })()); run(3); got.costas = up > 3 && high && a.mode !== 'perch';
    return [Object.values(got).every(Boolean), JSON.stringify(got)];
  },
  manias() { // rabo, pãozinho e bocejo
    reset(); put('floor', 640); start('t', chaseTail()); let flips = 0, f = cat.face, thin = 1, far = 0; const x0 = cat.x; run(5, () => { if (cat.task !== 't') return; if (cat.face !== f) { flips++; f = cat.face; } thin = Math.min(thin, cat.sq.x); far = Math.max(far, Math.abs(cat.x - x0)); });
    const rabo = seen.has('tail') && (seen.has('dizzy') || seen.has('groom')) && flips >= 2 && flips <= 6 && thin < 0.5 && cat.sq.x === 1 && far < 12 * K;
    seen = new Set(); let purr = false; start('t', knead()); run(6, () => { purr ||= cat.purr; }); const pao = seen.has('knead1') && seen.has('knead2') && purr;
    seen = new Set(); start('t', yawn()); run(3); return [rabo && pao && seen.has('yawn'), `rabo=${rabo} (giros=${flips} fino=${thin.toFixed(2)} longe=${(far / K).toFixed(1)} fim=${cat.sq.x} ${[...'tail dizzy groom'.split(' ')].map((k) => k + ':' + seen.has(k)).join(',')}) pãozinho=${pao} bocejo=${seen.has('yawn')}`];
  },
  enfeite() { // patadas numa lâmpada do fio até derrubar, e depois brinca com ela
    reset({ wheel: true }); put('floor', 400); run(0.3); start('t', batOrnament());
    const t = touch('orn'), fell = run(30, null, () => { t(); return bodies.some((b) => b.type === 'orn'); }); const hit = run(20, null, t);
    return [fell && hit, `derrubou=${fell} brincou com ela=${hit}`];
  },
  brinquedoVai() { // a bolinha rola para o monitor vizinho e chega do outro lado
    reset({ doors: { l: false, r: true } }); cat.x = 200; stay(); spawn('ball', 1150, 600, { vx: 700 }); const went = run(3, null, () => enviado.leave.some((m) => m.toy && m.toy.type === 'ball'));
    emit('enter', { toy: { type: 'yarn', c: 0 }, from: 'l', y: 500, vx: 400, vy: -100 }); const y = body('yarn'); run(2);
    return [went && !body('ball') && y && y.x > 20 && y.key === 'floor', `foi=${went} chegou novelo em x=${y && Math.round(y.x)}`];
  },
  vez() { // três gatos e uma bolinha: um brinca, os outros fazem outra coisa (assistir, roubar, passar)
    reset(); syncCats(BANDO.slice(0, 3)); run(2); emit('cmd', { c: 'ball' }); let both = 0, other = new Set();
    run(60, () => { const on = cats.filter((c) => c.task === 'idle' && c.act === 'ball').length; if (on > 1) both += 0.016; for (const c of cats) other.add(c.act); });
    other.delete('ball'); other.delete(''); return [both < 1.5 && other.size >= 3, `dois na mesma bolinha por ${both.toFixed(1)} s; outros: ${[...other].join()}`];
  },
  laserGrupo() { // seis gatos e o laser: nem todos correm atrás
    reset(); syncCats(BANDO); run(3); emit('cmd', { c: 'tool', tool: 'laser' }); let max = 0, watch = 0;
    run(20, (t) => { cur = { x: 700 + Math.sin(t) * 300, y: 650 }; const h = cats.filter((c) => c.task === 'laser').length; max = Math.max(max, h); if (cats.some((c) => c.task === 'olha')) watch++; });
    emit('cmd', { c: 'tool', tool: null }); return [max >= 1 && max <= 4 && watch > 0, `caçando ao mesmo tempo no máximo ${max}; assistindo=${watch > 0}`];
  },
  jeitos() { // personalidade muda o que cada um escolhe fazer
    reset(); put('floor', 640); const count = (mood) => { cat.mood = mood; const n = {}; for (let i = 0; i < 400; i++) { const g = idle(); g.next(); n[cat.act] = (n[cat.act] || 0) + 1; attach(surf.get('floor')); cat.x = 640; } return n; };
    const d = count('dorminhoco'), b = count('brincalhao'), a = count('aventureiro'), sleepy = (n) => (n.nap || 0) + (n.loaf || 0) + (n.knead || 0);
    return [sleepy(d) > 2 * sleepy(b) && (b.zoom || 0) > (d.zoom || 0) && (a.climb || 0) > (d.climb || 0), `cochilos: dorminhoco ${sleepy(d)} x brincalhão ${sleepy(b)}; escaladas: aventureiro ${a.climb || 0} x dorminhoco ${d.climb || 0}`];
  },
  correr() { // bolinha rápida: o gato corre colado nela e empurra; nada de tapa no vazio
    reset(); W1.wins = []; run(0.1); put('floor', 300); const b = spawn('ball', 380, 600, { vx: 520 }); run(0.6); start('t', playYarn('ball'));
    let along = 0, far = 0, push = 0, used = b.used;
    run(12, () => { const d = Math.abs(b.x - cat.x); if (cat.goal === 'run' && d < 70 * K && Math.abs(b.vx) > 35 * K) along++; if (['bat', 'batlow'].includes(cat.goal) && d > 60 * K) far++; if (b.used !== used) { used = b.used; push++; } });
    return [along > 40 && far === 0 && push > 0, `correu junto ${along} quadros, empurrou ${push}x, tapas no vazio ${far}`];
  },
  usuario() { // como o usuário usa: dois gatos, roda-gigante, caixinha, brinquedos e laser aparecendo; clique testado a cada quadro
    reset({ wheel: true, box: 'desk', toss: true, cats: [{ id: 1, breed: 'mainecoon', coat: 'siames', mood: 'brincalhao' }, { id: 2, breed: 'munchkin', coat: 'laranja', mood: 'dorminhoco' }] });
    syncCats(settings.cats); run(2); let bad = 0, frames = 0;
    for (let m = 0; m < 40; m++) {
      const r = Math.random();
      if (r < 0.15) emit('cmd', { c: pick(['ball', 'rat', 'yarn', 'fish', 'mug']) });
      else if (r < 0.2) emit('cmd', { c: 'tool', tool: pick(['laser', 'wand', null]) });
      else if (r < 0.25) emit('cmd', { c: 'clear' });
      else if (r < 0.3) W1.wins[0].x = rnd(100, 700);
      run(30, (t) => { if (laserOn || wandOn) cur = { x: 640 + Math.sin(t) * 400, y: 600 + Math.cos(t * 1.3) * 80 }; else if (Math.random() < 0.02) { const c = pick(cats); cur = { x: c.x, y: c.y - 14 * K }; } frames++; try { hit(); if (frames % 6 === 0) render(); } catch (e) { bad++; throw e; } });
    }
    emit('cmd', { c: 'tool', tool: null });
    return [!bad, '20 min simulados com os gatos do usuário, ' + frames + ' quadros'];
  },
  viradas() { // quantas vezes cada gato vira de lado por atividade (vai e vem sem sair do lugar?)
    reset({ wheel: true, cats: [{ id: 1, breed: 'mainecoon', coat: 'siames' }, { id: 2, breed: 'munchkin', coat: 'laranja' }] }); syncCats(settings.cats); run(1);
    const F = {}, st = new Map();
    run(1200, () => { for (const c of cats) { const k = c.task + ':' + (c.act || '') + (typeof c.goal === 'string' ? '/' + c.goal : ''); const o = (F[k] ||= { n: 0, t: 0 }); o.t += dt; const p = st.get(c); if (p !== undefined && p !== c.face) o.n++; st.set(c, c.face); } });
    const top = Object.entries(F).filter(([, o]) => o.t > 3).map(([k, o]) => [k, +(o.n / o.t * 60).toFixed(1), Math.round(o.t)]).sort((a, b) => b[1] - a[1]).slice(0, 12);
    return [true, top.map((x) => x[0] + ' ' + x[1] + '/min (' + x[2] + 's)').join(' | ')];
  },
  dbgorn() { // depuração: por que vira tanto brincando com o enfeite
    reset({ wheel: true }); put('floor', 400); run(0.3); start('t', batOrnament()); run(30, null, () => bodies.some((b) => b.type === 'orn'));
    const out = []; let f = cat.face, prevVx = 0;
    run(25, () => { const y = bodies.find((b) => b.type === 'orn'); if (!y) return; if (cat.face !== f) { out.push(cat.task + '/' + (typeof cat.goal === 'string' ? cat.goal : 'pose') + ' dx=' + Math.round((y.x - cat.x) / K) + ' vx=' + Math.round(y.vx / K) + ' key=' + (y.key ? 1 : 0)); f = cat.face; } });
    return [true, out.length + ' viradas: ' + out.slice(0, 25).join(' ; ')];
  },
  arrastarRoda() { // o usuário leva a roda pelo aro, com gatos nela; o vão entre os raios deixa o clique passar
    reset({ wheel: true }); W1.wins = []; syncCats(BANDO.slice(0, 2)); run(0.5); use(cats[1]); cat.x = wheel.x; cat.y = wy(shelfUp()) - geo.dh * K - 5; fallOff(); use(cats[0]); attach(surf.get('floor')); start('t', rideWheel('in')); run(40, null, () => cats[0].mode === 'ride');
    const at = (x, y) => { cur = { x, y }; run(0.05); return window.capturou; }, ev = (n) => dispatchEvent(new MouseEvent(n, { clientX: cur.x, clientY: cur.y }));
    const rimAt = () => { for (let a = 0; a < 6.28; a += 0.05) { const x = wheel.x + Math.sin(a) * geo.R * K, y = wy(geo.hub + Math.cos(a) * geo.R); cursor = { x, y }; if (overWheel() && hit() === wheel) return [x, y]; } };
    const hole = [0.5, 0.65, 0.8, 2.3, 2.5, 3.9, 5.5].every((a) => at(wheel.x + Math.sin(a) * geo.R * 0.68 * K, wy(geo.hub + Math.cos(a) * geo.R * 0.68))), rim = at(...rimAt()), x0 = wheel.x, up = ['shelf', 'num'].includes(cats[1].key); ev('mousedown'); const got = drag === wheel;
    for (let i = 0; i < 25; i++) { cur = { x: cur.x - 12, y: cur.y }; ev('mousemove'); run(0.016); } ev('mouseup'); const went = x0 - wheel.x, along = cats[0].mode === 'ride' && Math.abs(cats[0].x - pivot(cats[0].ride.i)[0]) < 40 * K, kept = !up || cats[1].mode !== 'ground' || cats[1].key === 'floor' || Math.abs(cats[1].x - wheel.x) < (geo.shelf + 8) * K;
    const x1 = wheel.x; run(1); const stays = Math.abs(wheel.x - x1) < 1 && settings.wheelPos === 'free'; emit('settings', { ...settings, wheelPos: 'right' }); run(0.1); const back = Math.abs(wheel.x - world.W * 0.72) < 30;
    W1.wins = [{ id: 'M', x: -7, y: -7, w: 1294, h: 687 }]; run(0.2); render(); const p = rimAt(); W1.wins = [];
    return [!hole && rim && got && Math.abs(went - 300) < 2 && along && kept && stays && back && !p, `vão livre=${!hole} pegou=${got} andou ${went.toFixed(0)} px, gato junto=${along}/${kept} ficou=${stays} volta pelo menu=${back} atrás de janela não pega=${!p}`];
  },
  roda() { // a roda fica atrás das janelas, chega à metade da tela e só aparece onde nada a tapa
    reset({ wheel: true }); W1.wins = []; run(0.2); render(); const h = 680 - (680 - (geo.hub + geo.R) * K), half = Math.abs(680 - h - 360) < 24, free = getComputedStyle(wheelEl).display === 'block' && !wheelEl.style.clipPath && surf.has('cab0') && surf.has('shelf');
    start('t', rideWheel('in')); run(40, null, () => cat.mode === 'ride'); spawn('num', 300, 600, { c: 0 }); run(1);
    W1.wins = [{ id: 'M', x: -7, y: -7, w: 1294, h: 687 }]; run(3, null, () => cat.key === 'floor'); render(); const o = bodies.find((b) => b.type === 'num'); cur = { x: o.x, y: o.y }; run(0.1);
    const max = !wheel.vis && wheelEl.style.display === 'none' && !surf.has('cab0') && !surf.has('shelf') && cat.key === 'floor' && !window.capturou;
    settings.wheelFront = true; run(0.1); render(); const front = wheel.vis && surf.has('shelf'); settings.wheelFront = false;
    W1.wins = [{ id: 'M', x: 955, y: 300, w: 400, h: 250 }, { id: 'N', x: 700, y: 420, w: 300, h: 100 }]; run(0.1); render();
    const part = wheel.vis && wheelEl.style.clipPath.startsWith('path') && !wheelClear() && !surf.has('shelf');
    return [free && half && max && front && part, `livre=${free} metade da tela=${half} maximizada=${max} por cima=${front} parcial=${part}`];
  },
  gatos() { // seis raças ao mesmo tempo; depois retira quatro
    reset(); syncCats(BANDO); run(4); render(); const n = catBox.childElementCount;
    cats.forEach((c, i) => { use(c); attach(surf.get('floor')); c.x = 120 + i * 200; c.face = 1; start('t', (function* () { pose(i % 2 ? 'sit' : 'stand'); for (;;) yield; })()); }); use(cats[0]); run(0.6);
    const names = new Set(cats.map((c) => c.B)).size;
    foto = () => { syncCats(BANDO.slice(0, 2)); render(); return catBox.childElementCount === 2 && cats.length === 2; };
    return [n === 6 && names === 6, `${n} gatos, ${names} raças`];
  },
  retirar() { const ok = foto(); run(2); syncCats(BANDO.slice(1, 3)); run(8, null, () => cats.every((c) => c.mode === 'ground')); return [ok && cats.map((c) => c.id).join() === '2,3' && cats.every((c) => c.mode === 'ground'), 'retirou e acrescentou sem sobras']; },
  amigos() { reset(); syncCats(BANDO.slice(0, 3)); run(2); const did = new Set(); for (let i = 0; i < 80 && !(did.has('foge') && did.has('happy')); i++) { use(cats[0]); if (cat.mode === 'ground') start('visita', visit()); run(9, () => { if (cats[0].task === 'visita') did.add(cats[0].goal); if (cats.some((c) => c.task === 'foge')) did.add('foge'); }); } return [did.has('foge') && did.has('happy'), 'cabeçada e pega-pega']; },
  strike() { reset(); syncCats(BANDO.slice(0, 3)); run(3); cats.forEach((c, i) => { use(c); attach(surf.get('floor')); c.x = 300 + i * 260; stay(); }); use(cats[0]); launch(2600, -120); const hit = run(1.5, null, () => cats[1].task === 'toss'); return [hit, 'um gato derrubou o outro']; },
  economia() { reset(); run(1); start('t', nap(() => false)); let z = 0; for (let i = 0; i < 20; i++) { run(1); render(); z = Math.max(z, puffsLayer.childElementCount); } return [z > 0 && stage.width === 1, `Z na tela=${z}, tela grande desligada=${stage.width === 1}`]; },
  divide() { reset(); syncCats(BANDO.slice(0, 3)); run(3); spawn('fish', 500, 600); spawn('fish', 800, 600); const two = run(20, null, () => new Set(bodies.filter((b) => b.by && b.by.task === 'fish').map((b) => b.by)).size === 2); const ok = run(40, null, () => !bodies.length); return [two && ok, `dois comendo=${two} acabou=${ok} ` + cats.map((c) => c.task + '/' + c.goal + '/' + Math.round(c.x)).join(' ') + ' ' + bodies.map((b) => Math.round(b.x) + JSON.stringify(b.no || {})).join()]; },
  bolinha() { reset(); emit('cmd', { c: 'ball' }); let up = 0, v0 = 0; const t = touch('ball'); let ok = false; run(25, () => { const b = body('ball'); if (b) { if (v0 > 0 && b.vy < 0) up++; v0 = b.vy; } ok ||= t(); }); run(0.15); return [ok && up >= 3, `quicou ${up}x e o gato bateu nela`]; },
  ratinho() { reset(); emit('cmd', { c: 'rat' }); const ok = run(25, null, () => (body('rat') || {}).hits > 0); run(0.2); const h = body('rat').hits; run(30); return [ok && body('rat').vx === 0, `pego ${h}x, parou quando a corda acabou`]; },
  varinha() { reset(); syncCats(BANDO.slice(0, 2)); run(2); emit('cmd', { c: 'tool', tool: 'wand' }); feather.hits = 0; let air = 0; run(25, (t) => { cur = { x: 900 + Math.sin(t * 0.8) * 60, y: 480 }; if (cats.some((c) => c.mode === 'air' && c.task === 'laser')) air++; }); const ok = run(20, null, () => cats.some((c) => c.mode === 'air' && Math.abs(c.vy) < 200)); return [ok && air > 0 && feather.hits > 0, `saltou e acertou a pena ${feather.hits}x`]; },
  caixa() { // clicar na caixinha abre; escolher põe o brinquedo na mão; soltar arremessa
    reset({ box: 'desk' }); W1.wins = []; render(); const ghost = stage.getContext('2d').getImageData(0, 0, stage.width, stage.height).data.some((v) => v); cat.x = 300; attach(surf.get('floor')); cat.x = 300; stay(); run(0.2); cur = { x: box.x, y: 670 }; run(0.05); const cap = window.capturou;
    const ev = (n, t = window) => t.dispatchEvent(new MouseEvent(n, { clientX: cur.x, clientY: cur.y, bubbles: true }));
    ev('mousedown'); ev('mouseup'); const opened = !!panel, n = panel ? panel.el.querySelectorAll('.toy').length : 0;
    const t = panel.el.querySelector('[data-toy=ball]'), q = t.getBoundingClientRect(); cur = { x: q.x + 20, y: q.y + 20 }; run(0.05);
    ev('mousedown', t); const held = drag && drag.type === 'ball' && !panel;
    for (let i = 0; i < 8; i++) { cur = { x: cur.x - 14, y: cur.y - 4 }; ev('mousemove'); run(0.016); }
    ev('mouseup'); const v = Math.round(body('ball').vx); run(0.3);
    cur = { x: box.x, y: 670 }; run(0.05); ev('mousedown'); for (let i = 0; i < 10; i++) { cur = { x: cur.x - 20, y: 670 }; ev('mousemove'); run(0.016); } ev('mouseup');
    const moved = Math.abs(enviado.save.boxX - (1152 - 200) / 1280) < 0.02; openPanel(700, 500); cur = { x: 700, y: 400 }; run(0.1);
    return [!ghost && cap && opened && n === 8 && held && v < -400 && moved, `abriu=${opened} itens=${n} na mão=${held} soltou a ${v} px/s, caixa mudou de lugar=${moved}`];
  },
  atalho() {
    reset(); emit('cmd', { c: 'box' }); const a = !!panel; emit('cmd', { c: 'box' }); const b = !panel; emit('cmd', { c: 'box' });
    cur = { x: 100, y: 600 }; run(2); const c = !panel; setTool('laser'); emit('cmd', { c: 'box' });
    return [a && b && c && !laserOn && enviado.tool === null && !panel, 'abre, fecha, some sozinho e guarda o laser'];
  },
  naCaixa() { reset({ box: 'desk' }); W1.wins = []; run(0.1); start('t', boxNap()); const ok = run(20, null, () => cat.key === 'box' && cat.goal === 'loaf'); run(1); const inBox = cat.key === 'box'; W1.wins = [{ id: 'M', x: -7, y: -7, w: 1294, h: 687 }]; run(2); render(); const gone = boxEl.style.display === 'none' && !surf.has('box') && cat.key === 'floor'; W1.wins = []; run(0.1); put('box', box.x); pose('loaf'); run(0.5); return [ok && inBox && gone, 'dormiu na caixa; some com janela maximizada']; },
  guardar() { reset({ tidy: 5 }); stay(); spawn('ball', 300, 600); spawn('mug', 900, 655); run(290); const a = bodies.length; run(30); render(); run(6); render(); const b = bodies.map((x) => x.type).join(); bodies = []; render(); run(5); render(); return [a === 2 && b === 'mug' && stage.width === 1, `antes=${a} depois=${b} tela=${stage.width}`]; },
  multidao() {
    reset({ wheel: true, box: 'desk', tidy: 5 }); syncCats(BANDO); const acts = new Set(), still = new Map();
    run(900, (t) => {
      if (t % 45 < 0.016) W1.wins[0] = { id: 'A', x: rnd(50, 800), y: rnd(200, 500), w: 420, h: 260 };
      if (t % 60 < 0.016) emit('cmd', { c: pick(['ball', 'rat', 'fish', 'yarn', 'mug', 'call', 'toss']) });
      if (t % 100 < 0.016) emit('cmd', { c: 'tool', tool: [null, 'laser', null, 'wand'][Math.round(t / 100) % 4] });
      if (Math.random() < 0.002) cur = { x: rnd(0, 1280), y: rnd(0, 700) };
      for (const c of cats) {
        acts.add(c.act);
        if (![c.x, c.y, ...Object.values(c.cur)].every(Number.isFinite) || (c.y > 681 && c.mode !== 'ride') || c.x < 0 || c.x > 1280) throw Error('gato ' + c.id + ' fora: ' + c.x + ',' + c.y);
        const go = c.mode === 'ground' && ['walk', 'run'].includes(c.goal), [x, n] = still.get(c.id) || [0, 0], m = go && Math.abs(x - c.x) < 0.01 ? n + 1 : 0;
        still.set(c.id, [c.x, m]); if (m > 25) throw Error('marchando parado: ' + c.task + '/' + c.act + ' em ' + c.key);
      }
    });
    setTool(null); return [acts.has('visit') && acts.size > 11, `6 gatos por 15 min simulados, ${acts.size} ações`];
  },
  longo() {
    reset({ wheel: true, coat: 'frajola' });
    const acts = new Set(), keys = new Set(); let air = 0;
    run(1800, (t) => {
      if (t % 60 < 0.016) W1.wins[0] = { id: 'A', x: rnd(50, 800), y: rnd(200, 500), w: 420, h: 260 };
      if (t % 97 < 0.016) { emit('cmd', { c: 'mug' }); emit('cmd', { c: 'yarn' }); }
      if (Math.random() < 0.0008 && cat.mode === 'ground') launch(rnd(-3400, 3400), rnd(-3000, 300));
      acts.add(cat.act); keys.add(cat.key);
      if (cat.y > 681 || cat.x < 0 || cat.x > 1280) throw Error('fora da tela ' + cat.x + ',' + cat.y);
      air = ['ground', 'ride'].includes(cat.mode) ? 0 : air + 0.016; if (air > 16) throw Error('preso no ar: ' + cat.mode);
    });
    if (marched) return [false, 'andou sem sair do lugar: ' + marched];
    return [keys.has('A') && keys.has('B') && acts.size > 9, `30 min simulados: ${acts.size} ações, pisou em ${[...keys].filter(Boolean).join(' ')}`];
  },
};
const tile = (x, y, w, h, css) => `<div style="position:absolute;box-sizing:border-box;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}"></div>`;
// Sorteios com semente: uma falha rara pode ser repetida com npm run cena -- cena semente=123
function testar(n, seed) {
  let z = seed >>> 0;
  Math.random = () => { z = (z + 0x6d2b79f5) | 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let res;
  try { res = C[n](); } catch (e) { return 'ERRO  ' + e.stack.split('\n').slice(0, 5).join(' < '); }
  const [ok, m] = res;
  boxes.innerHTML = [...W1.wins].reverse().map((w) => tile(w.x, w.y, w.w, w.h, 'background:#fff;border:1px solid #567;border-top:22px solid #2f5fa8')).join('')
    + W1.icons.map((i) => tile(i.x + 6, i.y + 6, 48, 40, 'background:#e7c45c;border-radius:4px')).join('') + tile(0, 680, 1280, 40, 'background:#223');
  return (ok ? 'OK    ' : 'FALHA ') + m;
}
0;
