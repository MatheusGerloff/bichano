'use strict';
// Janela de configurações. Cada mudança vale na hora; o programa principal confere e salva.
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
let data = null, shape = '', grabbing = false;

const select = (list, value, set, label) => {
  const s = el('select', { ariaLabel: label, onchange: () => set(list[s.selectedIndex][0]) }, ...list.map(([, t]) => el('option', { textContent: t })));
  s.selectedIndex = list.findIndex(([v]) => v === value);
  return s;
};
const saveCat = (id, patch) => cfg.set({ cats: data.settings.cats.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
function preview(cv, c) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  g.drawImage(drawCat(POSES.sit, c.coat, [0, 0], breedOf(c.breed, c.kitten)), -28, -42);
}
function catCard(c) {
  const cv = el('canvas', { width: 168, height: 126 });
  const name = el('input', { type: 'text', value: c.name, maxLength: 20, ariaLabel: 'Nome', onchange: () => saveCat(c.id, { name: name.value }) });
  const coats = el('div', { className: 'coats' }, ...CATALOG.coats.map(([k, t]) => {
    const q = COATS[k], b = el('button', { title: t, ariaLabel: t, ariaPressed: String(k === c.coat), onclick: () => saveCat(c.id, { coat: k }) });
    b.style.background = `linear-gradient(135deg, ${q.body} 50%, ${q.patch ? q.patch[0] : q.point || (q.belly === q.body ? q.dark : q.bib ? q.belly : q.dark)} 50%)`;
    return b;
  }));
  const kitten = el('input', { type: 'checkbox', checked: c.kitten, onchange: () => saveCat(c.id, { kitten: kitten.checked }) });
  const out = el('button', { textContent: 'Retirar', disabled: data.settings.cats.length < 2, onclick: () => cfg.set({ cats: data.settings.cats.filter((o) => o.id !== c.id) }) });
  preview(cv, c);
  return el('div', { className: 'cat' }, cv,
    el('label', { className: 'f' }, 'Nome', name),
    el('label', { className: 'f' }, 'Raça', select(CATALOG.breeds, c.breed, (v) => saveCat(c.id, { breed: v }), 'Raça')),
    el('label', { className: 'f', title: (CATALOG.moods.find((m) => m[0] === c.mood) || [])[2] || '' }, 'Jeito', select(CATALOG.moods.map((m) => [m[0], m[1]]), c.mood, (v) => saveCat(c.id, { mood: v }), 'Personalidade')),
    coats,
    el('div', { className: 'row' }, el('label', {}, kitten, ' Filhote'), out));
}
const opt = (title, hint, control) => { const s = el('small', { textContent: hint || '' }); return el('label', { className: 'opt' }, el('span', {}, title, s), control); };
const check = (key) => { const i = el('input', { type: 'checkbox', checked: data.settings[key], onchange: () => cfg.set({ [key]: i.checked }) }); return i; };

function hotkeyButton() {
  const s = data.settings, show = (k) => (k ? k.replace('Control', 'Ctrl').replace('Space', 'Espaço') : 'Nenhum');
  const b = el('button', { id: 'key', textContent: grabbing ? 'Aperte as teclas...' : show(s.hotkey), onclick: () => { grabbing = true; b.textContent = 'Aperte as teclas...'; } });
  b.onblur = () => { grabbing = false; b.textContent = show(data.settings.hotkey); };
  b.onkeydown = (e) => {
    if (!grabbing) return;
    if (e.key === 'Tab') return;
    e.preventDefault();
    if (e.key === 'Escape') return b.blur();
    const m = /^(?:Key([A-Z])|Digit(\d)|(F\d{1,2})|(Space))$/.exec(e.code), k = m && (m[1] || m[2] || m[3] || m[4]);
    if (!k) return;
    if (!e.ctrlKey && !e.altKey) { b.textContent = 'Use Ctrl ou Alt junto'; return; }
    grabbing = false;
    cfg.set({ hotkey: (e.ctrlKey ? 'Control+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + k });
  };
  const none = el('button', { textContent: 'Sem atalho', disabled: !s.hotkey, onclick: () => cfg.set({ hotkey: '' }) });
  return el('span', { className: 'row' }, b, none);
}
function show(d) {
  const focus = document.activeElement && document.activeElement.dataset.k;
  data = d;
  const s = d.settings, sig = JSON.stringify([s, d.hotkeyOk, d.login]);
  if (sig === shape) return; // nada mudou: não mexe no que a pessoa está usando
  shape = sig;
  $('count').textContent = `${s.cats.length} de ${CATALOG.max}`;
  $('cats').replaceChildren(...s.cats.map(catCard));
  $('add').disabled = s.cats.length >= CATALOG.max;

  const toys = el('div', { className: 'toys' }, ...CATALOG.toys.map(([id, t]) => {
    const i = el('input', { type: 'checkbox', checked: s.toys.includes(id), onchange: () => cfg.set({ toys: CATALOG.toys.map((x) => x[0]).filter((x) => (x === id ? i.checked : s.toys.includes(x))) }) });
    return el('label', {}, i, ' ' + t);
  }));
  const key = el('div', { className: 'opt' }, el('span', {}, 'Atalho do teclado', el('small', { className: d.hotkeyOk ? '' : 'bad', textContent: d.hotkeyOk ? 'Abre a caixa onde o mouse estiver. Com o laser ou a varinha na mão, guarda.' : 'Outro programa já usa este atalho. Escolha outro.' })), hotkeyButton());
  $('toysPanel').replaceChildren(toys, key,
    opt('Caixinha na tela', 'Clique nela para abrir; arraste para mudar de lugar.', select([['desk', 'Só na área de trabalho'], ['front', 'Sempre visível'], ['off', 'Não mostrar']], s.box, (v) => cfg.set({ box: v }), 'Caixinha na tela')),
    opt('Guardar brinquedos esquecidos', 'Economiza memória quando ninguém está brincando.', select([[5, 'Após 5 minutos'], [10, 'Após 10 minutos'], [30, 'Após 30 minutos'], [0, 'Nunca']], s.tidy, (v) => cfg.set({ tidy: v }), 'Guardar brinquedos esquecidos')));

  const wheel = s.wheel ? (s.wheelFront ? 'front' : 'desk') : 'off';
  const login = el('input', { type: 'checkbox', checked: d.login, disabled: !d.packaged, onchange: () => cfg.login(login.checked) });
  $('wheel').replaceChildren(
    opt('Mostrar', 'Os gatos passeiam nas cabines e derrubam o 2027.', select([['desk', 'Só na área de trabalho'], ['front', 'Sempre visível'], ['off', 'Sem roda-gigante']], wheel, (v) => cfg.set({ wheel: v !== 'off', wheelFront: v === 'front' }), 'Roda-gigante de Ano Novo')),
    ...(s.wheel ? CATALOG.wheel.map(([k, t, hint, , list]) => opt(t, hint, select(list, s[k], (v) => cfg.set({ [k]: v }), t))) : []));
  $('general').replaceChildren(
    opt('Tamanho dos gatos e objetos', '', select([[1.5, 'Pequeno'], [2, 'Médio'], [3, 'Grande']], s.size, (v) => cfg.set({ size: v }), 'Tamanho')),
    opt('Economia máxima', 'Menos quadros por segundo: gasta menos, com movimento menos suave.', check('eco')),
    opt('Sons', '', check('sound')),
    opt('Pegar e arremessar com o mouse', 'Desligado, os cliques passam pelos gatos.', check('toss')),
    opt('Efeitos de desenho animado', 'Balões de impacto e rachaduras.', check('toon')),
    opt('Aviso de novidades', 'Aparece quando o Bichano abre depois de atualizar.', select([['window', 'Janela com foto'], ['balloon', 'Só um balão'], ['off', 'Não avisar']], s.news, (v) => cfg.set({ news: v }), 'Aviso de novidades')),
    opt('Usar todos os monitores', 'Os gatos passeiam de um monitor para o outro. Cada monitor a mais usa uns 90 MB.', select([['all', 'Sim'], ['primary', 'Só o principal']], s.screens, (v) => cfg.set({ screens: v }), 'Monitores')),
    opt('Iniciar com o Windows', '', login));
  // Devolve o foco ao mesmo controle depois de redesenhar.
  let n = 0;
  for (const e of document.querySelectorAll('button,input,select')) { e.dataset.k = e.closest('.cat') ? 'c' + [...$('cats').children].indexOf(e.closest('.cat')) + '-' + [...e.closest('.cat').querySelectorAll('button,input,select')].indexOf(e) : e.id || 'g' + (n++); }
  if (focus) { const e = document.querySelector(`[data-k="${focus}"]`); if (e) e.focus({ preventScroll: true }); }
}
$('add').onclick = () => cfg.add();
cfg.on(show);
cfg.get().then(show);
