// La cabeza de la Caja de ritmos: qué hay en cada pad, qué se toca y cuándo. Sin sonido ni pantalla, para poder probarla sola.
// Un compás de cuatro tiene 192 pulsitos: 12 por cada uno de los 16 pasos. Así caben los redobles de 1/32 (6) y los tresillos (8).
// En el bambuco y el pasillo el compás tiene 12 pasos: lo dice compas() al abrir la Caja. Lo que esté escrito más allá se guarda, pero no suena.
export let PASOS = 16, TIEMPO = 4; export const compas = (n, tiempo = 4) => { PASOS = n === 12 ? 12 : 16; TIEMPO = PASOS === 12 && tiempo === 6 ? 6 : 4; /* en 6/8, dos grupos de seis */ }, vuelta = () => PASOS * 12;
export const TICKS = 192, STEP = 12, LETTERS = ['A', 'B', 'C', 'D'], REPS = [[0, 'No'], [24, '1/8'], [12, '1/16'], [6, '1/32'], [8, 'Tresillo']];
export const BOXES = [['urbana', 'Urbana', 'Trap y reguetón'], ['club', 'Club', 'House y techno'], ['setentera', 'Setentera', 'Disco y soul'], ['ochenta', 'Años 80', 'Synthpop y boogie'], ['lofi', 'Lo-fi', 'Hip hop de vinilo'], ['dura', 'Dura', 'Hardstyle y drill'], ['latina', 'Latina', 'Salsa y cumbia'], ['africa', 'África', 'Djembé y kalimba']];
// La familia de cada puesto; el color sale de aquí. 12 y 13 son para los sonidos de la persona.
const KIND = ['bombo', 'bombo', 'caja', 'caja', 'plato', 'plato', 'caja', 'perc', 'perc', 'perc', 'bajo', 'bajo', 'mio', 'mio', 'fx', 'plato'], HAND = { latina: ['bombo', 'bombo', 'caja', 'caja', 'raspa', 'raspa', 'caja', 'raspa', 'perc', 'caja', 'perc', 'perc', 'mio', 'mio', 'perc', 'perc'], africa: ['bombo', 'bombo', 'perc', 'caja', 'raspa', 'raspa', 'caja', 'raspa', 'perc', 'caja', 'perc', 'perc', 'mio', 'mio', 'nota', 'nota'] };
export const kindOf = (s, i) => (Array.isArray(s) ? (HAND[s[0]] || KIND)[s[1]] : i === 12 || i === 13 || s ? 'mio' : KIND[i]);
export const KNOBS = [['tone', 'Tono', -12, 12, 0], ['len', 'Largo', 0, 1, 1], ['cut', 'Filtro', 0, 1, 1], ['drive', 'Fuerza', 0, 1, 0], ['pan', 'Lugar', -1, 1, 0], ['vol', 'Volumen', 0, 1, .8]];
// Los ritmos listos, por época. Cada uno trae la caja que mejor le va.
export const SHELF = [['Retro', { disco: 'setentera', soul70: 'setentera', boogie: 'ochenta', synthpop: 'ochenta', italo: 'ochenta', rap80: 'urbana', freestyle: 'ochenta', newjack: 'ochenta', synthwave: 'ochenta' }], ['Latino', { salsa: 'latina', cumbia: 'latina', bolero: 'latina', bachata: 'latina', merengue: 'latina', chacha: 'latina', bossa: 'latina', flamenco: 'latina', peru: 'latina', nortena: 'latina', despecho: 'latina', bambuco: 'latina', pasillo: 'latina', pasillolento: 'latina', vallenato: 'latina', merenguev: 'latina', sonv: 'latina', tumbado: 'latina' }], ['África', { afrobeat70: 'africa', highlife: 'africa', soukous: 'africa', djembe: 'africa', afro: 'africa', afrohouse: 'africa', amapiano: 'club' }], ['Urbano', { trap: 'urbana', dembow: 'urbana', drill: 'dura', hiphop: 'lofi', dubstep: 'dura', electro: 'urbana' }], ['Club', { house: 'club', techno: 'club', deephouse: 'club', trance: 'club', eurotrance: 'club', ukgarage: 'club', dnb: 'dura', hardstyle: 'dura' }]];
export const boxFor = (genre) => SHELF.map(([, l]) => l[genre]).find(Boolean) || null;

const num = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), round = (v) => Math.round(v * 1000) / 1000;
export const factory = (i) => i !== 12 && i !== 13;
export const newPad = (box, i) => ({ s: factory(i) ? [box, i] : null, tone: 0, len: 1, cut: 1, drive: 0, pan: 0, vol: .8, mute: false, rep: 0, in: 0, out: 1 });
export const blank = (box = 'urbana') => ({ v: 1, box, name: '', pads: Array.from({ length: 16 }, (_, i) => newPad(box, i)), pats: { A: {}, B: {}, C: {}, D: {} }, cur: 'A', order: [], swing: 0 });
// Lo guardado, o lo que llegue de otra versión, queda dentro de sus límites.
export function clean(d) {
  if (!d || typeof d !== 'object') return blank(); const ids = BOXES.map((b) => b[0]), box = ids.includes(d.box) ? d.box : 'urbana', out = blank(box);
  out.name = typeof d.name === 'string' ? d.name.slice(0, 60) : ''; out.swing = num(d.swing, 0, 1, 0); out.cur = LETTERS.includes(d.cur) ? d.cur : 'A'; out.order = (Array.isArray(d.order) ? d.order : []).filter((x) => LETTERS.includes(x)).slice(0, 16);
  out.pads = out.pads.map((p, i) => { const q = d.pads?.[i]; if (!q || typeof q !== 'object') return p; KNOBS.forEach(([k, , a, b, z]) => { p[k] = num(q[k], a, b, z); }); p.mute = q.mute === true; p.rep = REPS.some((r) => r[0] === q.rep) ? q.rep : 0; p.in = num(q.in, 0, .99, 0); p.out = num(q.out, p.in + .005, 1, 1);
    const s = q.s; p.s = Array.isArray(s) && ids.includes(s[0]) && Number.isInteger(s[1]) && s[1] >= 0 && s[1] < 16 && factory(s[1]) ? [s[0], s[1]] : s && typeof s.own === 'string' && /^[\w-]{1,40}$/.test(s.own) ? { own: s.own, name: String(s.name || 'Mi sonido').slice(0, 24) } : s === null ? null : p.s; return p; });
  LETTERS.forEach((l) => Object.entries(d.pats?.[l] || {}).forEach(([i, hits]) => { i = Number(i); if (!Number.isInteger(i) || i < 0 || i > 15) return; Object.entries(hits || {}).forEach(([t, v]) => { t = Number(t); if (Number.isInteger(t) && t >= 0 && t < TICKS && Number.isFinite(v) && v > 0) (out.pats[l][i] = out.pats[l][i] || {})[t] = round(Math.min(1, v)); }); }));
  return out;
}
const copy = (d) => JSON.parse(JSON.stringify(d));
export const count = (pat) => Object.values(pat).reduce((n, l) => n + Object.keys(l).length, 0);
export const total = (d) => LETTERS.reduce((n, l) => n + count(d.pats[l]), 0);
export const heard = (d) => (d.order.length ? d.order : [d.cur]);
export const letterAt = (d, bar) => { const l = heard(d); return l[bar % l.length]; };
// Lo que se mece: los pasos pares se atrasan, hasta medio paso. Lo que va dentro del paso se corre menos, para no pisar al que sigue.
export const late = (swing, tick) => { const s = Math.floor(tick / STEP), k = (tick % STEP) / STEP; return s % 2 ? swing * .5 * (1 - k) : swing * .5 * k; };
export const golpes = (l, s) => { const o = []; for (let t = s * STEP; t < (s + 1) * STEP; t++) if (l && l[t]) o.push([t, l[t]]); return o; };
// Escribir en un paso: n golpes parejos (1 a 4), o ninguno.
export function setStep(d, pad, s, vel, n = 1) {
  const o = copy(d), pat = o.pats[o.cur], l = pat[pad] = pat[pad] || {}; for (let t = s * STEP; t < (s + 1) * STEP; t++) delete l[t]; if (vel) for (let k = 0; k < n; k++) l[s * STEP + Math.round(k * STEP / n)] = round(vel); if (!Object.keys(l).length) delete pat[pad]; return o;
}
export const louder = (d, pad, s, vel) => { const o = copy(d), l = o.pats[o.cur][pad] || {}; golpes(l, s).forEach(([t]) => { l[t] = round(Math.max(.1, Math.min(1, vel))); }); return o; };
export function write(d, letter, pad, tick, vel) { const l = d.pats[letter][pad] = d.pats[letter][pad] || {}; l[((tick % vuelta()) + vuelta()) % vuelta()] = round(vel); return d; }
// En qué paso cae lo tocado a mano. ticks: desde el comienzo.
export function nearest(swing, ticks) { let best = 0, far = 1e9; for (let s = Math.floor(ticks / STEP) - 1; s <= Math.floor(ticks / STEP) + 2; s++) { const at = (s + late(swing, (((s * STEP) % vuelta()) + vuelta()) % vuelta())) * STEP, k = Math.abs(at - ticks); if (k < far) { far = k; best = s; } } return best * STEP; }
// Todo lo que suena en `bars` compases. at: en pasos.
export function expand(d, bars) { const o = []; for (let b = 0; b < bars; b++) Object.entries(d.pats[letterAt(d, b)]).forEach(([i, l]) => { if (d.pads[i].mute || !d.pads[i].s) return; Object.entries(l).forEach(([t, v]) => +t < vuelta() && o.push({ pad: +i, vel: v, at: b * PASOS + t / STEP + late(d.swing, +t) })); }); return o.sort((a, b) => a.at - b.at); }
// Un ritmo escrito para los tambores (js/ritmos.js), pasado a los pads. Si dura dos compases, el segundo queda en B y se encadenan.
// En las cajas de tambores de mano cada pieza tiene su propio pad: [pad, cuánto de su fuerza].
const LOW = .45, TO = { kick: 0, snare: 2, clap: 3, hatClosed: 4, hatOpen: 5, aro: 6, shaker: 7, maracon: 7, guiro: 7, guacharaca: 7, guacharacaCorta: [7, .6], tambourine: 7, conga: 8, tumba: 8, bongo: 8, bongoBajo: 8, timbal: 8, alegre: 8, tomHigh: 8, tomMid: 8, tomLow: 8, cowbell: 9, campana: 9, claves: 6, cascara: 6, cajonGrave: 0, tambora: 0, cajonAgudo: 2, palmaSeca: 3, palmaSorda: [3, LOW], ride: 5, crash: 15, yembeBajo: 1, yembe: 8, yembePalmada: 2, dundun: 1, sangban: 8, kenkeni: [8, .6], hierro: 9, shekere: 7, agogo: 9, agogoBajo: [9, .6], hablador: 8, cajaAbierto: 8, cajaQuemado: 2, cajaFondo: [8, .7], cajaCanto: [6, LOW] }, HANDTO = {
  latina: { kick: 0, cajonGrave: 0, tambora: 1, snare: 2, timbal: 2, timbalBajo: [2, .7], cajonAgudo: 2, cajonSuave: [2, LOW], clap: 3, palmaSeca: 3, palmaSorda: [3, LOW], shaker: 4, maracon: 4, hatClosed: 4, tambourine: 4, guiro: 5, hatOpen: 5, claves: 6, aro: 6, cascara: 6, tamboraPalo: 6, guacharaca: 7, guacharacaCorta: [7, .6], conga: 8, congaTapada: [8, LOW], llamador: 8, cowbell: 9, campana: 9, ride: [9, LOW], congaQuemado: 10, alegreQuemado: 10, tumba: 11, alegreBajo: 11, tomLow: 11, bongo: 14, bongoTapado: [14, LOW], alegre: 14, tomHigh: 14, bongoBajo: 15, tomMid: 15, cajaAbierto: 14, cajaQuemado: 10, cajaFondo: 11, cajaCanto: [14, LOW] },
  africa: { kick: 0, tambora: 0, cajonGrave: 0, tomLow: 1, tomMid: 1, llamador: 1, snare: 2, congaQuemado: 2, bongo: 2, timbal: 2, cajonAgudo: 2, clap: 3, palmaSeca: 3, palmaSorda: [3, LOW], hatClosed: 4, shaker: 4, maracon: 4, hatOpen: 5, guiro: 5, aro: 6, claves: 6, cascara: 6, tambourine: 7, guacharaca: 7, conga: 8, congaTapada: [8, LOW], alegre: 8, cowbell: 9, campana: 9, tumba: 10, bongoBajo: 10, alegreBajo: 10, tomHigh: 11, yembeBajo: 10, yembe: 8, yembePalmada: 2, dundun: 0, sangban: 1, kenkeni: [1, .6], hierro: 9, shekere: 4, agogo: 9, agogoBajo: [9, .6], hablador: 11, cajaAbierto: 8, cajaQuemado: 2, cajaFondo: 10, cajaCanto: [8, LOW] } };
export function fromBeat(d, p, name, box = d.box) {
  const o = copy(d), to0 = HANDTO[box] || TO; LETTERS.forEach((l) => { o.pats[l] = {}; }); o.cur = 'A'; const bars = Math.min(4, p.bars); o.order = bars > 1 ? LETTERS.slice(0, bars) : []; o.name = name || p.name || ''; o.swing = p.swing === 'swing' ? .56 : 0; const three = p.swing === 'shuffle'; // los tresillos quedan escritos en su sitio exacto
  Object.entries(p.hits).forEach(([id, l]) => { if (to0[id] == null) return; const [i, k] = [].concat(to0[id], 1); Object.entries(l).forEach(([s, v]) => { s = +s; if (s >= bars * PASOS) return; const pat = o.pats[LETTERS[Math.floor(s / PASOS)]], to = pat[i] = pat[i] || {}, t = (s % PASOS) * STEP + (three ? [0, 4, 8, 4][s % 4] : 0); to[t] = Math.max(to[t] || 0, round(v * k)); }); }); return o;
}
// Al revés, para quien solo sabe leer tambores (el dibujo de la batería en la práctica).
const BACK = ['kick', 'kick', 'snare', 'clap', 'hatClosed', 'hatOpen', 'aro', 'shaker', 'conga', 'cowbell', null, null, null, null, null, 'crash'], HANDBACK = { latina: ['cajonGrave', 'tambora', 'timbal', 'clap', 'shaker', 'guiro', 'claves', 'guacharaca', 'conga', 'cowbell', 'congaQuemado', 'tumba', null, null, 'bongo', 'bongoBajo'], africa: ['kick', 'tomLow', 'congaQuemado', 'clap', 'shaker', 'shaker', 'claves', 'tambourine', 'conga', 'cowbell', 'tumba', 'tomHigh', null, null, null, null] };
export function toBeat(d) {
  const l = heard(d), bars = l.length >= 4 ? 4 : l.length >= 2 ? 2 : 1, hits = {}; for (let b = 0; b < bars; b++) Object.entries(d.pats[l[b % l.length]]).forEach(([i, h]) => { const id = (HANDBACK[d.box] || BACK)[i]; if (!id || d.pads[i].mute) return; Object.entries(h).forEach(([t, v]) => { if (+t >= vuelta()) return; const s = b * PASOS + Math.floor(t / STEP), to = hits[id] = hits[id] || {}; to[s] = Math.max(to[s] || 0, v); }); });
  return { kit: d.box === 'club' ? 'club' : 'urban', bars, swing: 'recto', hits, fill: 0, crash: false, ...(PASOS === 12 ? { pasos: 12 } : {}) };
}
// Cambiar de caja: cada pad toma el sonido de la nueva en el mismo puesto. Lo de la persona y las perillas no se tocan.
export function swapBox(d, box) { const o = copy(d); o.box = box; o.pads.forEach((p, i) => { if (Array.isArray(p.s) || (!p.s && factory(i))) p.s = factory(i) ? [box, i] : Array.isArray(p.s) ? [box, p.s[1]] : null; if (Array.isArray(p.s)) { p.in = 0; p.out = 1; } }); return o; }

// ── Tus sonidos ──
// Dónde empieza y dónde acaba lo que suena, en muestras. Deja un respiro antes del golpe.
export function trim(x, rate) { let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); if (top < .004) return null; let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < top * .1) a++; while (b > a && Math.abs(x[b]) < top * .025) b--; return [Math.max(0, a - Math.round(rate * .004)), Math.min(x.length, b + Math.round(rate * .03))]; }
// El golpe más cercano a un punto: donde la fuerza sube de un salto. Si no hay ninguno cerca, el mismo punto.
export function snap(x, rate, at, reach = .07) {
  const w = Math.round(rate * .005), from = Math.max(w * 2, Math.round(at - reach * rate)), to = Math.min(x.length - w, Math.round(at + reach * rate)), pow = (i) => { let e = 0; for (let k = i; k < i + w; k++) e += x[k] * x[k]; return e / w; }; let best = -1, up = 0;
  for (let i = from; i < to; i += Math.max(1, w >> 2)) { const now = pow(i), was = pow(i - w) + pow(i - 2 * w), k = now / (was + 1e-5); if (now > 1e-4 && k > 3 && now - was > up) { up = now - was; best = i; } } if (best < 0) return Math.round(at);
  let p = 0; for (let k = best; k < best + w; k++) p = Math.max(p, Math.abs(x[k])); let i = Math.max(0, best - w); while (i < best + w && Math.abs(x[i]) < p * .12) i++; return Math.max(0, i - Math.round(rate * .001));
}
