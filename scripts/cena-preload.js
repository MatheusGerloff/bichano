window.enviado = {};
const h = {};
window.api = { on: (c, f) => { h[c] = f; }, ready: () => {}, capture: (v) => { window.capturou = v; }, tool: (v) => { enviado.tool = v; }, save: (v) => { enviado.save = v; }, config: () => { enviado.config = true; }, leave: (m) => { (enviado.leave ||= []).push(m); } };
window.emit = (c, d) => h[c](d);
