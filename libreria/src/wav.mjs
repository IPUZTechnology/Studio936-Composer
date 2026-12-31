// Lo que se sabe de un WAV sin decodificarlo: si sirve para las tiendas, cuánto dura y su dibujo. b: Uint8Array del archivo completo.
// La misma regla del servidor (src/revision.js en la API): PCM estéreo de 16 o 24 bits, desde 44,1 kHz.
export function readWav(b, bars = 150) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (i) => String.fromCharCode(...b.subarray(i, i + 4)); if (b.length < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null; let f = null, at = 0, size = 0;
  for (let i = 12; i + 8 <= b.length;) { const n = v.getUint32(i + 4, true); if (tag(i) === 'fmt ' && i + 24 <= b.length) f = { kind: v.getUint16(i + 8, true), chans: v.getUint16(i + 10, true), rate: v.getUint32(i + 12, true), bits: v.getUint16(i + 22, true) }; if (tag(i) === 'data') { at = i + 8; size = Math.min(n, b.length - at); break; } i += 8 + n + (n & 1); }
  if (!f || !at || ![1, 65534].includes(f.kind) || f.chans !== 2 || ![16, 24].includes(f.bits) || f.rate < 44100 || f.rate > 192000) return null;
  const step = f.bits / 8 * 2, all = Math.floor(size / step), peaks = [], hop = Math.max(1, Math.floor(all / bars / 400)); if (all < f.rate / 2) return null;
  for (let k = 0; k < bars; k++) { let m = 0; for (let i = Math.floor(k * all / bars), z = Math.floor((k + 1) * all / bars); i < z; i += hop) { const p = at + i * step, x = f.bits === 16 ? v.getInt16(p, true) / 32768 : v.getInt8(p + 2) / 128; m = Math.max(m, Math.abs(x)); } peaks.push(m); }
  const top = Math.max(...peaks); if (top < .002) return null; return { rate: f.rate, bits: f.bits, dur: all / f.rate, wave: peaks.map((x) => Math.round(x / top * 100)) };
}
// Lo que sugieren las cuatro respuestas (0 sí, 1 a medias, 2 no). La última es si cuida a quien oye. Decide la persona.
export function suggest(a) { if (a.some((x) => x === null)) return ''; if (a.slice(0, 3).includes(2)) return 'no'; if (a[3]) return 'arreglar'; return a.includes(1) ? 'recomendada' : 'aprobada'; }
