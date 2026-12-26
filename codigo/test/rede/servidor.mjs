// Servidor MQTT local, só para os testes no computador.
import { createServer } from 'http'; import { WebSocketServer, createWebSocketStream } from 'ws'; import * as A from 'aedes';
const Aedes = A.Aedes || A.default, b = Aedes.createBroker ? await Aedes.createBroker() : new Aedes(), P = +(process.argv[2] || 9001); const s = createServer(); new WebSocketServer({ server: s, handleProtocols: p => p.has('mqtt') ? 'mqtt' : false }).on('connection', c => b.handle(createWebSocketStream(c))); s.listen(P, () => console.log('pronto', P));
