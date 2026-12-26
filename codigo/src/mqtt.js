// Cliente MQTT 3.1.1 mínimo sobre WebSocket: entrar, assinar, publicar (QoS 0), aviso de saída e batimento.
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = typeof s === 'string' ? enc.encode(s) : s, o = new Uint8Array(b.length + 2); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
const junta = l => { const o = new Uint8Array(l.reduce((a, b) => a + b.length, 0)); let i = 0; for (const b of l) { o.set(b, i); i += b.length; } return o; };
function pacote(tipo, corpo) { const h = [tipo]; let n = corpo.length; do { let d = n % 128; n = n >> 7; if (n) d |= 128; h.push(d); } while (n); return junta([Uint8Array.from(h), corpo]); }

export class Mqtt {
  /** on: {abriu, msg(topico, texto), caiu(motivo)} */
  constructor(url, { id, assina, testamento, on }) {
    this.on = on; this.aberto = false; this.buf = new Uint8Array(0); this.vivo = Date.now(); this.fim = false;
    const w = this.ws = new WebSocket(url, 'mqtt'); w.binaryType = 'arraybuffer';
    w.onopen = () => { const flags = 2 | (testamento ? 4 : 0); this.manda(pacote(0x10, junta([str('MQTT'), Uint8Array.from([4, flags, 0, 20]), str(id), ...(testamento ? [str(testamento.topico), str(testamento.texto)] : [])]))); };
    w.onmessage = e => { this.vivo = Date.now(); this.le(new Uint8Array(e.data), assina); };
    w.onclose = () => this.cai('fechou'); w.onerror = () => this.cai('erro');
    this.prazo = setTimeout(() => { if (!this.aberto) this.cai('sem resposta'); }, 9000);
    this.bate = setInterval(() => { if (!this.aberto) return; if (Date.now() - this.vivo > 26000) return this.cai('mudo'); this.manda(Uint8Array.from([0xC0, 0])); }, 8000);
  }
  manda(b) { if (this.ws.readyState === 1) this.ws.send(b); }
  publica(topico, texto) { if (this.aberto) this.manda(pacote(0x30, junta([str(topico), enc.encode(texto)]))); }
  le(b, assina) {
    let q = this.buf.length ? junta([this.buf, b]) : b;
    for (;;) {
      if (q.length < 2) break; let n = 0, m = 1, i = 1, d; do { if (i >= q.length) { this.buf = q.slice(); return; } d = q[i++]; n += (d & 127) * m; m *= 128; } while (d & 128 && i < 5); if (q.length < i + n) break;
      const tipo = q[0] >> 4, c = q.subarray(i, i + n); q = q.subarray(i + n);
      if (tipo === 2) { if (c[1]) { this.cai('recusado ' + c[1]); return; } this.manda(pacote(0x82, junta([Uint8Array.from([0, 1]), ...assina.flatMap(t => [str(t), Uint8Array.from([0])])]))); }
      else if (tipo === 9) { clearTimeout(this.prazo); this.aberto = true; this.on.abriu(); }
      else if (tipo === 3) { const t = c[0] << 8 | c[1], topico = dec.decode(c.subarray(2, 2 + t)); this.on.msg(topico, dec.decode(c.subarray(2 + t))); }
    }
    this.buf = q.slice();
  }
  cai(motivo) { if (this.fim) return; this.fim = true; this.aberto = false; clearTimeout(this.prazo); clearInterval(this.bate); try { this.ws.close(); } catch { /* já era */ } this.on.caiu(motivo); }
  /** Sai de propósito: o testamento não é publicado, quem chama avisa antes. */
  fecha() { if (this.fim) return; this.manda(Uint8Array.from([0xE0, 0])); this.fim = true; this.aberto = false; clearTimeout(this.prazo); clearInterval(this.bate); try { this.ws.close(); } catch { /* já era */ } }
}
