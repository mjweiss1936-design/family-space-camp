// Connection to the room server, shared by the TV and phone pages.

export function savedId(store, key) {
  let id = null;
  try { id = store.getItem(key); } catch {}
  if (!/^[a-z0-9]{12}$/.test(id || '')) {
    const a = crypto.getRandomValues(new Uint8Array(12));
    id = Array.from(a, n => 'abcdefghijklmnopqrstuvwxyz0123456789'[n % 36]).join('');
    try { store.setItem(key, id); } catch {}
  }
  return id;
}

// Stays connected: retries after drops, and at once when the page comes back
// into view. Codes 4000 and up are the room's final answer, so no retry.
export class Link {
  constructor(role, room, id, on) {
    Object.assign(this, { role, room, id, on, ws: null, tries: 0, done: false, timer: 0 });
    this.wake = () => { if (!document.hidden && !this.done && (!this.ws || this.ws.readyState > 1)) this.connect(); };
    document.addEventListener('visibilitychange', this.wake);
    addEventListener('online', this.wake);
    this.connect();
  }
  connect() {
    clearTimeout(this.timer);
    if (this.ws && this.ws.readyState < 2) try { this.ws.close(); } catch {}
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = this.ws = new WebSocket(`${scheme}://${location.host}/ws?role=${this.role}&room=${this.room}&id=${this.id}`);
    ws.onopen = () => { if (ws === this.ws) this.on.status?.('open'); };
    ws.onmessage = e => {
      if (ws !== this.ws) return;
      this.tries = 0;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m[0] === 'refused') { this.refused(m[1]); return; }
      this.on.message(m);
    };
    ws.onclose = e => {
      if (ws !== this.ws) return;
      if (this.done) return;
      if (e.code >= 4000) { this.refused(e.code); return; }
      this.on.status?.('lost');
      this.timer = setTimeout(() => this.connect(), Math.min(5000, 400 * 2 ** this.tries++));
    };
  }
  refused(code) { this.stop(); this.ws.close(); this.on.status?.('refused', code); }
  send(msg) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg)); }
  stop() {
    this.done = true;
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.wake);
    removeEventListener('online', this.wake);
  }
}
