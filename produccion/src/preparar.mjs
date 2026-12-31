// Lo que se encontró en cada grabación, dicho en palabras, y con cuánto conviene arreglarlo. Sin sonido: se prueba en pruebas/mezcla.prueba.mjs.
import { FIX } from './mezcla.mjs';
export const HOP = .01;
const many = (n, one, more) => (n === 1 ? 'una ' + one : n + ' ' + more), list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]), up = (t) => t[0].toUpperCase() + t.slice(1);
// Qué vale la pena arreglar. f: lo que oyó js/preparar-trabajo.js.
export function needs(f) {
  if (!f || f.bad) return {}; const o = {}; if (f.noise != null && f.noise > -52) o.noise = 1; if (f.hum) o.hum = 1; if (f.breaths.length >= 3) o.air = 1; if (f.off.length >= 2 && f.off.length >= (f.sung || 0) * .1) o.tune = 1; if (f.hiss.length >= 4) o.ess = 1; if (f.late.length) o.time = 1; return o;
}
export const suggest = (f) => { const n = needs(f); return { ...FIX, noise: n.noise ? 60 : 0, hum: n.hum ? 100 : 0, air: n.air ? 45 : 0, ess: n.ess ? 45 : 0, tune: n.tune ? 35 : 0, time: n.time ? 85 : 0 }; };
export function tell(f, spans, len) {
  if (!f) return { what: 'Oyéndola…', state: 'oye', marks: [] }; if (f.bad) return { what: 'No pude revisarla. Suena como la grabaste.', state: 'listo', marks: [] };
  const n = needs(f), say = [], at = [], put = (l, k) => l.forEach((x) => at.push((x.a + x.b) / 2 * k / len)), where = (t) => spans.find((s) => t >= s.at && t < s.at + s.dur)?.label || ''; if (n.noise) say.push('ruido del cuarto'); if (n.hum) say.push('zumbido de corriente');
  if (n.air) { say.push(many(f.breaths.length, 'respiración', 'respiraciones')); put(f.breaths, HOP); } if (n.tune) { say.push(many(f.off.length, 'nota fuera de tono', 'notas fuera de tono')); put(f.off, HOP); } if (n.ess) { say.push('eses muy fuertes'); put(f.hiss, HOP); }
  if (n.time) { say.push((f.late[0].lag > 0 ? 'entra tarde en ' : 'entra antes en ') + list([...new Set(f.late.map((x) => x.label))].slice(0, 2))); f.late.forEach((x) => at.push((x.at + .3) / len)); }
  const cut = f.clip.length ? [...new Set(f.clip.map((c) => where(c.a)).filter(Boolean))] : [], again = cut.length ? cut : null; if (f.clip.length) put(f.clip, 1);
  if (again) say.push('se saturó en ' + list(again.slice(0, 2))); return { what: say.length ? up(list(say)) : 'Está limpia', state: Object.keys(n).length ? 'arreglar' : again ? 'grabar' : 'listo', again, marks: at.filter((x) => x >= 0 && x <= 1) };
}
