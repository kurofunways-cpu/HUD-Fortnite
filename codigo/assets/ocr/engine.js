/* Motor de leitura: roda dentro de um Worker (ou na página, se Worker falhar). */
(function (root) {
  'use strict';
  var CHARS = null, det = null, rec = null;

  function charset() {
    // dicionário en_dict.txt do PaddleOCR (95 símbolos) + espaço; índice 0 = "blank" do CTC
    var s = '0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~!"#$%&\'()*+,-./ ';
    return [''].concat(s.split(''), [' ']);
  }

  async function init(cfg) {
    CHARS = charset();
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': cfg.wasmUrl };
    ort.env.logLevel = 'error';
    var opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    if (cfg.det) det = await ort.InferenceSession.create(new Uint8Array(cfg.det), opt);
    if (cfg.rec) rec = await ort.InferenceSession.create(new Uint8Array(cfg.rec), opt);
  }

  // Redimensiona RGBA por média de área/bilinear e já normaliza em CHW (ordem BGR).
  function toTensor(src, sw, sh, dw, dh, mean, std, out, W) {
    var plane = W * dh, xr = sw / dw, yr = sh / dh;
    var kx = Math.max(1, Math.round(xr)), ky = Math.max(1, Math.round(yr)), n = kx * ky;
    for (var y = 0; y < dh; y++) {
      for (var x = 0; x < dw; x++) {
        var r = 0, g = 0, b = 0;
        for (var j = 0; j < ky; j++) {
          var fy = (y + (j + 0.5) / ky) * yr - 0.5;
          if (fy < 0) fy = 0; if (fy > sh - 1) fy = sh - 1;
          var y0 = fy | 0, y1 = y0 + 1 < sh ? y0 + 1 : y0, ty = fy - y0;
          for (var i = 0; i < kx; i++) {
            var fx = (x + (i + 0.5) / kx) * xr - 0.5;
            if (fx < 0) fx = 0; if (fx > sw - 1) fx = sw - 1;
            var x0 = fx | 0, x1 = x0 + 1 < sw ? x0 + 1 : x0, tx = fx - x0;
            var a = (y0 * sw + x0) << 2, c = (y0 * sw + x1) << 2, d = (y1 * sw + x0) << 2, e = (y1 * sw + x1) << 2;
            var w00 = (1 - tx) * (1 - ty), w01 = tx * (1 - ty), w10 = (1 - tx) * ty, w11 = tx * ty;
            r += src[a] * w00 + src[c] * w01 + src[d] * w10 + src[e] * w11;
            g += src[a + 1] * w00 + src[c + 1] * w01 + src[d + 1] * w10 + src[e + 1] * w11;
            b += src[a + 2] * w00 + src[c + 2] * w01 + src[d + 2] * w10 + src[e + 2] * w11;
          }
        }
        var p = y * W + x;
        out[p] = (b / n / 255 - mean[0]) / std[0];
        out[p + plane] = (g / n / 255 - mean[1]) / std[1];
        out[p + 2 * plane] = (r / n / 255 - mean[2]) / std[2];
      }
    }
  }

  async function detect(buf, w, h, targetW) {
    var px = new Uint8Array(buf);
    var W = Math.max(32, Math.round(targetW / 32) * 32), H = Math.max(32, Math.round(h * (W / w) / 32) * 32);
    var data = new Float32Array(3 * W * H);
    toTensor(px, w, h, W, H, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225], data, W);
    var feeds = {}; feeds[det.inputNames[0]] = new ort.Tensor('float32', data, [1, 3, H, W]);
    var res = await det.run(feeds), prob = res[det.outputNames[0]].data;
    var seen = new Uint8Array(W * H), stack = new Int32Array(W * H), boxes = [], raw = [], thin = [];
    for (var s = 0; s < W * H; s++) {
      if (seen[s] || prob[s] < 0.3) continue;
      var top = 0, x0 = W, x1 = 0, y0 = H, y1 = 0, cnt = 0, sum = 0;
      stack[top++] = s; seen[s] = 1;
      while (top) {
        var q = stack[--top], qx = q % W, qy = (q / W) | 0;
        cnt++; sum += prob[q];
        if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
        if (qx > 0 && !seen[q - 1] && prob[q - 1] >= 0.3) { seen[q - 1] = 1; stack[top++] = q - 1; }
        if (qx < W - 1 && !seen[q + 1] && prob[q + 1] >= 0.3) { seen[q + 1] = 1; stack[top++] = q + 1; }
        if (qy > 0 && !seen[q - W] && prob[q - W] >= 0.3) { seen[q - W] = 1; stack[top++] = q - W; }
        if (qy < H - 1 && !seen[q + W] && prob[q + W] >= 0.3) { seen[q + W] = 1; stack[top++] = q + W; }
      }
      var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (cnt < 12 || bh < 3 || sum / cnt < 0.5) continue;
      (bh > bw * 1.6 ? thin : raw).push([x0, y0, x1, y1]);
    }
    // Um "I" sozinho no começo ou fim da linha vira uma mancha estreita: junta com a linha vizinha.
    thin.forEach(function (t) {
      var h = t[3] - t[1] + 1, best = null, bg = 1.3 * h;
      raw.forEach(function (b) {
        var bh = b[3] - b[1] + 1, over = Math.min(t[3], b[3]) - Math.max(t[1], b[1]) + 1, gap = Math.max(b[0] - t[2], t[0] - b[2]);
        if (over > 0.6 * Math.min(h, bh) && h < 1.6 * bh && h > 0.5 * bh && gap < bg) { bg = gap; best = b; }
      });
      if (best) { best[0] = Math.min(best[0], t[0]); best[2] = Math.max(best[2], t[2]); }
      else if (h <= (t[2] - t[0] + 1) * 2.2) raw.push(t);
    });
    for (var k = 0; k < raw.length; k++) {
      x0 = raw[k][0]; y0 = raw[k][1]; x1 = raw[k][2]; y1 = raw[k][3]; bw = x1 - x0 + 1; bh = y1 - y0 + 1;
      var pad = (bw * bh * 1.7) / (2 * (bw + bh));      // "unclip" do DBNet
      var sx = w / W, sy = h / H;
      var X0 = Math.max(0, Math.floor((x0 - pad) * sx)), X1 = Math.min(w, Math.ceil((x1 + 1 + pad) * sx));
      var Y0 = Math.max(0, Math.floor((y0 - pad) * sy)), Y1 = Math.min(h, Math.ceil((y1 + 1 + pad) * sy));
      if (X1 - X0 < 10 || Y1 - Y0 < 8) continue;
      boxes.push([X0, Y0, X1, Y1]);
    }
    return boxes;
  }

  async function recognize(buf, w, h) {
    var px = new Uint8Array(buf);
    var dw = Math.max(16, Math.min(1600, Math.round(48 * w / h)));
    var W = Math.ceil(Math.max(dw, 48) / 32) * 32;
    var data = new Float32Array(3 * 48 * W);
    toTensor(px, w, h, dw, 48, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5], data, W);
    var feeds = {}; feeds[rec.inputNames[0]] = new ort.Tensor('float32', data, [1, 3, 48, W]);
    var out = (await rec.run(feeds))[rec.outputNames[0]];
    var T = out.dims[1], C = out.dims[2], d = out.data, last = 0, chars = [];
    for (var t = 0; t < T; t++) {
      var best = 0, bv = -1, o = t * C;
      for (var c = 0; c < C; c++) if (d[o + c] > bv) { bv = d[o + c]; best = c; }
      if (best && best !== last) chars.push({ c: CHARS[best] || '', p: bv, t: t, e: t });
      else if (best && chars.length) chars[chars.length - 1].e = t;
      last = best;
    }
    var words = [], cur = null, text = '', conf = 0, step = W / T * (w / dw);
    chars.forEach(function (k) {
      conf += k.p;
      if (k.c === ' ') { cur = null; return; }
      if (!cur) { cur = { t: '', p: 0, a: k.t, b: k.e }; words.push(cur); }
      cur.t += k.c; cur.p += k.p; cur.b = k.e;
    });
    words = words.map(function (k) {
      text += (text ? ' ' : '') + k.t;
      return { t: k.t, p: +(k.p / k.t.length).toFixed(3), x0: Math.max(0, Math.round((k.a - 0.6) * step)), x1: Math.min(w, Math.round((k.b + 1.6) * step)) };
    });
    return { text: text, conf: chars.length ? conf / chars.length : 0, words: words };
  }

  root.Engine = { init: init, detect: detect, recognize: recognize };

  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    root.onmessage = async function (ev) {
      var m = ev.data;
      try {
        var r = null;
        if (m.op === 'init') await init(m.cfg);
        else if (m.op === 'det') r = await detect(m.buf, m.w, m.h, m.tw);
        else if (m.op === 'rec') r = await recognize(m.buf, m.w, m.h);
        root.postMessage({ id: m.id, r: r });
      } catch (e) { root.postMessage({ id: m.id, err: String(e && e.message || e) }); }
    };
  }
})(typeof self !== 'undefined' ? self : this);
