// Cántalo en el Looper: de lo que se cantó a lo que toca el instrumento. Solo cuentas, sin navegador (se prueba en pruebas/canta-looper.prueba.mjs).
export const FITS = { aire: 0, suave: .6, justo: 1 };
// Dónde canta cómodo cada instrumento: la voz se sube o se baja por octavas completas hasta ahí.
const HOME = { bajo: 40, guitarra: 59, rhodes: 62, piano: 62, sinte: 64, cuerdas: 65, vientos: 67, otro: 62 }, BY = { lead: 67, ukulele: 67, tres: 64, tiple: 62, tipleSolo: 67, acordeon: 72, cello: 50, violin: 71, sax: 60, trumpet: 67, trombones: 55, gaita: 72, gaitaMacho: 62, millo: 76, colchon: 60, pad: 60 };
export const CHORDS = ['guitarra', 'rhodes', 'piano', 'sinte', 'cuerdas', 'otro'];
const mod = (n) => ((n % 12) + 12) % 12, mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
export const lift = (notes, kind, inst) => (notes.length ? 12 * Math.round(((BY[inst] || HOME[kind] || 62) - mid(notes.map((n) => n.pitch))) / 12) : 0);
// La tonalidad: la de los acordes de la canción; si no hay, la de todo lo que se ha cantado.
export const keyOf = (D, chords, sung) => { const l = chords.flat().flatMap((c) => c.map((p, i) => ({ pitch: p, dur: i ? 1 : 1.6 }))); return l.length > 5 ? D.detectKey(l) : sung.length >= 4 ? D.detectKey(sung) : null; };
const triad = (m, key) => { if (!key) return [m, m + 7, m + 12]; const sc = (key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((v) => mod(v + key.root)), i = sc.indexOf(mod(m)); return i < 0 ? [m, m + 7, m + 12] : [0, mod(sc[(i + 2) % 7] - m), mod(sc[(i + 4) % 7] - m)].map((v) => m + v); };
// El acorde de la canción, acomodado cerca de donde se cantó.
const near = (pcs, m) => { const top = m + 4, out = pcs.slice(0, 4).map((p) => top - mod(top - p)); return [...new Set(out)].sort((a, b) => a - b); };

// heard: [{ start, dur, pitch, vel }] en segundos desde que empezó la capa. o: { sec (lo que dura la pista), pos (en qué segundo de la pista empezó), bpm, fit, key, up (semitonos), full (con acorde), chords ([compás] → [[notas]…]), drums }.
// Salen las notas listas para tocar: { at, dur, midi, vel }, con «at» en la pista.
export function shape(D, heard, o) {
  const beat = 60 / o.bpm, k = FITS[o.fit] ?? .6, list = heard.filter((n) => n.start > -.12 && n.start < o.sec - (k ? .1 : .02)).map((n) => ({ ...n, start: Math.max(0, n.start + o.pos) })); if (!list.length) return [];
  const got = D.arrange(list, { bpm: o.bpm, grid: .25, amount: k, key: o.drums ? null : o.key, poly: !!o.drums }), out = [], seen = new Set();
  for (const n of got) {
    const at = (((n.beat * beat) % o.sec) + o.sec) % o.sec, dur = Math.min(n.dur * beat, o.sec), vel = Math.max(.2, Math.min(1, n.vel)); let play = [n.midi];
    if (o.drums) { const id = n.midi + ':' + Math.round(at * 40); if (seen.has(id)) continue; seen.add(id); } else { const m = n.midi + o.up, bar = Math.floor(at / beat / 4 + 1e-6), of = o.chords?.length ? o.chords[bar % o.chords.length] : null; play = !o.full ? [m] : of?.length ? near(of[Math.min(of.length - 1, Math.floor((at / beat / 4 - bar + 1e-6) * of.length))], m) : triad(m, o.key); }
    play.forEach((midi, i) => out.push({ at: at + i * .011, dur, midi, vel: play.length > 1 ? vel * .8 : vel }));
  }
  return out.sort((a, b) => a.at - b.at);
}
// La cola de la última nota sigue sonando al volver a empezar.
export function wrap(x, n) { const out = new Float32Array(n); for (let i = 0; i < x.length; i++) out[i % n] += x[i]; return out; }
// Una capa se guarda con un poco de más a los lados: aquí, lo mismo de la vuelta.
export const pad = (x, p) => { const n = x.length, y = new Float32Array(n + 2 * p); for (let i = 0; i < y.length; i++) y[i] = x[(((i - p) % n) + n) % n]; return y; };
const NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si']; export const noteName = (m) => NAMES[mod(Math.round(m))];
