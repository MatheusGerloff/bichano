// Publica no GitHub a versão que está em dist/ (rode `npm run instalador` antes).
// Os Bichanos instalados acham a versão nova pelo latest.yml e se atualizam sozinhos.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), v = require('../package.json').version;
const files = ['Bichano_Setup.exe', 'Bichano_Setup.exe.blockmap', 'latest.yml'].map((f) => path.join(root, 'dist', f));
for (const f of files) if (!fs.existsSync(f)) throw Error('falta ' + f + ' — rode npm run instalador');
const yml = fs.readFileSync(files[2], 'utf8');
if (!yml.includes('version: ' + v)) throw Error('dist/latest.yml não é da versão ' + v + ' — rode npm run instalador');
const notes = process.argv.slice(2).join(' ') || 'Bichano ' + v;
execFileSync('gh', ['release', 'create', 'v' + v, ...files, '--title', 'Bichano ' + v, '--notes', notes], { stdio: 'inherit', cwd: root });
console.log('Publicado: v' + v);
