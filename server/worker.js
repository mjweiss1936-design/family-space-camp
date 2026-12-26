// The network server. Each game code gets one Room, which passes messages
// between the TV page and up to four phones. The game itself runs on the TV.
//
//   phone -> TV     any JSON p arrives at the TV as ["m", phoneId, p]
//   TV -> phone(s)  ["to", phoneId, p] or ["all", p]; the phone receives p
//   room -> TV      ["join", phoneId]  ["leave", phoneId]
//   room -> phone   ["tv", true|false]
//   room -> either  ["refused", code], sent just before closing: the close alone can take seconds to arrive
//
// tools/dev_server.py speaks the same protocol for testing on one computer.

const MAX_PHONES = 4;
const MAX_PHONE_MSG = 2048;
const MAX_TV_MSG = 65536;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/ws') return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    // Only our own pages may use the server.
    let from = '';
    try { from = new URL(request.headers.get('Origin')).host; } catch {}
    if (from !== url.host) return new Response('Forbidden', { status: 403 });

    const q = url.searchParams, role = q.get('role');
    if (!/^[A-Z]{4}$/.test(q.get('room') || '') || !/^[a-z0-9]{12}$/.test(q.get('id') || '') ||
        (role !== 'tv' && role !== 'phone')) return new Response('Bad request', { status: 400 });
    return env.ROOMS.get(env.ROOMS.idFromName(q.get('room'))).fetch(request);
  },
};

export class Room {
  constructor(state) { this.state = state; }

  // Sockets that are still open, leaving out one that is on its way out.
  open(role, except) {
    return this.state.getWebSockets(role).filter(w => w !== except && w.readyState === 1);
  }
  idOf(ws) { return (ws.deserializeAttachment() || {}).id; }
  send(ws, text) { try { ws.send(text); } catch {} }
  toTV(msg) { for (const w of this.open('tv')) this.send(w, JSON.stringify(msg)); }

  async fetch(request) {
    const q = new URL(request.url).searchParams, role = q.get('role'), id = q.get('id');
    const [client, server] = Object.values(new WebSocketPair());
    const same = this.open(role).filter(w => this.idOf(w) === id);
    const others = this.open(role).filter(w => this.idOf(w) !== id);

    this.state.acceptWebSocket(server, [role]);
    server.serializeAttachment({ role, id });
    const reply = new Response(null, { status: 101, webSocket: client });

    const refuse = code => { this.send(server, JSON.stringify(['refused', code])); server.close(code, 'refused'); return reply; };
    if (role === 'tv' && others.length) return refuse(4009);
    if (role === 'phone' && new Set(others.map(w => this.idOf(w))).size >= MAX_PHONES) return refuse(4003);
    for (const w of same) w.close(4001, 'replaced');

    if (role === 'tv') {
      for (const w of this.open('phone')) {
        this.send(server, JSON.stringify(['join', this.idOf(w)]));
        this.send(w, '["tv",true]');
      }
    } else {
      this.toTV(['join', id]);
      this.send(server, JSON.stringify(['tv', this.open('tv').length > 0]));
    }
    return reply;
  }

  webSocketMessage(ws, text) {
    if (typeof text !== 'string' || ws.readyState !== 1) return;
    const { role, id } = ws.deserializeAttachment();
    if (text.length > (role === 'tv' ? MAX_TV_MSG : MAX_PHONE_MSG)) return;
    let msg;
    try { msg = JSON.parse(text); } catch { return; }
    if (role === 'phone') { this.toTV(['m', id, msg]); return; }
    if (!Array.isArray(msg)) return;
    const out = JSON.stringify(msg[0] === 'to' ? msg[2] : msg[1]);
    if (out === undefined) return;
    for (const w of this.open('phone')) {
      if (msg[0] === 'all' || (msg[0] === 'to' && this.idOf(w) === msg[1])) this.send(w, out);
    }
  }

  webSocketClose(ws, code) { this.gone(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch {} }
  webSocketError(ws) { this.gone(ws); }

  gone(ws) {
    const { role, id } = ws.deserializeAttachment() || {};
    // A phone that reconnected already has a newer socket; it hasn't left.
    if (this.open(role, ws).some(w => this.idOf(w) === id)) return;
    if (role === 'phone') this.toTV(['leave', id]);
    else if (!this.open('tv', ws).length) for (const w of this.open('phone')) this.send(w, '["tv",false]');
  }
}
