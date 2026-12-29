// Makes a QR code on the visitor's own device: QR.make(text) gives rows of true (dark) and false.
// Byte mode, medium error correction, versions 1 to 10 (up to 213 bytes), ISO/IEC 18004.
var QR = (() => {
  const PER = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const words = v => { let n = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36; } return n >> 3; };
  const room = v => words(v) - PER[v] * BLOCKS[v];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = z << 1 ^ (z >>> 7) * 0x11d; z ^= (y >>> i & 1) * x; } return z; };
  function correction(data, n) {
    const g = Array(n).fill(0); g[n - 1] = 1;
    for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) g[j] = mul(g[j], root) ^ (g[j + 1] || 0);
    const r = Array(n).fill(0);
    for (const b of data) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => { r[i] ^= mul(c, f); }); }
    return r;
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

  function make(text) {
    const bytes = [...new TextEncoder().encode(text)]; let v = 1;
    while (v < 11 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > room(v) * 8) v++;
    if (v > 10) throw new Error('Too long for this QR code');
    const bits = [], put = (n, len) => { for (let i = len - 1; i >= 0; i--) bits.push(n >>> i & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, room(v) * 8 - bits.length)); put(0, -bits.length & 7);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let pad = 0xec; data.length < room(v); pad ^= 0xec ^ 0x11) data.push(pad);

    const n = BLOCKS[v], short = n - words(v) % n, len = Math.floor(words(v) / n) - PER[v], parts = []; let at = 0;
    for (let i = 0; i < n; i++) { const d = data.slice(at, at += len + (i < short ? 0 : 1)); parts.push([d, correction(d, PER[v])]); }
    const all = [];
    for (let i = 0; i <= len; i++) for (const [d] of parts) if (i < d.length) all.push(d[i]);
    for (let i = 0; i < PER[v]; i++) for (const [, e] of parts) all.push(e[i]);

    const size = 17 + 4 * v, m = Array.from({ length: size }, () => Array(size).fill(false)), fixed = m.map(r => r.map(() => false));
    const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = !!on; fixed[y][x] = true; } };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
    const a = ALIGN[v], z = a.length - 1;
    a.forEach((cx, i) => a.forEach((cy, j) => { if ((i === 0 && j === 0) || (i === 0 && j === z) || (i === z && j === 0)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
    const format = mask => {
      let r = mask; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; // medium correction is 00
      const f = (mask << 10 | r) ^ 0x5412, bit = i => f >>> i & 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, 1);
    };
    format(0);
    if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1f25; const f = v << 12 | r; for (let i = 0; i < 18; i++) { const p = size - 11 + i % 3, q = Math.floor(i / 3); set(p, q, f >>> i & 1); set(q, p, f >>> i & 1); } }

    let i = 0;
    for (let right = size - 1; right > 0; right -= 2) {
      if (right === 6) right = 5;
      for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = (right + 1 & 2) === 0 ? size - 1 - k : k;
        if (!fixed[y][x] && i < all.length * 8) { m[y][x] = !!(all[i >> 3] >>> 7 - (i & 7) & 1); i++; }
      }
    }
    const flip = k => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && !MASKS[k](x, y)) m[y][x] = !m[y][x]; };
    const cost = () => {
      let c = 0, dark = 0;
      for (const g of [m, m[0].map((_, x) => m.map(r => r[x]))]) for (const r of g) {
        const s = r.map(b => b ? 1 : 0).join('');
        for (const run of s.match(/0{5,}|1{5,}/g) || []) c += run.length - 2;
        for (let k = 0; k <= size - 11; k++) { const p = s.substr(k, 11); if (p === '10111010000' || p === '00001011101') c += 40; }
      }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) c += 3; }
      return c + 10 * Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size));
    };
    let best = 0, low = Infinity;
    for (let k = 0; k < 8; k++) { flip(k); format(k); const c = cost(); if (c < low) { low = c; best = k; } flip(k); }
    flip(best); format(best);
    return m;
  }

  /** The code as a drawing, with the empty edge scanners need. */
  function svg(text) {
    const m = make(text), n = m.length + 8;
    return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR code for the payment"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${m.map((r, y) => r.map((b, x) => b ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
  }
  return { make, svg };
})();
if (typeof module !== 'undefined') module.exports = QR;
