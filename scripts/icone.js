// Gera build/icon.png a partir da própria arte do gato: npm run icone
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false });
  await w.loadFile(path.join(__dirname, 'poses.html'));
  const url = await w.webContents.executeJavaScript(`(() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(drawCat(POSES.sit, 'laranja'), (OX - 8) * 2, (OY - 42) * 2, 58, 58, 3, 3, 250, 250); return c.toDataURL(); })()`);
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.png'), Buffer.from(url.split(',')[1], 'base64'));
  app.quit();
});
