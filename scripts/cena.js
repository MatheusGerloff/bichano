// Testes em cenas simuladas, numa janela invisível: npm run cena
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..', 'cenas');
const CENAS = ['rota', 'sacudir', 'fechar', 'peixe', 'novelo', 'caneca', 'laser', 'carinho', 'cabine', 'dupla', 'opcoes', 'emCima', 'pendurado', 'numeros', 'recolocar', 'soneca', 'arranhar', 'seguir', 'espichar', 'vaso', 'mouse', 'parede', 'escorrega', 'teto', 'quicar', 'janela', 'grudado', 'boliche', 'tonto', 'bordas', 'amontoado', 'forca', 'sair', 'chegar', 'volta', 'voar', 'arrastar', 'semGatos', 'escalar', 'escalarJanela', 'carinhos', 'manias', 'enfeite', 'brinquedoVai', 'usuario', 'correr', 'vez', 'laserGrupo', 'jeitos', 'roda', 'arrastarRoda', 'gatos', 'retirar', 'amigos', 'strike', 'economia', 'divide', 'bolinha', 'ratinho', 'varinha', 'caixa', 'atalho', 'naCaixa', 'guardar', 'multidao', 'longo'];
app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  const w = new BrowserWindow({
    width: 1280, height: 720, useContentSize: true, show: false, frame: false,
    webPreferences: { offscreen: true, backgroundThrottling: false, contextIsolation: false, preload: path.join(__dirname, 'cena-preload.js') },
  });
  w.webContents.on('console-message', (e) => console.log('[pagina]', e.message));
  await w.loadFile(path.join(__dirname, '..', 'app', 'index.html'));
  const js = (c) => w.webContents.executeJavaScript(c);
  let bad = 0;
  await js(fs.readFileSync(path.join(__dirname, 'cena-testes.js'), 'utf8')).catch((e) => { console.log(e.message); app.exit(1); });
  const only = process.argv.slice(2).filter((a) => CENAS.includes(a) || ['viradas', 'dbgorn'].includes(a)); // viradas: medição, fora da lista normal // npm run cena -- parede teto
  const fixed = +(process.argv.find((a) => a.startsWith('semente=')) || '').slice(8);
  for (const n of only.length ? only : CENAS) {
    const seed = fixed || Math.floor(Math.random() * 1e9);
    const r = await js(`testar('${n}', ${seed})`).catch((e) => 'ERRO  ' + e.message);
    if (!r.startsWith('OK')) bad++;
    console.log(n.padEnd(9), r, r.startsWith('OK') ? '' : `(semente=${seed})`);
    await js('render()');
    await new Promise((res) => setTimeout(res, 200));
    fs.writeFileSync(path.join(out, n + '.png'), (await w.webContents.capturePage()).toPNG());
  }
  app.exit(bad ? 1 : 0);
});
