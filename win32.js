// Leitura (somente leitura) das janelas e dos ícones da área de trabalho via API do Windows.
const koffi = require('koffi');
const user32 = koffi.load('user32.dll');
const dwmapi = koffi.load('dwmapi.dll');
const kernel32 = koffi.load('kernel32.dll');

koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
koffi.struct('POINT', { x: 'int32', y: 'int32' });

const f = (lib, sig) => lib.func('__stdcall', ...sig);
const GetTopWindow = f(user32, ['GetTopWindow', 'intptr_t', ['intptr_t']]);
const GetWindow = f(user32, ['GetWindow', 'intptr_t', ['intptr_t', 'uint32']]);
const IsWindowVisible = f(user32, ['IsWindowVisible', 'int', ['intptr_t']]);
const IsIconic = f(user32, ['IsIconic', 'int', ['intptr_t']]);
const IsZoomed = f(user32, ['IsZoomed', 'int', ['intptr_t']]);
const GetWindowLongW = f(user32, ['GetWindowLongW', 'int32', ['intptr_t', 'int']]);
const GetClassNameW = f(user32, ['GetClassNameW', 'int', ['intptr_t', 'void *', 'int']]);
const GetForegroundWindow = f(user32, ['GetForegroundWindow', 'intptr_t', []]);
const GetPid = f(user32, ['GetWindowThreadProcessId', 'uint32', ['intptr_t', koffi.out('uint32 *')]]);
const FindWindowExW = f(user32, ['FindWindowExW', 'intptr_t', ['intptr_t', 'intptr_t', 'str16', 'str16']]);
const ClientToScreen = f(user32, ['ClientToScreen', 'int', ['intptr_t', koffi.inout('POINT *')]]);
const SendMessageTimeoutW = f(user32, ['SendMessageTimeoutW', 'intptr_t',
  ['intptr_t', 'uint32', 'uintptr_t', 'intptr_t', 'uint32', 'uint32', koffi.out('uintptr_t *')]]);
const DwmRect = f(dwmapi, ['DwmGetWindowAttribute', 'int32', ['intptr_t', 'uint32', koffi.out('RECT *'), 'uint32']]);
const DwmInt = f(dwmapi, ['DwmGetWindowAttribute', 'int32', ['intptr_t', 'uint32', koffi.out('int32 *'), 'uint32']]);
const OpenProcess = f(kernel32, ['OpenProcess', 'intptr_t', ['uint32', 'int', 'uint32']]);
const CloseHandle = f(kernel32, ['CloseHandle', 'int', ['intptr_t']]);
const VirtualAllocEx = f(kernel32, ['VirtualAllocEx', 'intptr_t', ['intptr_t', 'intptr_t', 'uintptr_t', 'uint32', 'uint32']]);
const VirtualFreeEx = f(kernel32, ['VirtualFreeEx', 'int', ['intptr_t', 'intptr_t', 'uintptr_t', 'uint32']]);
const ReadProcessMemory = f(kernel32, ['ReadProcessMemory', 'int', ['intptr_t', 'intptr_t', 'void *', 'uintptr_t', 'void *']]);
const WriteProcessMemory = f(kernel32, ['WriteProcessMemory', 'int', ['intptr_t', 'intptr_t', 'void *', 'uintptr_t', 'void *']]);

const WS_CAPTION = 0x00c00000, EX_TOOL = 0x80, EX_TRANSPARENT = 0x20;
const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd',
  'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow', 'NotifyIconOverflowWindow']);

const buf = Buffer.alloc(256);
function className(h) {
  const n = GetClassNameW(h, buf, 127);
  return buf.toString('utf16le', 0, n * 2);
}
function pidOf(h) { const o = [0]; GetPid(h, o); return o[0]; }
function rectOf(h) { const r = {}; return DwmRect(h, 9, r, 16) === 0 ? r : null; }

// Janelas normais visíveis, da mais à frente para a mais ao fundo (pixels físicos).
function listWindows() {
  const out = [];
  let h = GetTopWindow(0);
  for (let i = 0; h && i < 3000; i++, h = GetWindow(h, 2)) {
    if (!IsWindowVisible(h) || IsIconic(h)) continue;
    if (GetWindowLongW(h, -20) & (EX_TOOL | EX_TRANSPARENT)) continue;
    const r = rectOf(h);
    if (!r || r.right - r.left < 120 || r.bottom - r.top < 60) continue;
    const c = [0];
    if (DwmInt(h, 14, c, 4) === 0 && c[0]) continue; // janela "camuflada" (outra área virtual, UWP suspenso)
    if (pidOf(h) === process.pid || SHELL.has(className(h))) continue;
    out.push({ id: String(h), x: r.left, y: r.top, w: r.right - r.left, h: r.bottom - r.top });
  }
  return out;
}

// Verdadeiro quando um jogo, vídeo ou apresentação ocupa a tela inteira.
function isFullscreen(b) {
  const h = GetForegroundWindow();
  if (!h || pidOf(h) === process.pid || SHELL.has(className(h))) return false;
  const r = rectOf(h);
  if (!r || r.left > b.x + 2 || r.top > b.y + 2 || r.right < b.x + b.w - 2 || r.bottom < b.y + b.h - 2) return false; // folga: a escala do Windows arredonda
  return !(IsZoomed(h) && (GetWindowLongW(h, -16) & WS_CAPTION) === WS_CAPTION);
}

function findIconList() {
  const view = (p) => FindWindowExW(p, 0, 'SHELLDLL_DefView', null);
  let v = 0;
  const prog = FindWindowExW(0, 0, 'Progman', null);
  if (prog) v = view(prog);
  for (let w = 0, i = 0; !v && i < 100; i++) {
    w = FindWindowExW(0, w, 'WorkerW', null);
    if (!w) break;
    v = view(w);
  }
  return v ? FindWindowExW(v, 0, 'SysListView32', null) : 0;
}

// Retângulos dos ícones da área de trabalho (pixels físicos).
function listIcons() {
  const lv = findIconList();
  if (!lv || !IsWindowVisible(lv)) return [];
  const send = (msg, w, l) => { const o = [0]; return SendMessageTimeoutW(lv, msg, w, l, 2, 200, o) ? Number(o[0]) : 0; };
  const n = Math.min(send(0x1004, 0, 0), 300);
  if (!n) return [];
  const proc = OpenProcess(0x0008 | 0x0010 | 0x0020, 0, pidOf(lv));
  if (!proc) return [];
  let mem = 0;
  try {
    const size = n * 16, data = Buffer.alloc(size);
    mem = VirtualAllocEx(proc, 0, size, 0x3000, 4);
    if (!mem) return [];
    for (let i = 0; i < n; i++) data.writeInt32LE(1, i * 16); // LVIR_ICON
    WriteProcessMemory(proc, mem, data, size, null);
    for (let i = 0; i < n; i++) send(0x100e, i, BigInt(mem) + BigInt(i * 16));
    if (!ReadProcessMemory(proc, mem, data, size, null)) return [];
    const o = { x: 0, y: 0 };
    ClientToScreen(lv, o);
    const out = [];
    for (let i = 0; i < n; i++) {
      const [l, t, r, b] = [0, 4, 8, 12].map((k) => data.readInt32LE(i * 16 + k));
      if (r - l > 8 && b - t > 8) out.push({ id: `i${l}_${t}`, x: l + o.x, y: t + o.y, w: r - l, h: b - t });
    }
    return out;
  } finally {
    if (mem) VirtualFreeEx(proc, mem, 0, 0x8000);
    CloseHandle(proc);
  }
}

module.exports = { listWindows, listIcons, isFullscreen };
