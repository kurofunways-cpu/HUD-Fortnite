// A mesma voz sem WebAssembly, mais lenta: para celulares com o WebView de antes de 2020, que não abre o outro arquivo.
import abre from 'opusscript/build/opusscript_native_nasm.js';
window.abreOpus = () => { const m = abre(); return m.ready.then(() => ({ OpusScriptHandler: m.OpusScriptHandler, _malloc: m._malloc, _free: m._free, get HEAPU8() { return m.HEAPU8; }, get HEAPU16() { return m.HEAPU16; } })); };
