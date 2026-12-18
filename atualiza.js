// Atualização pela internet: procura uma versão nova ao abrir e a cada 4 horas, baixa em segundo plano
// e instala quando o Bichano fecha (ou na hora, pelo menu). Tudo em silêncio se estiver sem internet.
const { app } = require('electron');
const fs = require('fs'), path = require('path');

let up = null, state = { st: 'idle', v: '', pct: 0 }, onChange = () => {}, notify = () => {}, stuck = 0;
// Diário curto do que a atualização fez, para entender um problema depois (fica junto das configurações).
function note(t) {
  try {
    const f = path.join(app.getPath('userData'), 'atualizacao.log');
    if (fs.existsSync(f) && fs.statSync(f).size > 50000) fs.renameSync(f, f + '.old');
    fs.appendFileSync(f, new Date().toISOString() + ' ' + t + '\n');
  } catch {}
}

function init(opts) {
  onChange = opts.onChange || onChange; notify = opts.notify || notify;
  if (!app.isPackaged) return; // rodando do código-fonte: nada a atualizar
  try { up = require('electron-updater').autoUpdater; } catch (e) { console.error('updater:', e.message); return; }
  if (process.env.BICHANO_UPDATE_URL) up.setFeedURL({ provider: 'generic', url: process.env.BICHANO_UPDATE_URL }); // só para testes
  up.autoDownload = true; up.autoInstallOnAppQuit = true; up.logger = null;
  const to = (st, v) => { clearTimeout(stuck); state = { st, v: v || state.v, pct: st === 'baixando' ? state.pct : 0 }; note(st + (v ? ' ' + v : '')); onChange(state); };
  up.on('checking-for-update', () => {
    if (state.st === 'pronta') return;
    to('procurando');
    stuck = setTimeout(() => { if (state.st === 'procurando') to('erro'); }, 60000); // internet travada: desiste e tenta na próxima
  });
  up.on('update-not-available', () => { if (state.st !== 'pronta') to('em-dia'); });
  up.on('update-available', (i) => to('baixando', i.version));
  up.on('download-progress', (p) => { const pct = Math.floor(p.percent / 10) * 10; if (pct !== state.pct) { state.pct = pct; if (state.st !== 'baixando') state.st = 'baixando'; onChange(state); } }); // menu mostra o andamento
  up.on('update-downloaded', (i) => { to('pronta', i.version); notify(i.version); });
  up.on('error', (e) => { console.error('updater:', e && e.message); note('erro: ' + (e && e.message)); if (state.st !== 'pronta') to('erro'); });
  setTimeout(check, 15000);
  setInterval(check, 4 * 3600 * 1000);
}
function check() { if (up && !['baixando', 'pronta'].includes(state.st)) up.checkForUpdates().catch(() => {}); }
function installNow() { if (up && state.st === 'pronta') setImmediate(() => up.quitAndInstall(true, true)); }

// Linhas do menu da bandeja
function items() {
  const v = app.getVersion();
  if (!app.isPackaged) return [{ label: `Versão ${v} (código-fonte)`, enabled: false }];
  if (state.st === 'pronta') return [{ label: `Atualizar agora para a ${state.v}`, click: installNow }];
  const txt = { procurando: 'procurando atualização...', baixando: `baixando a ${state.v || 'versão nova'}... ${state.pct}%`, 'em-dia': 'está em dia', erro: 'sem conexão para atualizar' }[state.st];
  return [{ label: `Versão ${v}` + (txt ? ' — ' + txt : ''), enabled: false }, { label: 'Procurar atualização', enabled: state.st !== 'baixando', click: check }];
}
module.exports = { init, check, installNow, items, get state() { return state; } };
