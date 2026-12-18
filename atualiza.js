// Atualização pela internet: procura uma versão nova ao abrir e a cada 4 horas, baixa em segundo plano
// e instala quando o Bichano fecha (ou na hora, pelo menu). Tudo em silêncio se estiver sem internet.
const { app } = require('electron');

let up = null, state = { st: 'idle', v: '' }, onChange = () => {}, notify = () => {};

function init(opts) {
  onChange = opts.onChange || onChange; notify = opts.notify || notify;
  if (!app.isPackaged) return; // rodando do código-fonte: nada a atualizar
  try { up = require('electron-updater').autoUpdater; } catch (e) { console.error('updater:', e.message); return; }
  if (process.env.BICHANO_UPDATE_URL) up.setFeedURL({ provider: 'generic', url: process.env.BICHANO_UPDATE_URL }); // só para testes
  up.autoDownload = true; up.autoInstallOnAppQuit = true; up.logger = null;
  const to = (st, v) => { state = { st, v: v || state.v }; onChange(state); };
  up.on('checking-for-update', () => { if (state.st !== 'pronta') to('procurando'); });
  up.on('update-not-available', () => { if (state.st !== 'pronta') to('em-dia'); });
  up.on('update-available', (i) => to('baixando', i.version));
  up.on('download-progress', (p) => { state.pct = Math.round(p.percent); });
  up.on('update-downloaded', (i) => { to('pronta', i.version); notify(i.version); });
  up.on('error', (e) => { console.error('updater:', e && e.message); if (state.st !== 'pronta') to('erro'); });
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
  const txt = { procurando: 'procurando atualização...', baixando: `baixando a ${state.v}...`, 'em-dia': 'está em dia', erro: 'sem conexão para atualizar' }[state.st];
  return [{ label: `Versão ${v}` + (txt ? ' — ' + txt : ''), enabled: false }, { label: 'Procurar atualização', enabled: state.st !== 'baixando', click: check }];
}
module.exports = { init, check, installNow, items, get state() { return state; } };
