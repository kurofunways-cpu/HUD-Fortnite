// O codificador de voz (Opus, compilado para WebAssembly) fica num arquivo à parte: só abre quando alguém usa o microfone ou fala na sala.
// A montagem é feita sem travar a tela: WebViews mais antigas proíbem abrir um WebAssembly deste tamanho de uma vez só.
import abre from 'opusscript/build/opusscript_native_wasm.js';
import wasm from 'opusscript/build/opusscript_native_wasm.wasm';
window.abreOpus = () => new Promise((ok, no) => {
  let real = null; const ponte = new Proxy({}, { get: (_, k) => (...a) => real[k](...a) });
  const m = abre({ wasmBinary: wasm, onAbort: e => no(new Error('opus: ' + e)), instantiateWasm: (imports, pronto) => { WebAssembly.instantiate(wasm, imports).then(r => { real = r.instance.exports; pronto(r.instance); }).catch(no); return ponte; } });
  m.ready.then(() => ok({ OpusScriptHandler: m.OpusScriptHandler, _malloc: m._malloc, _free: m._free, get HEAPU8() { return m.HEAPU8; }, get HEAPU16() { return m.HEAPU16; } }), no); // objeto comum: o módulo original tem "then" próprio em algumas versões
});
