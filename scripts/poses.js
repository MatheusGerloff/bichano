// Gera uma folha com todas as poses: electron scripts/poses.js saida.png
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1500, height: 1150, show: false, webPreferences: { offscreen: true } });
  await w.loadFile(path.join(__dirname, process.argv[3] || 'poses.html'));
  await new Promise((r) => setTimeout(r, 600));
  fs.writeFileSync(process.argv[2], (await w.webContents.capturePage()).toPNG());
  app.quit();
});
