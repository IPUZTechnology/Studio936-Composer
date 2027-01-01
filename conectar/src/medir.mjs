// Cuánto tarda este equipo: suenan ocho barridos cortos, entran otra vez por el micrófono y se mira dónde quedó cada uno.
// Es la misma cuenta de la Consola (libreria/src/retraso.mjs), pero lo grabado viene de js/grabar.js y se sabe en qué instante sonó cada golpe.
import { compare } from '../../libreria/src/retraso.mjs';
export const HITS = 8, GAP = .6, LEAD = .3;
/** El barrido que suena: 30 ms, de grave a agudo. */
export function sweep(rate) { const n = Math.round(.03 * rate), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / rate; x[i] = .7 * Math.sin(2 * Math.PI * (900 * t + 70000 * t * t)) * Math.sin(Math.PI * i / n) ** 2; } return x; }
const wide = (n) => new Int16Array(n * 2);
/** 24 bits de un canal a la cinta de dos que lee `compare` (solo usa el primero). */
export function tape(bytes) { const v = new DataView(bytes), n = Math.floor(v.byteLength / 3), out = wide(n); for (let i = 0; i < n; i++) out[2 * i] = (v.getInt8(i * 3 + 2) << 8) | v.getUint8(i * 3 + 1); return out; }
/** Segundos entre el instante en que sonó y el instante en que entró. tapes: una cinta por entrada; starts: cuándo sonó cada golpe; t0: cuándo empezó la cinta. null: no se oyó claro. */
export function measure({ rate, t0, tapes, starts }) {
  const x = sweep(rate), n = tapes[0].length / 2, a = wide(n); for (const s of starts) { const p = Math.round((s - t0) * rate); for (let i = 0; i < x.length; i++) if (p + i >= 0 && p + i < n) a[2 * (p + i)] = Math.round(x[i] * 32767); }
  for (const b of tapes) { const late = compare(a, b, x, Math.round(GAP * rate), Math.round(rate / 2)); if (late != null) return late / rate; } return null;
}
