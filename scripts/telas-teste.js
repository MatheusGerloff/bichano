// node scripts/telas-teste.js — confere o caminho das janelas do Windows até a camada dos gatos, com o formato que o Electron usa.
const telas = require('../telas'), assert = require('assert');
const phys = telas.physOf({ x: 0, y: 0, width: 2561, height: 1601 });
const max = { id: '1', x: 0, y: 0, w: 2560, h: 1528 };
assert.deepStrictEqual(telas.toLocal([max], phys, 1.5), [{ id: '1', x: 0, y: 0, w: 2560 / 1.5, h: 1528 / 1.5 }]);
assert.strictEqual(telas.toLocal([{ ...max, x: 2561 }], phys, 1.5).length, 0); // janela de outro monitor
assert.strictEqual(telas.toLocal([{ id: 'i', x: 20, y: 20, w: 90, h: 90 }], phys, 1.5, true).length, 1); // ícone
console.log('telas OK');
