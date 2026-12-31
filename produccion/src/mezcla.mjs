// Las decisiones de la mezcla, sin sonido: se prueban en pruebas/mezcla.prueba.mjs.
// Un canal: { vol: 0 a 100 (70 es lo normal), p: izquierda −1 a derecha 1, d: cerca 0 a lejos 1, eq: cinco puntos de 0 a 100 (50 no toca), force: 0 a 100, mute }.
export const NORMAL = 70, EVEN = -20; // al abrir, todos los canales quedan parejos en EVEN LUFS; el volumen se pone desde ahí
export const clamp = (x, a, b) => Math.max(a, Math.min(b, Number.isFinite(+x) ? +x : a));
export const gainOf = (vol) => Math.pow(clamp(vol, 0, 100) / NORMAL, 2.5), volOf = (gain) => clamp(NORMAL * Math.pow(Math.max(0, gain), .4), 0, 100);
export const boost = (v) => (clamp(v, 0, 100) - 50) * .18; // ±9 dB
export const trimOf = (lufs) => Math.pow(10, clamp(EVEN - lufs, -30, 30) / 20);
// La consola de tono: graves, cuerpo, medios, presencia y agudos.
export const TONES = [['Graves', 'lowshelf', 130, 1], ['Cuerpo', 'peaking', 320, .9], ['Medios', 'peaking', 1100, .7], ['Presencia', 'peaking', 3000, .9], ['Agudos', 'highshelf', 5200, 1]];
const five = (e) => (Array.isArray(e) && e.length === 3 ? [e[0], 50, e[1], 50, e[2]] : [0, 1, 2, 3, 4].map((i) => (Array.isArray(e) ? e[i] : 50))); // las mezclas viejas traían tres: suenan igual
const volAt = (db) => Math.round(volOf(Math.pow(10, db / 20)));

export function family(sound, id = '') {
  const s = String(sound || '').toLowerCase(), i = String(id); if (/^canal:voz/.test(i) || /^voz/.test(s)) return 'voz'; if (/perc|conga|bongo|shaker|maraca/.test(s + i)) return 'perc'; if (/bateria|drum/.test(s)) return 'bateria'; if (/bass|bajo/.test(s)) return 'bajo';
  if (/guitar|lead|tres|ukulele|banjo|tiple|bandola|acustica/.test(s)) return 'guitarra'; if (/piano|rhodes|organ|teclado|pluck|stab|midi/.test(s)) return 'teclas'; if (/violin|cello|cuerdas|pad|colchon/.test(s)) return 'colchon'; return 'viento';
}
// Cuánto por debajo de la voz, a qué lado, qué tan lejos, tono y parejo.
const PLACE = {
  voz: { db: 0, p: 0, d: .05, eq: [42, 53, 57], force: 60 }, coros: { db: -8, p: .5, d: .62, eq: [34, 48, 56], force: 65 }, bajo: { db: -3, p: 0, d: .4, eq: [54, 50, 46], force: 60 }, bateria: { db: -2, p: 0, d: .82, eq: [52, 48, 54], force: 20 },
  perc: { db: -9, p: .4, d: .7, eq: [44, 48, 54], force: 20 }, guitarra: { db: -6, p: .62, d: .34, eq: [40, 48, 54], force: 35 }, teclas: { db: -6, p: .58, d: .42, eq: [42, 47, 53], force: 30 }, colchon: { db: -10, p: .8, d: .8, eq: [40, 46, 52], force: 25 }, viento: { db: -7, p: .45, d: .6, eq: [42, 50, 52], force: 35 }
};
// La primera mezcla: la voz (o quien lleve la melodía) al frente, bajo y batería al centro, y los demás repartidos a los lados.
export function firstMix(list) {
  const kinds = list.map((t) => family(t.sound, t.id)), lead = kinds.indexOf('voz') >= 0 ? kinds.indexOf('voz') : list.findIndex((t) => t.id === 'melodia'), seen = {}, out = {}; let left = 0, right = 0;
  list.forEach((t, i) => {
    let k = kinds[i]; if (i !== lead && k === 'voz') k = 'coros'; const base = i === lead ? { ...PLACE[kinds[i]], ...(kinds[i] === 'voz' ? {} : { db: 0, d: .08 }), p: 0 } : PLACE[k], n = (seen[k] = (seen[k] || 0) + 1) - 1; let p = 0, d = base.d;
    if (base.p) { const side = left <= right ? -1 : 1, w = Math.max(.25, base.p - Math.floor(n / 2) * .22); if (side < 0) left += w; else right += w; p = side * w; d = Math.min(.95, d + Math.floor(n / 2) * .16); } else if (n) { p = n % 2 ? .3 : -.3; d = Math.min(.95, d + .08 * n); }
    out[t.id] = { vol: volAt(base.db - (n > 1 && base.p ? 1.5 : 0)), p: +p.toFixed(2), d: +d.toFixed(2), eq: five(base.eq), force: base.force, mute: false };
  });
  // Nadie encima de otro: cada uno toma el puesto libre más cercano al suyo, sin cambiar de lado. Los del centro casi no se corren.
  const put = [], place = (t) => {
    const k = out[t.id], mid = !k.p, free = (p, d, z = 1) => put.every((o) => Math.abs(o.p - p) > .32 * z || Math.abs(o.d - d) > .39 * z); let best = null;
    for (const z of [1, .85, .7, .5]) if (!best) for (let i = 0; i <= 20; i++) for (let j = -19; j <= 19; j++) { const d = i / 20, p = j / 20; if ((mid ? Math.abs(p) > .3 : p * k.p <= 0) || Math.abs(p) > .9 || !free(p, d, z)) continue; const far = Math.abs(p - k.p) * (mid ? 2.5 : 1) + Math.abs(d - k.d) * .8; if (!best || far < best[0]) best = [far, p, d]; }
    if (best && !free(k.p, k.d)) [, k.p, k.d] = best; put.push(k);
  };
  if (lead >= 0) place(list[lead]); const rest = list.filter((_, i) => i !== lead); rest.filter((t) => !out[t.id].p).forEach(place); rest.filter((t) => out[t.id].p && !put.includes(out[t.id])).forEach(place);
  return out;
}
// Como estaba en el estudio: su volumen y su lado, sin nada más.
export const asStudio = (list) => Object.fromEntries(list.map((t) => [t.id, { vol: Math.round(volOf(t.gain / trimOf(t.lufs))), p: clamp(t.pan, -1, 1), d: 0, eq: [50, 50, 50, 50, 50], force: 0, mute: false }]));
export const PLACES = [['cabina', 'Cabina'], ['sala', 'Sala'], ['teatro', 'Teatro'], ['iglesia', 'Iglesia']], STEPS = ['preparar', 'mezclar', 'masterizar', 'entregar'];
// Cada parte de la canción con su nombre propio: si el coro suena tres veces, son tres partes distintas.
export function partIds(spans) { const seen = {}; return spans.map((s) => { const n = (seen[s.key] = (seen[s.key] || 0) + 1); return s.key + (n > 1 ? '#' + n : ''); }); }
// Lo que se mueve en una sola parte se guarda aparte, encima de lo de toda la canción: parts[parte][canal] = { solo lo que cambia }.
export const heardIn = (st, id, part) => ({ ...st.tracks[id], ...(part && st.parts[part]?.[id]) });
export function moveIn(st, id, part, o) {
  if (!part) return { tracks: { ...st.tracks, [id]: { ...st.tracks[id], ...o } } }; const base = st.tracks[id], own = { ...st.parts[part]?.[id], ...o };
  for (const k of Object.keys(own)) if (JSON.stringify(own[k]) === JSON.stringify(base[k])) delete own[k]; const here = { ...st.parts[part] }; if (Object.keys(own).length) here[id] = own; else delete here[id];
  const parts = { ...st.parts }; if (Object.keys(here).length) parts[part] = here; else delete parts[part]; return { parts };
}
// Cómo arreglar una grabación: cuánto de cada cosa, de 0 a 100, la voz y los coros. on: si está puesto.
export const FIX = { on: false, noise: 0, hum: 0, air: 0, ess: 0, tune: 0, time: 0, voice: 'natural', choir: false }, VOICES = [['natural', 'La suya'], ['grave', 'Más grave'], ['aguda', 'Más aguda'], ['doble', 'Doblada'], ['radio', 'De radio'], ['robot', 'Robot']];
export const cleanFix = (f) => { const o = { ...FIX, on: !!f?.on, choir: !!f?.choir, voice: VOICES.some((v) => v[0] === f?.voice) ? f.voice : 'natural' }; ['noise', 'hum', 'air', 'ess', 'tune', 'time'].forEach((k) => { o[k] = clamp(f?.[k] ?? 0, 0, 100); }); return o; };
// Lo guardado se limpia; un canal nuevo entra con su lugar en la primera mezcla.
const channel = (w) => ({ vol: clamp(w.vol, 0, 100), p: clamp(w.p, -1, 1), d: clamp(w.d, 0, 1), eq: five(w.eq).map((v) => clamp(v ?? 50, 0, 100)), force: clamp(w.force, 0, 100), mute: !!w.mute });
export function settle(saved, list, ids = []) {
  const fresh = firstMix(list), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), s = obj(saved), was = obj(s.tracks), tracks = {}, parts = {}, fix = {}, oks = {};
  for (const t of list) { const w = was[t.id]; tracks[t.id] = w && typeof w === 'object' ? channel(w) : fresh[t.id]; const f = obj(s.fix)[t.id]; if (t.lane && f && typeof f === 'object') fix[t.id] = cleanFix(f); }
  for (const p of ids) for (const t of list) { const o = obj(obj(obj(s.parts)[p])[t.id]), whole = channel({ ...tracks[t.id], ...o }), own = Object.fromEntries(Object.keys(o).filter((k) => k in whole).map((k) => [k, whole[k]])); if (Object.keys(own).length) (parts[p] = parts[p] || {})[t.id] = own; }
  for (const k of STEPS) { const o = obj(s.oks)[k]; if (o && typeof o === 'object') oks[k] = { who: String(o.who || '').slice(0, 60), at: clamp(o.at, 0, 9e15), print: String(o.print || '').slice(0, 40) }; }
  return { v: 2, tracks, parts, fix, oks, place: PLACES.some((p) => p[0] === s.place) ? s.place : 'sala', step: STEPS.includes(s.step) ? s.step : '', who: s.who === 'pro' ? 'pro' : 'casa', open: s.open !== false, style: ['natural', 'calido', 'brillo', 'fuerza'].includes(s.style) ? s.style : 'natural', much: clamp(s.much ?? 50, 0, 100) };
}
// De qué depende cada visto bueno: si algo de eso cambia después, se avisa.
const mark = (v) => { const t = JSON.stringify(v); let a = 5381; for (let i = 0; i < t.length; i++) a = (a * 33 + t.charCodeAt(i)) >>> 0; return a.toString(36) + '.' + t.length; };
export function printOf(st, step) { const a = [st.fix], b = [...a, st.tracks, st.parts, st.open, st.place], c = [...b, st.style, st.much, st.who]; return mark(step === 'preparar' ? a : step === 'mezclar' ? b : c); }
export const leadOf = (list) => list.find((t) => family(t.sound, t.id) === 'voz') || null;
