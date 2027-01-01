// Guardar sonido en FLAC: pesa la mitad o menos que un WAV y no pierde nada. Se escribe por partes, sin tener toda la canción en memoria.
const BLOCK = 4096, crcs = (bits, poly) => Uint16Array.from({ length: 256 }, (_, i) => { let c = i << (bits - 8); for (let k = 0; k < 8; k++) c = c & (1 << (bits - 1)) ? (c << 1) ^ poly : c << 1; return c & ((1 << bits) - 1); }), C8 = crcs(8, 0x07), C16 = crcs(16, 0x8005);

function writer() {
  let b = new Uint8Array(32768), n = 0, acc = 0, have = 0; const byte = (v) => { if (n === b.length) { const g = new Uint8Array(n * 2); g.set(b); b = g; } b[n++] = v; };
  const put = (v, bits) => { while (bits > 0) { const k = Math.min(8 - have, bits); acc = (acc << k) | ((v >>> (bits - k)) & ((1 << k) - 1)); have += k; bits -= k; if (have === 8) { byte(acc); acc = have = 0; } } };
  return { put, zeros(k) { while (k > 24) { put(0, 24); k -= 24; } put(0, k); }, pad() { if (have) put(0, 8 - have); }, crc8() { let c = 0; for (let i = 0; i < n; i++) c = C8[c ^ b[i]]; put(c, 8); }, crc16() { let c = 0; for (let i = 0; i < n; i++) c = ((c << 8) ^ C16[((c >> 8) ^ b[i]) & 255]) & 65535; put(c, 16); }, done: () => b.slice(0, n) };
}
// Lo que queda después de adivinar cada muestra con las anteriores: mientras más chico, menos pesa.
const GUESS = [(x, i) => x[i], (x, i) => x[i] - x[i - 1], (x, i) => x[i] - 2 * x[i - 1] + x[i - 2], (x, i) => x[i] - 3 * x[i - 1] + 3 * x[i - 2] - x[i - 3], (x, i) => x[i] - 4 * x[i - 1] + 6 * x[i - 2] - 4 * x[i - 3] + x[i - 4]];
function channel(w, x, bits) {
  const n = x.length; let same = true; for (let i = 1; same && i < n; i++) same = x[i] === x[0]; if (same) { w.put(0, 8); w.put(x[0], bits); return; }
  let order = 0, best = Infinity; for (let o = 0; o <= Math.min(4, n - 1); o++) { let s = 0; const g = GUESS[o]; for (let i = 4; i < n; i++) s += Math.abs(g(x, i)); if (s < best) { best = s; order = o; } }
  const g = GUESS[order], left = new Uint32Array(n - order); for (let i = order; i < n; i++) { const e = g(x, i); left[i - order] = e < 0 ? -2 * e - 1 : 2 * e; }
  w.put(0, 1); w.put(8 + order, 6); w.put(0, 1); for (let i = 0; i < order; i++) w.put(x[i], bits);
  const po = n === BLOCK ? 4 : 0, size = n >> po; w.put(1, 2); w.put(po, 4);
  for (let p = 0, at = 0; p < 1 << po; p++) { const len = size - (p ? 0 : order); let sum = 0; for (let i = at; i < at + len; i++) sum += left[i]; let k = 0; while (k < 24 && len * 2 ** (k + 1) < sum + len / 2) k++; w.put(k, 5); for (const end = at + len; at < end; at++) { const v = left[at]; w.zeros(v >>> k); w.put(1, 1); if (k) w.put(v & ((1 << k) - 1), k); } }
}
// deep: { bits: 16 o 24, chans: 1 o 2 }. Con 24 bits queda idéntico a lo que se grabó, muestra por muestra.
export function flac(rate, total, { bits = 16, chans = 2 } = {}) {
  const Ints = bits > 16 ? Int32Array : Int16Array, parts = []; let count = 0, wait = [new Ints(0), new Ints(0)];
  const head = writer(); [0x66, 0x4c, 0x61, 0x43, 0x80, 0, 0, 34].forEach((v) => head.put(v, 8)); head.put(BLOCK, 16); head.put(BLOCK, 16); head.put(0, 24); head.put(0, 24); head.put(rate, 20); head.put(chans - 1, 3); head.put(bits - 1, 5); head.put(Math.floor(total / 2 ** 32), 4); head.put(total >>> 0, 32); for (let i = 0; i < 16; i++) head.put(0, 8); parts.push(head.done());
  function frame(l, r) {
    const n = l.length, w = writer(), side = new Int32Array(n), mid = new Int32Array(n); let a = 0, b = 0; if (chans > 1) for (let i = 0; i < n; i++) { side[i] = l[i] - r[i]; mid[i] = (l[i] + r[i]) >> 1; if (i) { a += Math.abs(r[i] - r[i - 1]); b += Math.abs(side[i] - side[i - 1]); } } const ms = b < a;
    w.put(0xfff8, 16); w.put(7, 4); w.put({ 44100: 9, 48000: 10 }[rate] || 0, 4); w.put(chans < 2 ? 0 : ms ? 10 : 1, 4); w.put(bits > 16 ? 6 : 4, 3); w.put(0, 1); // tamaño al final de la cabecera; la frecuencia va aquí también, porque hay lectores (WebKit con GStreamer) que no la buscan en la del archivo
    if (count < 128) w.put(count, 8); else if (count < 2048) { w.put(0xc0 | count >> 6, 8); w.put(0x80 | count & 63, 8); } else { w.put(0xe0 | count >> 12, 8); w.put(0x80 | count >> 6 & 63, 8); w.put(0x80 | count & 63, 8); } count++;
    w.put(n - 1, 16); w.crc8(); if (ms) { channel(w, mid, bits); channel(w, side, bits + 1); } else { channel(w, l, bits); if (chans > 1) channel(w, r, bits); } w.pad(); w.crc16(); parts.push(w.done());
  }
  return {
    add(l, r) { const j = (a, b) => { const o = new Ints(a.length + b.length); o.set(a); o.set(b, a.length); return o; }, L = j(wait[0], l), R = chans > 1 ? j(wait[1], r) : L; let i = 0; for (; i + BLOCK <= L.length; i += BLOCK) frame(L.subarray(i, i + BLOCK), R.subarray(i, i + BLOCK)); wait = [L.slice(i), R.slice(i)]; },
    end() { if (wait[0].length) frame(wait[0], wait[1]); return new Blob(parts, { type: 'audio/flac' }); },
  };
}
