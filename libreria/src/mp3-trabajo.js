/*! Usa lamejs (LAME en JavaScript), con licencia LGPL-3.0: https://github.com/zhuker/lamejs (paquete @breezystack/lamejs 1.2.7) — licencia en libreria/lamejs-LICENSE.txt. Este archivo va aparte para que se pueda cambiar por otra versión. */
import { Mp3Encoder } from '@breezystack/lamejs';
onmessage = ({ data: { L, R, rate } }) => {
  try {
    let top = 0; for (let i = 0; i < L.length; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); const g = (top > .99 ? .99 / top : 1) * 32767, e = new Mp3Encoder(2, rate, 192), out = [], N = 1152, l = new Int16Array(N), r = new Int16Array(N); let last = 0;
    for (let i = 0; i < L.length; i += N) { l.fill(0); r.fill(0); for (let k = 0; k < N && i + k < L.length; k++) { l[k] = L[i + k] * g; r[k] = R[i + k] * g; } const b = e.encodeBuffer(l, r); if (b.length) out.push(new Uint8Array(b)); if (i - last > rate * 4) { last = i; postMessage({ part: i / L.length }); } }
    const b = e.flush(); if (b.length) out.push(new Uint8Array(b)); postMessage({ mp3: out });
  } catch (_) { postMessage({ bad: true }); }
};
