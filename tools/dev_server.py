"""Stand-in for Cloudflare, for testing on one computer: python tools/dev_server.py
Serves public/ and speaks the same room protocol as server/worker.js."""
import asyncio, base64, hashlib, json, mimetypes, re, sys
from pathlib import Path
from urllib.parse import urlsplit, parse_qs, unquote

ROOT = Path(__file__).resolve().parent.parent / 'public'
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8770
rooms = {}


class Sock:
    def __init__(self, writer, role, id):
        self.w, self.role, self.id, self.open = writer, role, id, True

    def frame(self, op, data):
        n = len(data)
        head = bytes([0x80 | op]) + (bytes([n]) if n < 126 else b'\x7e' + n.to_bytes(2, 'big') if n < 65536 else b'\x7f' + n.to_bytes(8, 'big'))
        try: self.w.write(head + data)
        except Exception: pass

    def send(self, msg):
        if self.open: self.frame(1, json.dumps(msg, separators=(',', ':')).encode())

    def close(self, code):
        if self.open:
            self.frame(8, code.to_bytes(2, 'big')); self.open = False


async def read_message(r):
    data = b''
    while True:
        a, b = await r.readexactly(2)
        n = b & 127
        if n > 125: n = int.from_bytes(await r.readexactly(2 if n == 126 else 8), 'big')
        mask = await r.readexactly(4)
        part = bytes(c ^ mask[i & 3] for i, c in enumerate(await r.readexactly(n)))
        if a & 15 >= 8: return a & 15, part
        data += part
        if a & 128: return 1, data


async def play(r, w, q):
    role, room, me = q['role'], rooms.setdefault(q['room'], []), Sock(w, q['role'], q['id'])
    live = lambda k: [s for s in room if s.role == k and s.open and s is not me]
    others = [s for s in live(role) if s.id != me.id]
    if role == 'tv' and others: me.send(['refused', 4009]); me.close(4009)
    elif role == 'phone' and len(others) >= 4: me.send(['refused', 4003]); me.close(4003)
    else:
        for s in live(role):
            if s.id == me.id: s.close(4001)
        room.append(me)
        if role == 'tv':
            for s in live('phone'): me.send(['join', s.id]); s.send(['tv', True])
        else:
            for s in live('tv'): s.send(['join', me.id])
            me.send(['tv', bool(live('tv'))])
    try:
        while me.open:
            op, data = await read_message(r)
            if op == 8: break
            if op != 1: continue
            msg = json.loads(data)
            if role == 'phone':
                for s in live('tv'): s.send(['m', me.id, msg])
            else:
                for s in live('phone'):
                    if msg[0] == 'all': s.send(msg[1])
                    elif msg[0] == 'to' and msg[1] == s.id: s.send(msg[2])
    except (asyncio.IncompleteReadError, ConnectionError): pass
    finally:
        me.close(1000)
        if me in room:
            room.remove(me)
            if not any(s.id == me.id for s in live(role)):
                for s in live('tv' if role == 'phone' else 'phone'):
                    s.send(['leave', me.id] if role == 'phone' else ['tv', False])


async def handle(r, w):
    try:
        head = (await r.readuntil(b'\r\n\r\n')).decode('latin1').split('\r\n')
        url = urlsplit(head[0].split(' ')[1])
        hdr = {k.lower(): v.strip() for k, _, v in (h.partition(':') for h in head[1:])}
        if url.path == '/ws':
            q = {k: v[0] for k, v in parse_qs(url.query).items()}
            if not (re.fullmatch('[A-Z]{4}', q.get('room', '')) and re.fullmatch('[a-z0-9]{12}', q.get('id', '')) and q.get('role') in ('tv', 'phone')):
                w.write(b'HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n'); return
            key = base64.b64encode(hashlib.sha1((hdr['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()
            w.write(f'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {key}\r\n\r\n'.encode())
            await play(r, w, q)
            return
        path = unquote(url.path).lstrip('/') or 'index.html'
        if path.startswith('test/'): path = '../tools/' + path
        f = (ROOT / path).resolve()
        if not f.suffix: f = f.with_suffix('.html')
        ok = (f.is_relative_to(ROOT) or f.is_relative_to(ROOT.parent / 'tools' / 'test')) and f.is_file()
        body = f.read_bytes() if ok else b'Not found'
        kind = mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
        if f.suffix == '.js': kind = 'text/javascript'
        w.write(f'HTTP/1.1 {"200 OK" if ok else "404 Not Found"}\r\nContent-Type: {kind}\r\nContent-Length: {len(body)}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n'.encode() + body)
        await w.drain()
    except (asyncio.IncompleteReadError, ConnectionError): pass
    finally: w.close()


async def main():
    server = await asyncio.start_server(handle, '127.0.0.1', PORT)
    print(f'http://localhost:{PORT}', flush=True)
    async with server: await server.serve_forever()

asyncio.run(main())
