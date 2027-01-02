// La banda de la consola: los mismos músicos y ritmos del estudio (js/orquesta.js y js/ritmos.js), tocando en vivo en un plato.
// Primero qué toca cada quien en cada semicorchea (sin sonido: se prueba en pruebas/banda.prueba.mjs) y después el sonido.
export const GROUPS = [
  ['Latinos', 38, [['salsa', 'Salsa', 92], ['cumbia', 'Cumbia', 95], ['vallenato', 'Paseo vallenato', 140], ['sonv', 'Son vallenato', 108], ['bolero', 'Bolero', 84], ['bachata', 'Bachata', 126], ['bossa', 'Bossa nova', 120], ['dembow', 'Reguetón', 92], ['nortena', 'Norteña', 112], ['despecho', 'Despecho', 120], ['afrobeats', 'Afrobeats', 105]]],
  ['Banda', 350, [['rock', 'Rock', 120], ['metal', 'Metal', 140], ['pop', 'Pop', 108], ['funk', 'Funk', 102], ['jazz', 'Jazz', 130], ['blues', 'Blues', 84], ['ballad', 'Balada', 72], ['reggae', 'Reggae', 78]]],
  ['Electrónica', 185, [['house', 'House', 124], ['deephouse', 'Deep house', 120], ['afrohouse', 'Afro house', 120], ['techno', 'Techno', 130], ['trance', 'Trance', 138], ['eurotrance', 'Eurotrance', 142], ['electro', 'Electro', 128], ['dnb', 'Drum & bass', 170], ['dubstep', 'Dubstep', 140]]],
];
// Los que cuentan de a tres no van en la consola, que mezcla de a cuatro: aquí solo está su tempo, en negras. El bambuco se cuenta a 100 (negra con puntillo).
const DE_TRES = [['bambuco', 'Bambuco', 150], ['pasillolento', 'Pasillo lento', 86], ['pasillo', 'Pasillo fiestero', 150], ['merenguev', 'Merengue vallenato', 177], ['tumbado', 'Corrido tumbado', 148]];
const ALL = Object.fromEntries([...GROUPS.flatMap((g) => g[2]), ...DE_TRES].map((s) => [s[0], s]));
export const nameOf = (id) => ALL[id]?.[1] || id, bpmFor = (id) => ALL[id]?.[2] || 110;
export const FORCE = ['Suave', 'Normal', 'Fuerte'], ACTS = ['Redoble', 'Corte', 'Subida', 'Final'];
const PART = ['verse', 'solo', 'chorus'], mod = (n, m = 12) => ((n % m) + m) % m;
// Cómo se llama y se dibuja cada músico.
const WHO = { bass: ['Bajo', 'bass'], contrabajo: ['Contrabajo', 'bass'], tuba: ['Tuba', 'bass'], piano: ['Piano', 'piano'], rhodes: ['Rhodes', 'rhodes'], organo: ['Órgano', 'organ'], acordeon: ['Acordeón', 'acordeon'], tres: ['Tres', 'tres'], tiple: ['Tiple', 'tiple'], tipleSolo: ['Tiple', 'tiple'], guitar: ['Guitarra', 'guitar'], guitarSteel: ['Acústica', 'guitarSteel'], guitarElectric: ['Guitarra', 'guitarElectric'], ukulele: ['Ukelele', 'ukulele'], cuerdas: ['Cuerdas', 'violin'], trombones: ['Metales', 'trombones'], metales: ['Metales', 'metales'], sordina: ['Trompeta', 'sordina'], gaita: ['Gaita', 'gaita'], gaitaMacho: ['Gaita', 'gaitaMacho'], millo: ['Millo', 'millo'], sinteAncho: ['Sinte', 'synth'], stab: ['Golpes', 'synth'], pluck: ['Notas', 'pluck'], colchon: ['Fondo', 'colchon'], rhodes70: ['Rhodes', 'rhodes'], rhodesFase: ['Rhodes', 'rhodes'], clavi: ['Clavinete', 'rhodes'], cuerdas70: ['Cuerdas', 'synth'], metales80: ['Metales', 'synth'], cristal80: ['Cristal', 'rhodes'], campanas80: ['Campanas', 'synth'], colchon80: ['Fondo', 'synth'], lider80: ['Líder', 'synth'], bajo70: ['Bajo', 'bass'], bajo80: ['Bajo', 'bass'] };
export function players(style, cast, O) {
  const kit = !O.BANDS[style].sinKit, out = [], put = (id, name, art) => out.push({ id, name, art }); if (kit) put('drums', 'Batería', 'drums'); if (cast.perc) put('perc', kit ? 'Percusión' : 'Tambores', 'drums'); if (cast.raspa) put('raspa', 'Guacharaca', 'guacharaca');
  ['bajo', 'acomp', 'adorno', 'colchon'].forEach((r) => { if (!cast[r]) return; const [n, a] = WHO[cast[r]] || (r === 'bajo' ? ['Bajo', 'bass'] : [cast[r], 'synth']); put(r, r === 'adorno' && style === 'metal' ? 'Solos' : r === 'adorno' && style === 'rock' ? 'Arpegios' : r === 'colchon' ? 'Fondo' : n, a); }); return out;
}

// ── Acordes ──
const SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], ES = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export const spanish = (n) => String(n || '').replace(/^([A-G])([#b]?)/, (_, a, b) => ES[a] + (b === '#' ? '♯' : b ? '♭' : '')).replace(/\/([A-G])([#b]?)$/, (_, a, b) => '/' + ES[a] + (b === '#' ? '♯' : b ? '♭' : '')).replace(/^(Do|Re|Mi|Fa|Sol|La|Si)([♯♭]?)m(?!aj)/, '$1$2 m').replace('dim', ' dis');
const WAYS = { mayor: [['', 0], ['', 7], ['m', 9], ['', 5]], minor: [['m', 0], ['', 8], ['', 3], ['', 10]] };
export const LOOPS = 4;
// Cuatro vueltas de cuatro compases, en la clave que sea.
export function loop(key, n) {
  const m = key.minor, L = m ? [WAYS.minor, [['m', 0], ['', 10], ['', 8], ['', 10]], [['m', 0], ['m', 5], ['', 10], ['', 3]], [['m7b5', 2], ['7', 7], ['m7', 0], ['m7', 0]]] : [WAYS.mayor, [['', 0], ['m', 9], ['', 5], ['', 7]], [['', 0], ['', 5], ['', 7], ['', 5]], [['m7', 2], ['7', 7], ['maj7', 0], ['m7', 9]]];
  return L[mod(n, L.length)].map(([k, d]) => SHARP[mod(key.pc + d)] + k);
}
// Los ocho escalones de la clave: [{ name, notes, one }]. low: la altura de la primera nota.
export function steps(key, low = 60) {
  const S = key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11], from = low + mod(key.pc - low);
  return Array.from({ length: 8 }, (_, i) => { const at = (k) => from + S[k % 7] + 12 * Math.floor(k / 7), notes = [at(i), at(i + 2), at(i + 4)], third = notes[1] - notes[0], fifth = notes[2] - notes[0], n = SHARP[mod(notes[0])]; return { note: spanish(n), name: spanish(n + (fifth === 6 ? 'dim' : third === 3 ? 'm' : '')), one: at(i), notes: notes.map((x) => (x > low + 14 ? x - 12 : x)).sort((a, b) => a - b) }; });
}
// Los acordes de una canción hecha en el estudio, dos por compás. Null si no los tiene escritos.
export function written(p) {
  const B = p?.chart?.beats, out = []; let have = 0; if (!B || !p.arrangement?.length) return null;
  p.arrangement.forEach((a) => { const b = B[a.section] || {}; for (let i = 0; i < a.bars; i++) for (const t of [0, 2]) { const n = b[i + '_' + t] || (t ? b[i + '_1'] : '') || ''; if (n) have++; out.push(n); } }); return have * 3 >= out.length / 2 ? fill(out) : null;
}
export const fill = (l) => { let was = l.find(Boolean) || ''; return l.map((n) => (was = n || was)); };
// En qué va el acorde. C: { half, lead, bar } en segundos de la canción; T: dónde va; six: cuánto dura una semicorchea de la banda, en esos mismos segundos.
export function place(C, T, six) {
  const h = C.bar / 2, n = C.half.length, k = Math.max(0, Math.min(n - 1, Math.floor((T + C.lead) / h + .03))), name = C.half[k]; let a = k, z = k + 1; while (a > 0 && C.half[a - 1] === name) a--; while (z < n && z < k + 16 && C.half[z] === name) z++;
  return { chord: name, next: C.half[z] || name, left: Math.max(1, Math.round((z * h - C.lead - T) / six)), since: Math.max(0, Math.round((T + C.lead - a * h) / six)) };
}

// ── Qué toca la banda en un paso ──
// b: { style, force, cast, mem, act: { kind, bar } }. bar: compases desde que arrancó. c: { chord, next, left, since }.
export function play(b, bar, s, c, O, R) {
  const B = O.BANDS[b.style], act = b.act, out = [], on = act && bar - act.bar, kit = !B.sinKit, id = R.GENRES.some((g) => g.id === b.style) ? b.style : R.genreFor(b.style), all = R.GENRES.find((g) => g.id === id).variants;
  const drums = (fillIn, crash) => { const p = R.preset(id, all[kit ? Math.min(b.force, all.length - 1, 2) : Math.min(1, all.length - 1)]), last = fillIn || (b.force && bar % 4 === 3); return R.at({ ...p, fill: fillIn ? 2 : b.force ? (bar % 8 === 7 ? 2 : 1) : 0, crash }, (last ? 3 : bar % 4 === 3 ? 2 : bar % 4) * (B.pasos || 16) + s, 4).filter((h) => !(kit && !fillIn && B.perc?.siempre && R.AFRICA.includes(h.id))).map((h) => ({ role: PERCS.has(h.id) && !kit ? 'perc' : 'drums', kit: p.kit, lane: h.id, vel: h.vel * (b.style === 'jazz' || b.style === 'afrohouse' ? 1 : .74), off: 0, late: h.late })); };
  const band = (more) => O.events({ style: b.style, step: s, bar: bar % 16, section: PART[b.force], ...c, cast: b.cast, mem: b.mem, first: !bar, ...more }), hit = (lane, vel) => out.push({ role: 'drums', kit: kit ? R.preset(id, all[0]).kit : 'studio', lane, vel, off: 0 });
  // Un golpe todos juntos y silencio; al final del compás, el redoble que devuelve.
  if (act?.kind === 'Corte' && on === 0) { if (!s) { out.push(...band({ since: 0 }).map((e) => ({ ...e, dur: e.lane ? undefined : 1.6 }))); hit('crash', .9); if (kit) hit('kick', .95); } else if (s > 11) out.push(...drums(true)); return out; }
  if (act?.kind === 'Final' && on >= 0) { if (!on && !s) { b.cast.tu = null; out.push(...band({ since: 0, left: 16 }).filter((e) => !e.lane).map((e) => ({ ...e, dur: 14 }))); hit('crash', 1); if (kit) hit('kick', 1); else hit('timbal', .9); } else if (on || s > 14) b.over = true; return out; }
  // Dos compases que van creciendo, sin bombo ni bajo, y se cae con todo.
  if (act?.kind === 'Subida' && (on === 0 || on === 1)) { const k = (on * 16 + s) / 32; if (!on && !s) out.push({ role: 'efecto', kind: 'subida', dur: 32, vel: 1 }); if (on ? true : s % 2 === 0) hit(kit ? 'snare' : s % 4 < 2 ? 'timbal' : 'timbalBajo', .3 + .62 * k); if (on && s > 13) return []; out.push(...band().filter((e) => e.role !== 'perc' && e.role !== 'raspa' && (e.role !== 'bajo' || !on))); return out; }
  const drop = act?.kind === 'Subida' && on === 2; if (drop && !s) { b.force = 2; b.act = null; } const roll = (act?.kind === 'Redoble' && on === 0 && s > 7) || (act?.kind === 'Final' && on === -1 && s > 7); if (act && act.kind !== 'Final' && on > (act.kind === 'Subida' ? 2 : 0)) b.act = null;
  const crash = !s && (drop || (b.force === 2 && bar % 8 === 0) || b.back); if (!s) b.back = false; if (roll || (act && on === 0 && act.kind === 'Corte')) b.back = true;
  if (kit) out.push(...drums(roll, crash)); else if (roll) out.push(...drums(true)); else if (crash) hit('crash', .6);
  out.push(...band().filter((e) => !(roll && !kit && (e.role === 'perc' || e.role === 'raspa')))); return out;
}
// Cómo se ve su onda: cuatro compases, en graves, medios y agudos.
const LOW = /kick|dundun|yembeBajo|tumba|tambora$|alegreBajo|cajaFondo|tomLow/, HIGH = /hat|ride|crash|shaker|guiro|guacharaca|maracon|claves|tambourine|cascara|campana|cowbell|hierro|shekere|agogo/;
export function look(b, O, R) {
  const k = { style: b.live, force: b.force, cast: { ...b.cast, tu: null }, mem: {} }; return Array.from({ length: 64 }, (_, i) => { const v = [0, 0, 0]; play(k, Math.floor(i / 16) + 1, i % 16, { chord: 'Am', next: 'Am', left: 16 - i % 16, since: i % 16 }, O, R).forEach((e) => { const j = e.lane ? (LOW.test(e.lane) ? 0 : HIGH.test(e.lane) ? 2 : 1) : e.role === 'bajo' ? 0 : 1; if (!b.off[e.role]) v[j] = Math.max(v[j], (e.vel || 0) * (e.lane ? .9 : .55)); }); return v; });
}
const PERCS = new Set(['conga', 'tumba', 'bongo', 'cowbell', 'claves', 'shaker', 'guiro', 'tambourine', 'clap', 'congaQuemado', 'congaTapada', 'bongoBajo', 'bongoTapado', 'timbal', 'timbalBajo', 'cascara', 'campana', 'llamador', 'alegre', 'alegreQuemado', 'alegreTapado', 'alegreBajo', 'tambora', 'tamboraPalo', 'guacharaca', 'guacharacaCorta', 'maracon', 'yembeBajo', 'yembe', 'yembePalmada', 'dundun', 'sangban', 'kenkeni', 'hierro', 'shekere', 'agogo', 'agogoBajo', 'hablador', 'cajaAbierto', 'cajaQuemado', 'cajaFondo', 'cajaCanto', 'cajonGrave', 'cajonAgudo', 'cajonSuave']);
// Cuándo empieza lo que se le pide: el redoble en este compás si alcanza; lo demás en el que viene.
export const ask = (kind, bar, s) => ({ kind, bar: kind === 'Redoble' ? (s > 9 ? bar + 1 : bar) : bar + 1 });

// ── El sonido ──
const w = () => window;
// Una nota con cualquier instrumento del estudio. Devuelve cómo soltarla.
export function note(c, dest, room, inst, midi, dur, v, when, bpm) {
  const S = w().Studio936Sintes, E = w().Studio936SampleEngine; if (S.has(inst)) return S.play(c, dest, inst, { midi, dur, vel: v, volume: v, when, roomOut: room, bpm }); const real = E.real(inst); if (!real) return null;
  return w().Studio936Guitarras.play(c, dest, real, { midi, when, dur, vel: Math.min(1, .25 + v), volume: v * .95, roomOut: room });
}
export async function tune(c, list) { const S = w().Studio936Sintes, E = w().Studio936SampleEngine; await Promise.all([...new Set(list)].filter((i) => typeof i === 'string' && !S.has(i)).map((i) => E.load(c, i))); }
export const kits = (c, style, R) => { const g = R.GENRES.find((x) => x.id === (R.GENRES.some((y) => y.id === style) ? style : R.genreFor(style))); return w().Studio936Bateria.loadKit(c, R.preset(g.id, g.variants[0]).kit).then(() => w().Studio936Bateria.trae(c, w().Studio936Orquesta.manosDe(style))).catch(() => {}); };
let hiss = null;
// Los músicos de un plato. out: su canal del mezclador; de ahí para adelante manda la consola.
export function group(c, out) {
  const O = w().Studio936Orquesta; let rows = {}, bus = null, pump = null, cut = null; const room = c.createGain(); room.connect(out);
  const open = () => { bus = c.createGain(); cut = c.createGain(); pump = c.createGain(); pump.connect(cut); cut.connect(bus); bus.connect(out); };
  const row = (style, role, off) => { const dirt = O.BANDS[style].sucio?.[role] || 0, r = rows[role]; if (r && r.dirt === dirt) return r; const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = off ? 0 : gain(style, role); p.pan.value = O.PAN[role] || 0; g.connect(p); p.connect(role === 'drums' || role === 'perc' || role === 'raspa' || role === 'bajo' || role === 'efecto' ? cut : pump); return (rows[role] = { g, p, dirt, in: dirt ? O.dirty(c, g, dirt) : g }); };
  const gain = (style, role) => (O.LEVEL[role] ?? .5) * ((role === 'perc' || role === 'raspa') && O.BANDS[style].percVol || O.BANDS[style].vol?.[role] || 1);
  return {
    hush() { if (!bus) return; const b = bus; b.gain.setTargetAtTime(0, c.currentTime, .02); setTimeout(() => b.disconnect(), 400); bus = null; rows = {}; },
    level(style, off) { Object.entries(rows).forEach(([r, x]) => x.g.gain.setTargetAtTime(off[r] ? 0 : gain(style, r), c.currentTime, .015)); },
    // «Corte» de los efectos: abre y cierra a tiempo.
    chop(gate, s, when, six) { if (!cut) return; const g = cut.gain; if (!gate) { if (cut.shut) { g.cancelScheduledValues(when); g.setTargetAtTime(1, when, .004); cut.shut = false; } return; } cut.shut = true; const n = gate.size * 4, low = 1 - gate.deep; for (let k = 0; k < 1; k += Math.min(1, n / 2)) { const p = ((s + k) % n) / n; g.setTargetAtTime(p >= .5 ? low : 1, when + k * six, .003); } },
    play(style, list, s, when, six, off, bpm) {
      if (!bus) open(); const late = O.swing(style, s, bpm), B = O.BANDS[style], E = w().Studio936SampleEngine;
      list.forEach((e) => {
        const r = row(style, e.role, off[e.role]);
        if (e.kind === 'subida') { if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), end = when + e.dur * six; n.buffer = hiss; n.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(260, when); f.frequency.exponentialRampToValueAtTime(9000, end); g.gain.setValueAtTime(.01, when); g.gain.exponentialRampToValueAtTime(.42, end - .02); g.gain.linearRampToValueAtTime(0, end); n.connect(f); f.connect(g); g.connect(r.in); n.start(when); n.stop(end + .02); return; }
        if (e.lane) { if (e.role === 'drums') E.playSampledDrum(c, r.in, e.lane, { kit: e.kit, vel: e.vel, volume: 1, when: when + (e.late || 0) * six, roomOut: room }); else w().Studio936Bateria.hit(c, r.in, e.lane, { vel: e.vel, when: when + late + (e.off || 0), volume: 1, roomOut: room }); return; }
        note(c, r.in, room, e.inst, e.midi, e.dur * six, Math.max(.05, Math.min(1, e.vel * (.94 + Math.random() * .12))), when + late + e.off + (B.e ? 0 : Math.random() * .007), bpm);
      });
      // En lo electrónico, el bombo empuja a los demás.
      if (B.e && list.some((e) => e.lane === 'kick') && s % 4 === 0 && !off.drums) { pump.gain.setValueAtTime(.4, when); pump.gain.linearRampToValueAtTime(1, when + six * 3.3); }
    },
  };
}
