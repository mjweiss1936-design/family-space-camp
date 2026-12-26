// Small QR code maker: byte mode, error level L, versions 1-5 (up to 106 bytes).

export function qrMatrix(text) {
  const bytes = new TextEncoder().encode(text);
  const DATA = [19, 34, 55, 80, 108], ECC = [7, 10, 15, 20, 26];
  const v = DATA.findIndex(n => bytes.length <= n - 2) + 1;
  if (!v) throw new Error('QR text too long');
  const nData = DATA[v - 1], nEcc = ECC[v - 1], size = 17 + 4 * v;

  // Data: mode 0100, 8-bit length, the bytes, terminator, padding.
  const bits = [];
  const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push(val >> i & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8)); put(0, 4);
  const words = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xEC; words.length < nData; pad ^= 0xEC ^ 0x11) words.push(pad);

  // Reed-Solomon remainder over GF(256), polynomial 0x11D.
  const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = r << 1 ^ (r >> 7) * 0x11D; r ^= (b >> i & 1) * a; } return r; };
  const gen = Array(nEcc).fill(0); gen[nEcc - 1] = 1;
  for (let i = 0, root = 1; i < nEcc; i++, root = mul(root, 2))
    for (let j = 0; j < nEcc; j++) { gen[j] = mul(gen[j], root); if (j + 1 < nEcc) gen[j] ^= gen[j + 1]; }
  const rem = Array(nEcc).fill(0);
  for (const w of words) { const f = w ^ rem.shift(); rem.push(0); gen.forEach((g, i) => { rem[i] ^= mul(g, f); }); }
  const all = words.concat(rem);

  const m = Array.from({ length: size }, () => Array(size).fill(false));
  const fixed = m.map(r => r.slice());
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = !!on; fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
    set(size - 7 + dx, size - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);

  // Format: level L (01), mask 0.
  let r = 8; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537;
  const fmt = (8 << 10 | r) ^ 0x5412, f = i => fmt >> i & 1;
  for (let i = 0; i < 6; i++) set(8, i, f(i));
  set(8, 7, f(6)); set(8, 8, f(7)); set(7, 8, f(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, f(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, f(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, f(i));
  set(8, size - 8, 1);

  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let s = 0; s < size; s++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = (right + 1 & 2) === 0 ? size - 1 - s : s;
      if (fixed[y][x]) continue;
      const bit = k < all.length * 8 ? all[k >> 3] >> (7 - (k & 7)) & 1 : 0; k++;
      m[y][x] = !!(bit ^ ((x + y) % 2 === 0 ? 1 : 0));
    }
  }
  return m;
}

export function drawQR(canvas, text) {
  const m = qrMatrix(text), n = m.length + 8, s = Math.max(4, Math.floor(480 / n));
  canvas.width = canvas.height = n * s;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, n * s, n * s);
  c.fillStyle = '#000';
  m.forEach((row, y) => row.forEach((on, x) => { if (on) c.fillRect((x + 4) * s, (y + 4) * s, s, s); }));
}
