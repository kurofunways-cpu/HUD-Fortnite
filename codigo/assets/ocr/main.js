/* Coordena os Workers: detecta as linhas e distribui o reconhecimento. */
(function () {
  'use strict';
  var seq = 0, pool = [], local = false, busy = false;
  var host = window.Host || { ready: function (n) { console.log('ready', n); }, result: function () {}, fail: function (m) { console.log('fail', m); } };

  async function bin(p) { var r = await fetch(p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer(); }

  function call(w, msg, transfer) {
    return new Promise(function (ok, no) {
      var id = ++seq; msg.id = id; w.wait[id] = [ok, no]; w.load++;
      w.port.postMessage(msg, transfer || []);
    });
  }
  function wrap(port) {
    var w = { port: port, wait: {}, load: 0 };
    port.onmessage = function (e) {
      var p = w.wait[e.data.id]; if (!p) return; delete w.wait[e.data.id]; w.load--;
      if (e.data.err) p[1](new Error(e.data.err)); else p[0](e.data.r);
    };
    port.onerror = function (e) { Object.keys(w.wait).forEach(function (k) { w.wait[k][1](new Error('worker: ' + (e.message || '?'))); }); w.wait = {}; w.load = 0; };
    return w;
  }

  async function boot() {
    try {
      var parts = await Promise.all([bin('ort.js'), bin('engine.js'), bin('ort-wasm-simd.wasm'), bin('det.bin'), bin('rec.bin')]);
      var wasmUrl = URL.createObjectURL(new Blob([parts[2]], { type: 'application/wasm' }));
      var cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
      var n = cores >= 6 && mem >= 4 ? 3 : 2;
      if (/[?&]n=(\d)/.test(location.search)) n = +RegExp.$1;
      try {
        var code = URL.createObjectURL(new Blob([parts[0], '\n;', parts[1]], { type: 'text/javascript' }));
        for (var i = 0; i < n; i++) {
          var w = wrap(new Worker(code));
          await call(w, { op: 'init', cfg: { wasmUrl: wasmUrl, det: i === 0 ? parts[3].slice(0) : null, rec: parts[4].slice(0) } });
          pool.push(w);
        }
      } catch (e) {
        if (!pool.length) {                    // sem Worker: faz tudo aqui mesmo
          local = true;
          await add('ort.js'); await add('engine.js');
          await Engine.init({ wasmUrl: wasmUrl, det: parts[3], rec: parts[4] });
        }
      }
      host.ready(local ? 0 : pool.length);
    } catch (e) { host.fail(String(e && e.message || e)); }
  }
  function add(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }

  function crop(px, w, b) {
    var cw = b[2] - b[0], ch = b[3] - b[1], out = new Uint8Array(cw * ch * 4);
    for (var y = 0; y < ch; y++) { var s = ((b[1] + y) * w + b[0]) * 4; out.set(px.subarray(s, s + cw * 4), y * cw * 4); }
    return out.buffer;
  }

  // Linhas já lidas: ao rolar, a mesma linha reaparece em outra altura e não precisa ser lida de novo.
  var cache = [];
  function thumb(px, w, b) {
    var X = 40, Y = 6, t = new Float32Array(X * Y), cw = b[2] - b[0], ch = b[3] - b[1];
    for (var j = 0; j < Y; j++) for (var i = 0; i < X; i++) {
      var x0 = b[0] + (i * cw / X | 0), x1 = Math.max(x0 + 1, b[0] + ((i + 1) * cw / X | 0)), y0 = b[1] + (j * ch / Y | 0), y1 = Math.max(y0 + 1, b[1] + ((j + 1) * ch / Y | 0)), s = 0, n = 0;
      for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) { s += px[(y * w + x) * 4 + 1]; n++; }
      t[j * X + i] = s / n;
    }
    return t;
  }
  function recall(t, cw, ch) {
    for (var i = cache.length - 1; i >= 0; i--) {
      var c = cache[i];
      if (Math.abs(c.cw - cw) > 3 || Math.abs(c.ch - ch) > 2) continue;
      var s = 0; for (var k = 0; k < t.length; k++) s += Math.abs(t[k] - c.t[k]);
      if (s / t.length < 7) return c.r;
    }
    return null;
  }

  async function read(buf, w, h) {
    var px = new Uint8Array(buf), tw = window.DETW || Math.round(w * 0.7), t0 = performance.now();
    var boxes = local ? await Engine.detect(buf, w, h, tw) : await call(pool[0], { op: 'det', buf: buf, w: w, h: h, tw: tw });
    var t1 = performance.now(), hits = 0, lines = [], order = boxes.slice().sort(function (a, b) { return (b[2] - b[0]) - (a[2] - a[0]); }).slice(0, 60);
    async function drain(wk) {
      while (order.length) {
        var b = order.shift(), cw = b[2] - b[0], ch = b[3] - b[1], th = thumb(px, w, b), r = recall(th, cw, ch), c;
        if (r) hits++; else { c = crop(px, w, b); r = wk ? await call(wk, { op: 'rec', buf: c, w: cw, h: ch }, [c]) : await Engine.recognize(c, cw, ch); cache.push({ t: th, cw: cw, ch: ch, r: r }); if (cache.length > 90) cache.shift(); }
        if (r.text && r.conf > 0.6) lines.push({ b: b, t: r.text, c: +r.conf.toFixed(3), w: r.words.map(function (k) { return { t: k.t, p: k.p, x0: b[0] + k.x0, x1: b[0] + k.x1 }; }) });
      }
    }
    await Promise.all(local ? [drain(null)] : pool.map(drain));
    lines.sort(function (a, b) { return a.b[1] - b.b[1] || a.b[0] - b.b[0]; });
    return { lines: lines, hits: hits, det: Math.round(t1 - t0), rec: Math.round(performance.now() - t1) };
  }

  window.readFrame = async function (id, w, h) {
    if (busy) { host.result(id, ''); return; }
    busy = true;
    try {
      var r = await read(await bin('frame?id=' + id), w, h);
      host.result(id, JSON.stringify(r));
    } catch (e) { host.fail(String(e && e.message || e)); host.result(id, ''); }
    busy = false;
  };
  window.readBuffer = read;
  boot();
})();
