// O fio entre os aparelhos: servidores de mensagens públicos (MQTT sobre WebSocket seguro). Manda por todos os que estiverem de pé;
// a sala descarta as cópias. Assim, se um servidor cai, o jogo continua pelo outro.
import { Mqtt } from './mqtt.js';
const PADRAO = [{ url: 'wss://broker.hivemq.com:8884/mqtt', ritmo: 10 }, { url: 'wss://broker.emqx.io:8084/mqtt', ritmo: 4 }];

export class Fio {
  /** on: {abriu, msg(texto), caiu} */
  constructor({ servidores, topico, id, on }) {
    this.on = on; this.id = id; this.topico = topico; this.fim = false; this.L = (Array.isArray(servidores) && servidores.length ? servidores : PADRAO).filter(s => s && /^wss?:\/\//.test(s.url)).slice(0, 3).map(s => ({ ...s, m: null, tent: 0 })); for (const s of this.L) this.liga(s);
  }
  get aberto() { return this.L.some(s => s.m && s.m.aberto); }
  liga(s) {
    if (this.fim) return; const antes = this.aberto; clearTimeout(s.volta);
    s.m = new Mqtt(s.url, { id: 'nt' + this.id + Math.random().toString(36).slice(2, 8), assina: [this.topico], testamento: { topico: this.topico, texto: JSON.stringify({ i: this.id, n: 0, t: 'x' }) }, on: {
      abriu: () => { s.tent = 0; if (!this.fim) this.on.abriu(antes); }, msg: (t, x) => { if (!this.fim) this.on.msg(x); },
      caiu: r => { s.motivo = r; if (this.fim) return; if (!this.aberto && this.on.caiu) this.on.caiu(r); s.volta = setTimeout(() => this.liga(s), Math.min(15000, 900 * 2 ** s.tent++)); },
    } });
  }
  /** Posições vão só pelo servidor principal que estiver aberto; o resto vai por todos. */
  publica(texto, leve) { if (leve) { const s = this.L.find(q => q.m && q.m.aberto); if (s) s.m.publica(this.topico, texto); } else for (const s of this.L) if (s.m) s.m.publica(this.topico, texto); }
  /** Voz só pelo servidor principal que aguenta o ritmo; o de reserva corta mensagens. */
  get temVoz() { const s = this.L.find(q => q.m && q.m.aberto); return !!s && (s.ritmo || 0) >= 8; }
  ritmo() { const s = this.L.find(q => q.m && q.m.aberto); return 1 / Math.max(2, Math.min(12, s && s.ritmo || 8)); }
  fecha() { this.fim = true; for (const s of this.L) { clearTimeout(s.volta); if (s.m) s.m.fecha(); } }
}
