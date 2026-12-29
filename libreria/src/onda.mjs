// Lo que la consola de DJ saca del sonido: el dibujo por graves, medios y agudos, qué tan fuerte es, y cuentas de tempo y clave.
import { RATE } from '../../karaoke/src/canales.mjs';
export const FPS = 100;
// Cien cuadros por segundo. ch: canales Int16.
export function bands(ch) {
  const hop = RATE / FPS, n = Math.ceil(ch[0].length / hop), out = [0, 1, 2].map(() => new Uint8Array(n)), a = ch[0], b = ch[1] || a, kl = 1 - Math.exp(-2 * Math.PI * 190 / (RATE / 2)), kh = 1 - Math.exp(-2 * Math.PI * 2400 / (RATE / 2)); let lo = 0, lo2 = 0, hi = 0, all = 0;
  for (let k = 0; k < n; k++) { let s0 = 0, s1 = 0, s2 = 0, c = 0; for (let i = Math.floor(k * hop); i < Math.min(a.length, (k + 1) * hop); i += 2) { const v = (a[i] + b[i]) / 65536; lo += kl * (v - lo); lo2 += kl * (lo - lo2); hi += kh * (v - hi); const h = v - hi, m = hi - lo2; s0 += lo2 * lo2; s1 += m * m; s2 += h * h; c++; } c = Math.max(1, c); all += s0 + s1 + s2; [s0, s1, s2].forEach((s, j) => { out[j][k] = Math.min(255, Math.sqrt(s / c) * 640); }); }
  return { bands: out, power: all / Math.max(1, a.length / 2) };
}
// A un canal y a 11 025, para buscar el pulso (js/karaoke-daw.js).
export function small(ch) { const a = ch[0], b = ch[1] || a, o = new Float32Array(Math.floor(a.length / 4)); for (let i = 0, k = 0; k < o.length; k++, i += 4) o[k] = (a[i] + b[i] + a[i + 1] + b[i + 1] + a[i + 2] + b[i + 2] + a[i + 3] + b[i + 3]) / 262144; return o; }
// Con qué tempo se cuenta una canción para que vaya con otra: a veces es el doble o la mitad.
export function fold(bpm, to) { let f = 1; while (to / (bpm * f) > 1.42) f *= 2; while (to / (bpm * f) < .705) f /= 2; return f; }
// Si dos canciones pegan: tempo a menos de 6 % y claves vecinas (la misma, la relativa, una quinta). Sin clave, manda el tempo.
export function goes(a, b) {
  if (!a.bpm || !b.bpm) return false; if (Math.abs(b.bpm / (a.bpm * fold(a.bpm, b.bpm)) - 1) > .06) return false; if (!a.key || !b.key) return true;
  const wheel = (k) => ((((k.pc + (k.minor ? 3 : 0)) % 12 + 12) * 7) % 12), d = Math.abs(wheel(a.key) - wheel(b.key)), far = Math.min(d, 12 - d); return far === 0 || (far === 1 && !!a.key.minor === !!b.key.minor);
}
export function wavHead(frames) { const v = new DataView(new ArrayBuffer(44)), t = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0))), size = frames * 4; t(0, 'RIFF'); v.setUint32(4, 36 + size, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, size, true); return v.buffer; }
