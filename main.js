const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, powerMonitor, globalShortcut } = require('electron');
const atualiza = require('./atualiza');
const path = require('path');
const fs = require('fs');
const win32 = require('./win32');
const CATALOG = require('./app/catalogo');
const telas = require('./telas');

if (!app.requestSingleInstanceLock()) app.exit(0);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Menos processos, menos memória: som e rede ficam dentro do processo principal (uns 30 MB a menos).
app.commandLine.appendSwitch('disable-features', 'AudioServiceOutOfProcess,SpareRendererForSitePerProcess,CalculateNativeWinOcclusion');
// O Windows não pode achar que a camada dos gatos está "coberta" e congelar o desenho dela.
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('enable-features', 'NetworkServiceInProcess2');

const SIZES = [[1.5, 'Pequeno'], [2, 'Médio'], [3, 'Grande']];
const DEFAULTS = {
  cats: [{ id: 1, name: 'Bichano', breed: 'comum', coat: 'laranja', kitten: false }],
  size: 2, sound: true, toss: true, toon: true, wheelFront: false, wheel: [11, 0].includes(new Date().getMonth()),
  box: 'desk', boxX: 0.93, wheelX: 0.72, hotkey: 'Control+Alt+B', toys: ['ball', 'laser', 'rat', 'wand', 'yarn', 'fish'], tidy: 10, eco: false, screens: 'all', news: 'window', ...Object.fromEntries(CATALOG.wheel.map((o) => [o[0], o[3]])),
};
const ids = (l) => l.map((x) => x[0]), bool = (v) => typeof v === 'boolean';
const KEY = /^(Control\+)?(Alt\+)?(Shift\+)?([A-Z0-9]|F[1-9]|F1[0-2]|Space)$/;
// Só entra na configuração o que faz sentido, venha do arquivo ou da janela.
const VALID = {
  ...Object.fromEntries(CATALOG.wheel.map((o) => [o[0], (v) => o[4].some((x) => x[0] === v)])), news: (v) => ['window', 'balloon', 'off'].includes(v),
  size: (v) => SIZES.some((x) => x[0] === v), sound: bool, toss: bool, toon: bool, wheel: bool, wheelFront: bool, eco: bool, wheelX: (v) => Number.isFinite(v) && v >= 0 && v <= 1,
  box: (v) => ['desk', 'front', 'off'].includes(v), screens: (v) => ['all', 'primary'].includes(v), boxX: (v) => Number.isFinite(v) && v >= 0 && v <= 1, tidy: (v) => [0, 5, 10, 30].includes(v),
  hotkey: (v) => v === '' || (typeof v === 'string' && KEY.test(v) && /Control|Alt/.test(v)),
  toys: (v) => Array.isArray(v) && v.every((t) => ids(CATALOG.toys).includes(t)),
  cats: (v) => Array.isArray(v) && v.length >= 1 && v.length <= CATALOG.max && new Set(v.map((c) => c && c.id)).size === v.length
    && v.every((c) => c && Number.isInteger(c.id) && typeof c.name === 'string' && ids(CATALOG.breeds).includes(c.breed) && ids(CATALOG.coats).includes(c.coat) && (c.mood === undefined || ids(CATALOG.moods).includes(c.mood))),
};
const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => VALID[k] && VALID[k](v))
  .map(([k, v]) => [k, k === 'cats' ? v.map((c) => ({ id: c.id, name: c.name.trim().slice(0, 20) || 'Gato', breed: c.breed, coat: c.coat, kitten: !!c.kitten, mood: c.mood || CATALOG.moods[(c.id - 1) % CATALOG.moods.length][0] })) : v]));

let tray, settings, cfgWin = null, tool = null, hotkeyOk = true, visible = true, locked = false;
const scr = new Map(), where = new Map(); // camada de cada monitor; monitor de cada gato
let doors = new Map(), mainId = null;
const file = () => path.join(app.getPath('userData'), 'config.json');
function load() {
  let o = {};
  try { o = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { /* primeira vez */ }
  if (!o.cats && ids(CATALOG.coats).includes(o.coat)) o.cats = [{ ...DEFAULTS.cats[0], coat: o.coat }]; // versão antiga: um gato só
  if (o.wheel === undefined && typeof o.tree === 'boolean') { o.wheel = o.tree; o.wheelFront = !!o.treeFront; } // a roda-gigante herda a escolha feita para a árvore
  return { ...DEFAULTS, ...clean(o) };
}
function set(k, v) {
  const key0 = settings.hotkey;
  Object.assign(settings, clean(typeof k === 'object' ? k : { [k]: v }));
  fs.writeFileSync(file(), JSON.stringify(settings, null, 2));
  if (settings.hotkey !== key0) bindKey();
  syncScreens();
  menu(); tellCfg();
}
function bindKey() { // o atalho pode já ser de outro programa: nesse caso a janela de configurações avisa
  globalShortcut.unregisterAll(); hotkeyOk = true;
  if (!settings.hotkey) return;
  try { hotkeyOk = globalShortcut.register(settings.hotkey, () => { const S = here(); if (S && S.shown) sendS(S, 'cmd', { c: 'box' }); }); } catch { hotkeyOk = false; }
}
function setTool(t) { tool = t; menu(); }
const pickTool = (t) => () => { setTool(tool === t ? null : t); toAll('cmd', { c: 'tool', tool }); };
function addCat() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)], used = settings.cats.map((c) => c.name);
  const name = pick(CATALOG.names.filter((n) => !used.includes(n))) || 'Gato';
  set('cats', [...settings.cats, { id: Math.max(...settings.cats.map((c) => c.id)) + 1, name, breed: pick(CATALOG.breeds)[0], coat: pick(CATALOG.coats)[0], kitten: Math.random() < 0.25, mood: pick(CATALOG.moods)[0] }]);
}
// Janela de configurações: criada ao abrir e destruída ao fechar, para não ocupar memória à toa.
const cfgData = () => ({ settings, hotkeyOk, packaged: app.isPackaged, login: app.getLoginItemSettings().openAtLogin });
function tellCfg() { if (cfgWin) cfgWin.webContents.send('cfg', cfgData()); }
function openConfig() {
  if (cfgWin) { cfgWin.show(); return cfgWin.focus(); }
  cfgWin = new BrowserWindow({
    width: 860, height: 700, minWidth: 620, minHeight: 480, title: 'Configurações do Bichano', autoHideMenuBar: true, backgroundColor: '#fffaf1', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'config-preload.js'), spellcheck: false },
  });
  cfgWin.setMenu(null);
  cfgWin.loadFile(path.join(__dirname, 'app', 'config.html'));
  cfgWin.once('ready-to-show', () => cfgWin && cfgWin.show());
  cfgWin.on('closed', () => { cfgWin = null; });
}
// Novidades: janela na primeira vez que uma versão nova (0.6, 0.7...) abre; nas correções (0.6.1), só um balão.
let newsWin = null;
function openNews() {
  if (newsWin) return newsWin.focus();
  newsWin = new BrowserWindow({
    width: 480, height: 580, useContentSize: true, resizable: false, maximizable: false, title: 'Novidades do Bichano', autoHideMenuBar: true, backgroundColor: '#fffaf1', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'), webPreferences: { spellcheck: false },
  });
  newsWin.setMenu(null);
  newsWin.webContents.on('will-navigate', (e) => { e.preventDefault(); if (e.url === 'bichano:config') { openConfig(); newsWin.close(); } });
  newsWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  newsWin.loadFile(path.join(__dirname, 'app', 'novidades.html'), { query: { v: app.getVersion() } });
  newsWin.once('ready-to-show', () => newsWin && newsWin.show());
  newsWin.on('closed', () => { newsWin = null; });
}
function tellNews() {
  const f = path.join(app.getPath('userData'), 'versao-vista.txt'), v = app.getVersion(), minor = (x) => x.split('.').slice(0, 2).join('.');
  let seen = ''; try { seen = fs.readFileSync(f, 'utf8').trim(); } catch { /* primeira vez */ }
  if (seen === v) return;
  try { fs.writeFileSync(f, v); } catch (e) { note('novidades: ' + e.message); }
  if (settings.news === 'off') return;
  if (settings.news === 'window' && minor(seen) !== minor(v)) openNews();
  else tray.displayBalloon({ title: 'Bichano atualizado', content: 'Agora você está na versão ' + v + '.', iconType: 'info' });
}
const sendS = (S, ch, d) => { if (S && S.ready && !S.win.isDestroyed()) S.win.webContents.send(ch, d); };
const toAll = (ch, d) => { for (const S of scr.values()) sendS(S, ch, d); };
// O monitor onde o mouse está recebe os brinquedos; ordens para um gato vão para o monitor dele.
function here() {
  const c = screen.getCursorScreenPoint();
  for (const S of scr.values()) { const b = S.d.bounds; if (c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height) return S; }
  return scr.get(mainId);
}
const cmd = (c) => () => sendS(here(), 'cmd', { c });
const catCmd = (c, id) => sendS(scr.get(where.get(id)), 'cmd', { c, id });
const randomCat = () => settings.cats[Math.floor(Math.random() * settings.cats.length)].id;

function menu() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Configurações...', click: openConfig },
    { label: 'Caixa de brinquedos' + (settings.hotkey && hotkeyOk ? `   (${settings.hotkey.replace('Control', 'Ctrl')})` : ''), click: cmd('box') },
    { label: 'Brinquedos', submenu: [
      { label: 'Bolinha', click: cmd('ball') },
      { label: 'Laser (segue o mouse)', type: 'checkbox', checked: tool === 'laser', click: pickTool('laser') },
      { label: 'Ratinho de corda', click: cmd('rat') },
      { label: 'Varinha com pena (segue o mouse)', type: 'checkbox', checked: tool === 'wand', click: pickTool('wand') },
      { label: 'Novelo', click: cmd('yarn') },
      { label: 'Peixe', click: cmd('fish') },
      { label: 'Caneca', click: cmd('mug') },
      { label: 'Vaso de planta', click: cmd('plant') },
    ] },
    { label: 'Gatos', submenu: [
      ...settings.cats.map((c) => ({ label: c.name.replace(/&/g, '&&') + '  (' + (CATALOG.moods.find((m) => m[0] === c.mood) || [, ''])[1] + ')', submenu: [
        { label: 'Chamar', click: () => catCmd('call', c.id) },
        { label: 'Arremessar!', click: () => catCmd('toss', c.id) },
      ] })),
      { type: 'separator' },
      { label: 'Acrescentar um gato surpresa', enabled: settings.cats.length < CATALOG.max, click: addCat },
    ] },
    { type: 'separator' },
    { label: 'Arranhar uma janela', click: () => catCmd('scratch', randomCat()) },
    { label: 'Arremessar um gato!', click: () => catCmd('toss', randomCat()) },
    { label: 'Chamar todos', click: () => toAll('cmd', { c: 'call' }) },
    { label: 'Recolher brinquedos e arranhões', click: () => toAll('cmd', { c: 'clear' }) },
    { type: 'separator' },
    { label: 'Roda-gigante de Ano Novo', submenu: [
      { label: 'Só na área de trabalho (atrás das janelas)', type: 'radio', checked: settings.wheel && !settings.wheelFront, click: () => set({ wheel: true, wheelFront: false }) },
      { label: 'Sempre visível (por cima das janelas)', type: 'radio', checked: settings.wheel && settings.wheelFront, click: () => set({ wheel: true, wheelFront: true }) },
      { label: 'Sem roda-gigante', type: 'radio', checked: !settings.wheel, click: () => set('wheel', false) },
    ] },
    { label: 'Arrumar o 2027 e as luzes', enabled: settings.wheel, click: () => sendS(scr.get(mainId), 'cmd', { c: 'fixwheel' }) },
    { type: 'separator' },
    { label: 'Tamanho', submenu: SIZES.map(([v, label]) => ({ label, type: 'radio', checked: settings.size === v, click: () => set('size', v) })) },
    { label: 'Sons', type: 'checkbox', checked: settings.sound, click: (i) => set('sound', i.checked) },
    { label: 'Pegar e arremessar com o mouse', type: 'checkbox', checked: settings.toss, click: (i) => set('toss', i.checked) },
    { label: 'Efeitos de desenho animado', type: 'checkbox', checked: settings.toon, click: (i) => set('toon', i.checked) },
    { label: 'Usar todos os monitores', type: 'checkbox', checked: settings.screens === 'all', click: (i) => set('screens', i.checked ? 'all' : 'primary') },
    { label: 'Iniciar com o Windows', type: 'checkbox', enabled: app.isPackaged, checked: app.getLoginItemSettings().openAtLogin, click: (i) => { app.setLoginItemSettings({ openAtLogin: i.checked }); tellCfg(); } },
    { type: 'separator' },
    { label: 'Esconder os gatos', type: 'checkbox', checked: !visible, click: (i) => { visible = !i.checked; menu(); } },
    { type: 'separator' },
    { label: 'Novidades desta versão', click: openNews },
    ...atualiza.items(),
    { label: 'Sair', click: () => app.quit() },
  ]));
}

// ---------- Monitores ----------
function displays() {
  const p = screen.getPrimaryDisplay();
  if (process.env.BICHANO_TELAS) return telas.split(p, +process.env.BICHANO_TELAS); // teste sem segundo monitor
  return settings.screens === 'all' ? screen.getAllDisplays().map((d) => ({ ...d, primary: d.id === p.id })) : [{ ...p, primary: true }];
}
function makeScreen(d) {
  const S = { id: d.id, d, ready: false, shown: true };
  resetScreen(S);
  S.win = new BrowserWindow({
    ...d.bounds, transparent: true, frame: false, resizable: false, movable: false, focusable: false,
    skipTaskbar: true, hasShadow: false, show: false, fullscreenable: false, title: 'Bichano',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, spellcheck: false },
  });
  S.win.setAlwaysOnTop(true, 'screen-saver');
  S.win.setIgnoreMouseEvents(true);
  S.win.loadFile(path.join(__dirname, 'app', 'index.html'));
  S.win.once('ready-to-show', () => { if (!S.win.isDestroyed()) { S.win.showInactive(); S.win.setBounds(S.d.bounds); } });
  // Se a página cair, nunca deixar a tela presa capturando cliques.
  S.win.webContents.on('console-message', (e, level, message) => { const lv = e.level ?? level; if (lv === 'error' || lv === 3) note('página: ' + (e.message ?? message)); });
  S.win.on('unresponsive', () => { note('página travada: recarregando'); S.ready = false; if (!S.win.isDestroyed()) { S.win.setIgnoreMouseEvents(true); S.win.webContents.forcefullyCrashRenderer(); } });
  S.win.webContents.on('render-process-gone', () => { S.ready = false; if (!S.win.isDestroyed()) { S.win.setIgnoreMouseEvents(true); setTimeout(() => !S.win.isDestroyed() && S.win.reload(), 1000); } });
  return S;
}
function resetScreen(S) { S.winKey = S.iconKey = S.base = ''; S.last = {}; S.lastSend = 0; S.in = false; }
// Porta aberta só para um vizinho pronto e à mostra: um monitor com vídeo em tela cheia vira parede, senão o gato some lá dentro.
const next = (S, side) => { const T = scr.get((doors.get(S.id) || {})[side]); return T && T.ready && T.shown && !T.win.isDestroyed() ? T : null; };
const doorsOf = (S) => ({ l: !!next(S, 'l'), r: !!next(S, 'r') });
const forScreen = (S) => ({ ...settings, home: settings.cats.filter((c) => where.get(c.id) === S.id).map((c) => c.id), primary: S.id === mainId, doors: doorsOf(S) });
const pushSettings = (S) => sendS(S, 'settings', forScreen(S));
// Cria e desfaz camadas conforme os monitores; gatos de um monitor que sumiu voltam para o principal.
function syncScreens() {
  const ds = displays(), ids = ds.map((d) => d.id), had = scr.size;
  mainId = (ds.find((d) => d.primary) || ds[0]).id;
  for (const [id, S] of scr) if (!ids.includes(id)) { S.win.destroy(); scr.delete(id); }
  const fresh = [];
  for (const d of ds) {
    let S = scr.get(d.id);
    if (!S) { S = makeScreen(d); scr.set(d.id, S); fresh.push(S); }
    S.d = d; S.phys = telas.physOf(screen.dipToScreenRect(null, d.bounds));
    if (S.ready && JSON.stringify(S.win.getBounds()) !== JSON.stringify(d.bounds)) { S.win.setBounds(d.bounds); resetScreen(S); }
  }
  const catIds = settings.cats.map((c) => c.id);
  for (const id of [...where.keys()]) if (!catIds.includes(id) || !scr.has(where.get(id))) where.delete(id);
  for (const id of catIds) if (!where.has(id)) where.set(id, mainId);
  // Monitor novo e vazio: um dos gatos do principal vai morar lá.
  for (const S of had ? fresh : [...scr.values()]) {
    const mine = catIds.filter((id) => where.get(id) === mainId);
    if (S.id !== mainId && mine.length > 1 && ![...where.values()].includes(S.id)) where.set(mine[mine.length - 1], S.id);
  }
  doors = telas.neighbors(ds);
  for (const S of scr.values()) pushSettings(S);
  menu(); tellCfg();
}
// Registro curto de erros (erros.log na pasta de dados), para entender problemas que só acontecem depois de horas.
function note(t) {
  try {
    const f = path.join(app.getPath('userData'), 'erros.log');
    if (fs.existsSync(f) && fs.statSync(f).size > 50000) fs.renameSync(f, f + '.old');
    fs.appendFileSync(f, new Date().toISOString() + ' ' + String(t).slice(0, 500) + '\n');
  } catch {}
}
const fromSender = (e) => [...scr.values()].find((S) => !S.win.isDestroyed() && S.win.webContents === e.sender);
// Um gato saiu pela borda de um monitor: entra no vizinho (ou volta, se o vizinho não existe mais).
function leave(S, m) {
  if (m && m.toy && typeof m.toy.type === 'string') { // brinquedo rolando ou arremessado para o vizinho
    const T = next(S, m.side < 0 ? 'l' : 'r');
    if (T) sendS(T, 'enter', { ...telas.arrival(S.d, T.d, { ...m, id: 0 }), toy: { type: m.toy.type, c: m.toy.c, wind: m.toy.wind, a: m.toy.a } });
    return;
  }
  if (!m || !settings.cats.some((c) => c.id === m.id)) return;
  where.set(m.id, S.id); // quem manda o gato é quem estava com ele: nunca deixar um gato sem tela
  const T = next(S, m.side < 0 ? 'l' : 'r') || S; // sem vizinho disponível, volta quicando para a mesma tela
  where.set(m.id, T.id);
  sendS(T, 'enter', telas.arrival(S.d, T.d, m));
  pushSettings(S); if (T !== S) pushSettings(T);
}

let icons = [], wins = [], lastScan = 0, lastIcons = 0, hotUntil = 0, movedAt = 0;
// Lê o Windows uma vez e manda a cada camada só o que mudou nela. Devolve quanto esperar até a próxima leitura (ms).
function tick() {
  const now = Date.now(), calm = now - movedAt > 3000, c = screen.getCursorScreenPoint(), idle = powerMonitor.getSystemIdleTime();
  let anyShown = false;
  const scan = visible && !locked && (now < hotUntil || now - lastScan > (calm ? 240 : 90));
  if (scan) {
    lastScan = now;
    try { wins = win32.listWindows(); } catch (e) { console.error('janelas:', e.message); }
  }
  for (const S of scr.values()) {
    if (!S.ready || S.win.isDestroyed()) continue;
    const d = S.d, s = d.scaleFactor, wa = d.workArea, msg = {};
    try {
      if (scan) {
        S.full = win32.isFullscreen(S.phys);
        if (!S.full) {
          const w = telas.toLocal(wins, S.phys, s), k = JSON.stringify(w);
          if (k !== S.winKey) { S.winKey = k; msg.wins = w; hotUntil = now + 500; } // algo se mexeu: lê a cada quadro
          // Ícones só interessam quando a área de trabalho aparece.
          const covered = w.some((o) => o.x <= wa.x - d.bounds.x + 2 && o.y <= wa.y - d.bounds.y + 2 && o.x + o.w >= wa.x - d.bounds.x + wa.width - 2 && o.y + o.h >= wa.y - d.bounds.y + wa.height - 2);
          if (!S.iconKey || (!covered && now - lastIcons > 3000)) {
            if (now - lastIcons > 2500) { lastIcons = now; try { icons = win32.listIcons(); } catch (e) { icons = []; console.error('ícones:', e.message); } } // sem ícones o gato vive do mesmo jeito
            const ic = telas.toLocal(icons, S.phys, s, true), ik = JSON.stringify(ic) + ' ';
            if (ik !== S.iconKey) { S.iconKey = ik; msg.icons = ic; }
          }
        }
      }
    } catch (e) { console.error('varredura:', e.message); }
    const show = visible && !S.full && !locked;
    anyShown ||= show;
    if (show && now - (S.topAt || 0) > 5000) { S.topAt = now; onTop(S); } // outro programa "sempre no topo" pode ter passado na frente
    if (show && now - (S.boundsAt || 0) > 2000) { S.boundsAt = now; const g = S.win.getBounds(), b0 = d.bounds; if (g.x !== b0.x || g.y !== b0.y || g.width !== b0.width || g.height !== b0.height) S.win.setBounds(b0); }
    if (show !== S.shown) {
      S.shown = show;
      for (const o of scr.values()) if (o !== S) sendS(o, 'world', { doors: doorsOf(o) }); // vizinhos abrem ou fecham a porta para cá
      if (show) { S.win.showInactive(); S.win.setIgnoreMouseEvents(!S.want); } else { S.win.setIgnoreMouseEvents(true); S.win.hide(); }
    }
    const b = d.bounds, scrMsg = { hidden: !show, W: b.width, H: b.height, floor: wa.y - b.y + wa.height, top: wa.y - b.y }, k = JSON.stringify(scrMsg);
    if (k !== S.base) { S.base = k; Object.assign(msg, scrMsg); }
    // Posição do mouse só para a camada onde ele está (e uma última vez quando sai dela).
    const cur = { x: c.x - b.x, y: c.y - b.y }, inside = cur.x >= 0 && cur.x < b.width && cur.y >= 0 && cur.y < b.height;
    if (show && (inside || S.in) && (cur.x !== S.last.x || cur.y !== S.last.y)) { msg.cursor = cur; movedAt = now; S.last = cur; }
    S.in = inside;
    if (Object.keys(msg).length || now - S.lastSend > 500) { S.lastSend = now; sendS(S, 'world', { ...msg, t: now, idle }); }
  }
  return !anyShown ? 250 : now < hotUntil ? 16 : calm ? 80 : settings.eco ? 50 : 33;
}
// Um erro inesperado numa leitura nunca pode parar o laço: sem ele o mouse deixa de chegar aos gatos.
function onTop(S) { try { S.win.setAlwaysOnTop(true, 'screen-saver'); S.win.moveTop(); } catch (e) { note('topo: ' + e.message); } }
function loop() { let ms = 200; try { ms = tick(); } catch (e) { note('tick: ' + (e && e.message)); } setTimeout(loop, ms); }

app.whenReady().then(() => {
  settings = load();
  ipcMain.on('ready', (e) => { const S = fromSender(e); if (!S) return; S.ready = true; resetScreen(S); pushSettings(S); for (const o of scr.values()) if (o !== S) sendS(o, 'world', { doors: doorsOf(o) }); if (tool) sendS(S, 'cmd', { c: 'tool', tool }); });
  ipcMain.on('leave', (e, m) => { const S = fromSender(e); if (S) leave(S, m); });
  ipcMain.on('tool', (_e, t) => { setTool(['laser', 'wand'].includes(t) ? t : null); toAll('cmd', { c: 'tool', tool }); });
  ipcMain.on('save', (e, o) => { const S = fromSender(e); if (S && S.id === mainId) set(o && 'wheelX' in o ? { wheelPos: 'free', wheelX: o.wheelX } : { boxX: o && o.boxX }); });
  ipcMain.on('config', openConfig);
  const mine = (e) => cfgWin && e.sender === cfgWin.webContents;
  ipcMain.handle('cfg:get', (e) => (mine(e) ? cfgData() : null));
  ipcMain.handle('cfg:set', (e, o) => { if (mine(e)) set(o); });
  ipcMain.handle('cfg:add', (e) => { if (mine(e) && settings.cats.length < CATALOG.max) addCat(); });
  ipcMain.handle('cfg:login', (e, v) => { if (mine(e) && app.isPackaged) { app.setLoginItemSettings({ openAtLogin: !!v }); menu(); tellCfg(); } });
  ipcMain.on('capture', (e, v) => {
    const S = fromSender(e); if (!S) return;
    if (v && !S.want && S.shown) onTop(S); // mouse em cima de um gato: garante que nenhuma outra janela ficou na frente
    S.want = !!v; S.win.setIgnoreMouseEvents(!(v && S.shown));
  });
  powerMonitor.on('lock-screen', () => { locked = true; });
  powerMonitor.on('unlock-screen', () => { locked = false; });
  let wait = 0; // vários avisos seguidos ao ligar um monitor: espera assentar
  for (const ev of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(ev, () => { clearTimeout(wait); wait = setTimeout(syncScreens, 600); });

  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 32, height: 32 }));
  tray.setToolTip('Bichano');
  tray.on('click', () => tray.popUpContextMenu());
  bindKey();
  syncScreens();
  loop();
  setTimeout(tellNews, 1500);
  atualiza.init({
    onChange: () => menu(),
    notify: (v) => { try { tray.displayBalloon({ title: 'Bichano ' + v + ' pronto', content: 'A versão nova entra sozinha quando o Bichano fechar. Para já, use "Atualizar agora" no menu do gatinho.', iconType: 'info' }); } catch {} },
  });
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
