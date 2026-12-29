// Los canales de un karaoke, listos para el reproductor (motor-worklet.js). Lo usan el karaoke y la Librería.
export const RATE = 44100;
export const to16 = (f) => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(-1, Math.min(1, f[i])) * 32767; return o; };
// De estéreo a un canal cuando los dos lados son iguales: ocupa la mitad.
export function split(b) { const a = b.getChannelData(0), z = b.numberOfChannels > 1 ? b.getChannelData(1) : null; let d = 0, s = 1e-9; if (z) for (let i = 0; i < a.length; i += 7) { d += (a[i] - z[i]) ** 2; s += a[i] * a[i]; } return z && d / s > 1e-5 ? [to16(a), to16(z)] : [to16(a)]; }
export function curve(ch, rate, hop) { const n = Math.round(rate * hop), a = ch[0], b = ch[1] || a, o = new Float32Array(Math.ceil(a.length / n)); for (let k = 0; k < o.length; k++) { let s = 0, c = 0; for (let i = k * n; i < Math.min(a.length, (k + 1) * n); i += 2) { const v = (a[i] + b[i]) / 65536; s += v * v; c++; } o[k] = Math.sqrt(s / Math.max(1, c)); } return o; }
// Con la canción completa y algunos canales, lo que falta es la resta. Null si los archivos no cuadran.
export function leftover(mix, stems) {
  const n = mix[0].length; if (!stems.every((c) => Math.abs(c[0].length - n) < RATE * .1)) return null;
  const left = (c) => { const o = new Int16Array(n); for (let i = 0; i < n; i++) { let v = (mix[c] || mix[0])[i]; for (const s of stems) v -= (s[c] || s[0])[i] || 0; o[i] = Math.max(-32768, Math.min(32767, v)); } return o; }, power = (c) => curve(c, RATE, .5).reduce((a, b) => a + b * b, 0), r = [left(0), left(1)];
  return power(r) < power(mix) ? r : null;
}
