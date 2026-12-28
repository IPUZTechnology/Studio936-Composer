// Los ritmos de batería ya hechos y su lógica, sin pantalla ni sonido (pruebas/ritmos.prueba.js). Los usa el panel de batería (js/tambores.js).
// Un ritmo: { kit, bars (1, 2 o 4), swing, hits: { pieza: { paso: fuerza } }, fill, crash }. Dieciséis pasos por compás; fuerza de 0 a 1.
(function (root) {
  'use strict';
  const PIECES = [['crash', 'Crash'], ['ride', 'Ride'], ['hatOpen', 'Hi-hat abierto'], ['hatClosed', 'Hi-hat'], ['tomHigh', 'Tom alto'], ['tomMid', 'Tom medio'], ['tomLow', 'Tom de piso'], ['snare', 'Redoblante'], ['aro', 'Aro'], ['kick', 'Bombo'],
    ['conga', 'Conga'], ['tumba', 'Tumba'], ['bongo', 'Bongó'], ['cowbell', 'Campana'], ['claves', 'Claves'], ['shaker', 'Maraca'], ['guiro', 'Güiro'], ['tambourine', 'Pandereta'], ['clap', 'Palmas']];
  const IDS = PIECES.map((p) => p[0]), KIT = IDS.slice(0, 10), PERC = IDS.slice(10);
  const KITS = [['studio', 'Acústica'], ['rock', 'Rock'], ['soft', 'Suave'], ['electronic', 'Electrónica']];
  // Fuerzas: g fantasma, o suave, x normal, X fuerte.
  const V = { g: .24, o: .42, x: .68, X: .94 };
  const H8 = 'x.o.x.o.x.o.x.o.', H16 = 'xgogxgogxgogxgog', H4 = 'x...x...x...x...', B24 = '....X.......X...', R24 = '....x.......x...', FOUR = 'X...X...X...X...';
  const G = [
    ['rock', 'Rock', { kit: 'rock' }, {
      Suave: { kick: 'x.......x.x.....', aro: R24, hatClosed: H8 },
      Normal: { kick: 'X.......X.X.....', snare: B24, hatClosed: H8 },
      Fuerte: { kick: 'X.....X.X.X.....X..X..X...X.....', snare: '....X.......X.......X.......X..x', hatOpen: H4 + 'x...x...x.......' },
      Pesado: { kick: 'X.....x...x.....X..x......x.x...', snare: '........X...............X.......', ride: H4 } }],
    ['funk', 'Funk', { kit: 'studio' }, {
      Suave: { kick: 'x.....x...x.....', snare: '....x..g.g..x...', hatClosed: H8 },
      Normal: { kick: 'X..X......X..X..', snare: '....X..g.g..X..g', hatClosed: 'x.o.x.o.x.o.x.o.' },
      Apretado: { kick: 'X.X....X..X.....X.X...X...X..X..', snare: '....X..g.g.gX..g....X..g.gg.X.g.', hatClosed: H16 + 'xgogxgogxgogxg..', hatOpen: '..............................x.' },
      Fiesta: { kick: 'X..x..X...X..x..', snare: B24, hatClosed: 'x.o...o.x.o...o.', hatOpen: '....x.......x...', cowbell: 'x...x...x...x...', clap: '....o.......o...' } }],
    ['pop', 'Pop', { kit: 'studio' }, {
      Suave: { kick: 'x.......x.......', aro: R24, shaker: 'o.g.o.g.o.g.o.g.' },
      Normal: { kick: 'X......xX.......', snare: B24, hatClosed: H8 },
      Fuerte: { kick: 'X..x...xX.x.....', snare: B24, hatOpen: '..o...o...o...o.', hatClosed: H4, tambourine: B24 },
      Baile: { kick: FOUR, snare: B24, clap: R24, hatOpen: '..x...x...x...x.', shaker: H16 } }],
    ['ballad', 'Balada', { kit: 'soft' }, {
      Suave: { kick: 'x.......x.......', aro: R24, hatClosed: 'o...o...o...o...' },
      Normal: { kick: 'X.......x.x.....', snare: B24, hatClosed: 'x.o.x.o.x.o.x.o.' },
      Grande: { kick: 'X.......X..x....X.....x.X.......', snare: '....X.......X.......X.......X.x.', ride: 'x.o.x.o.x.o.x.o.x.o.x.o.x.o.x.o.', tomLow: '............................x.x.' } }],
    ['blues', 'Blues', { kit: 'studio', swing: 'shuffle' }, {
      Suave: { kick: 'x.......x.......', aro: R24, hatClosed: H8 },
      Normal: { kick: 'X.......X.x.....', snare: B24, hatClosed: H8 },
      Fuerte: { kick: 'X.x...x.X.x...x.', snare: '....X.g.....X.g.', ride: H8 } }],
    ['jazz', 'Jazz', { kit: 'soft', swing: 'shuffle' }, {
      Suave: { ride: 'x...x.o.x...x.o.', hatClosed: '....o.......o...' },
      Normal: { ride: 'x...x.o.x...x.o.', hatClosed: '....o.......o...', kick: 'g...g...g...g...', snare: '......o..............o....o.....' },
      Fuerte: { ride: 'X...X.x.X...X.x.', hatClosed: '....x.......x...', kick: 'o...o...o.x.o...o...o...o...o.x.', snare: '......x.......o...o...x.....X.o.' } }],
    ['bossa', 'Bossa nova', { kit: 'soft' }, {
      Suave: { kick: 'x.....o.x.....o.', aro: 'x..x..x...x..x..', hatClosed: 'o.o.o.o.o.o.o.o.' },
      Normal: { kick: 'x.....x.x.....x.', aro: 'x..x..x...x..x..', shaker: H16, hatClosed: 'o...o...o...o...' },
      Samba: { kick: 'o..oX..oo..oX..o', aro: 'x.x..x.x..x.x.x.', shaker: H16, tambourine: 'x..x..x.x..x..x.' } }],
    ['salsa', 'Salsa', { kit: 'studio' }, {
      Suave: { claves: 'x.....x.....x.......x...x.......', conga: '....x.......x.x.....x.......x.x.', shaker: H8 },
      Normal: { claves: 'x.....x.....x.......x...x.......', conga: '....X.......x.x.....X.......x.x.', tumba: '......................x.x.......', bongo: 'x.o.o.o.x.o.x.o.', guiro: 'X...x.x.X...x.x.', kick: '......x.....x...' },
      Montuno: { cowbell: 'X...x.x.X...x.x.', claves: 'x.....x.....x.......x...x.......', conga: '....X.......X.X.....X.......X.X.', tumba: '......................X.X.......', guiro: 'X...x.x.X...x.x.', shaker: H8, kick: '......x.....X...' } }],
    ['cumbia', 'Cumbia', { kit: 'studio' }, {
      Suave: { guiro: 'x.gox.gox.gox.go', kick: 'x.......x.......', conga: '..x...x...x...x.' },
      Normal: { guiro: 'X.oxX.oxX.oxX.ox', kick: 'X...o...X...o...', conga: '..x...x...x...xx', cowbell: H4 },
      Fuerte: { guiro: 'X.xxX.xxX.xxX.xx', kick: 'X...x...X...x...', snare: '..x...x...x...x.', conga: '..X...X...X..xXx', cowbell: 'X.o.X.o.X.o.X.o.', tomLow: '..............x.' } }],
    ['bolero', 'Bolero', { kit: 'soft' }, {
      Suave: { bongo: 'x.o.o.o.x.o.o.o.', shaker: 'x.o.o.o.x.o.o.o.', kick: 'o.......o.......' },
      Normal: { bongo: 'x.oox.o.x.o.x.o.', conga: '............x.x.', shaker: H8, aro: 'x.....x.....x...', kick: 'x.......x.......' } }],
    ['reggae', 'Reggae', { kit: 'studio', swing: 'swing' }, {
      Suave: { kick: '........x.......', aro: '........x.......', hatClosed: '..x...x...x...x.' },
      Normal: { kick: '........X.......', snare: '........X.......', hatClosed: 'o.x.o.x.o.x.o.xg' },
      Fuerte: { kick: FOUR, snare: '........X......x', hatClosed: 'o.xgo.xgo.xgo.x.', hatOpen: '..............x.', cowbell: '......o.......o.' } }],
    ['rnb', 'R&B', { kit: 'studio', swing: 'swing' }, {
      Suave: { kick: 'x......x..x.....', aro: R24, hatClosed: H8 },
      Normal: { kick: 'X..x...x..X....x', snare: '....X..g....X...', hatClosed: 'xgo.xgo.xgo.xgo.' },
      Fuerte: { kick: 'X..x...x..X....xX.x....X..X.....', snare: '....X..g.g..X.......X..g....X.gg', hatClosed: H16, clap: B24 } }],
    ['house', 'House', { kit: 'electronic' }, {
      Suave: { kick: 'x...x...x...x...', hatOpen: '..o...o...o...o.', shaker: H16 },
      Normal: { kick: FOUR, clap: B24, hatOpen: '..x...x...x...x.', hatClosed: H16 },
      Fuerte: { kick: FOUR, clap: '....X.......X..x', hatOpen: '..X...X...X...X.', hatClosed: H16, conga: '...x..x....x..x.', tambourine: H8 } }],
    ['techno', 'Techno', { kit: 'electronic' }, {
      Normal: { kick: FOUR, hatClosed: 'gogogogogogogogo', hatOpen: '..x...x...x...x.' },
      Fuerte: { kick: 'X...X...X...X..x', clap: B24, hatClosed: H16, hatOpen: '..X...X...X...X.', tomLow: '...x..x....x..x.' } }],
    ['dembow', 'Reguetón', { kit: 'electronic' }, {
      Suave: { kick: 'x...x...x...x...', aro: '...x..x....x..x.', shaker: H8 },
      Normal: { kick: FOUR, snare: '...X..X....X..X.', hatClosed: H8 },
      Fuerte: { kick: FOUR, snare: '...X..X....X..X.', clap: '...x..x....x..x.', hatClosed: H16, tomLow: '..............xx' } }],
    ['trap', 'Trap', { kit: 'electronic' }, {
      Suave: { kick: 'X.........x.....', snare: '........X.......', hatClosed: H8 },
      Normal: { kick: 'X.....x...X.....X..x......x.....', snare: '........X...............X.......', hatClosed: 'x.o.x.o.x.o.xooox.o.xoo.x.o.xoxo', clap: '........x...............x.......' } }],
    ['afro', 'Afrobeats', { kit: 'electronic' }, {
      Suave: { kick: 'x.....x...x.....', aro: '...x..x....x..x.', shaker: H16 },
      Normal: { kick: 'X..x..x...x..x..', aro: 'x..x..x...x..x..', shaker: H16, conga: '..x...x..x....xx', clap: '........x.......' } }],
    ['dnb', 'Drum & bass', { kit: 'electronic' }, {
      Normal: { kick: 'X.........X.....', snare: '....X..g.g..X..g', hatClosed: H8 },
      Fuerte: { kick: 'X.X.......X.....X.X....X..X.....', snare: '....X..g.g..X..g....X..g.g..X.xg', ride: H8, hatClosed: H16 } }],
  ];
  // Los estilos de la canción que no tienen uno propio usan el más parecido.
  const NEAR = { trance: 'techno', eurotrance: 'techno', electro: 'house', deephouse: 'house', dubstep: 'trap', afrobeats: 'afro', worship: 'ballad', latin: 'salsa' };
  const genreFor = (style) => { const id = NEAR[style] || style; return G.some((g) => g[0] === id) ? id : 'pop'; };
  const blank = (more) => ({ kit: 'studio', bars: 1, swing: 'recto', hits: {}, fill: 0, crash: false, ...more });

  function preset(genre, variant) {
    const g = G.find((x) => x[0] === genre), lanes = g && g[3][variant]; if (!lanes) return null;
    const size = Math.max(...Object.values(lanes).map((s) => s.length)), out = blank({ ...g[2], bars: size / 16, name: g[1] + ' · ' + variant });
    Object.entries(lanes).forEach(([id, s]) => { for (let i = 0; i < size; i++) { const v = V[s[i % s.length]]; if (v) (out.hits[id] = out.hits[id] || {})[i] = v; } });
    return out;
  }
  // Lo que llega guardado, o de otra versión, queda dentro de sus límites.
  function clean(p) {
    p = p && typeof p === 'object' ? p : {}; const bars = [1, 2, 4].includes(p.bars) ? p.bars : 1, out = blank({ bars, kit: KITS.some((k) => k[0] === p.kit) ? p.kit : 'studio', swing: ['swing', 'shuffle'].includes(p.swing) ? p.swing : 'recto', fill: [1, 2].includes(p.fill) ? p.fill : 0, crash: p.crash === true });
    if (typeof p.name === 'string') out.name = p.name.slice(0, 40);
    IDS.forEach((id) => Object.entries(p.hits && p.hits[id] || {}).forEach(([s, v]) => { s = Number(s); if (Number.isInteger(s) && s >= 0 && s < bars * 16 && Number.isFinite(v) && v > 0) (out.hits[id] = out.hits[id] || {})[s] = Math.min(1, v); }));
    return out;
  }
  const count = (p) => Object.values(p.hits).reduce((n, l) => n + Object.keys(l).length, 0);
  // Más o menos compases: al alargar, se repite lo que había; al acortar, queda el comienzo.
  function resize(p, bars) {
    const out = { ...p, bars, hits: {} }, was = p.bars * 16;
    Object.entries(p.hits).forEach(([id, l]) => { const to = {}; for (let i = 0; i < bars * 16; i++) if (l[i % was]) to[i] = l[i % was]; if (Object.keys(to).length) out.hits[id] = to; }); return out;
  }
  // Cuánto se atrasa un paso, en pasos.
  const late = (swing, s) => (swing === 'swing' ? (s % 2 ? .28 : 0) : swing === 'shuffle' ? [0, 1 / 3, 2 / 3, 1 / 3][s % 4] : 0);
  // El redoble con que se pasa a la parte que sigue: con lo que ya suena en ese ritmo.
  function fillAt(p, s) {
    const up = (from) => .5 + .45 * (s - from) / (15 - from), has = (id) => !!p.hits[id];
    if (!KIT.some((id) => id !== 'kick' && id !== 'aro' && has(id)) && PERC.some(has)) return s < 12 && p.fill === 1 ? null : [[s % 4 < 2 ? 'bongo' : 'conga', up(8)]].concat(s === 8 || s === 12 ? [['tumba', .8]] : []);
    if (p.kit === 'electronic') return p.fill === 2 && s < 12 && s % 2 ? [] : [['snare', up(8)]].concat(s % 4 === 0 ? [['kick', .85]] : []);
    if (p.fill === 1) return [[['snare', 'snare', 'tomHigh', 'tomLow'][s - 12], up(12)]].concat(s === 12 ? [['kick', .85]] : []);
    return [[['snare', 'snare', 'tomHigh', 'tomHigh', 'tomMid', 'tomMid', 'tomLow', 'tomLow'][s - 8], up(8)]].concat(s % 4 === 0 ? [['kick', .85]] : []);
  }
  // Lo que suena en un paso de una parte de `bars` compases: [{ id, vel, late }].
  function at(p, step, bars) {
    const s = step % 16, i = step % (p.bars * 16), out = [], add = (id, vel) => out.push({ id, vel, late: late(p.swing, s) });
    if (p.fill && Math.floor(step / 16) === bars - 1 && s >= (p.fill === 1 ? 12 : 8)) { const f = fillAt(p, s); if (f) { f.forEach(([id, v]) => add(id, v)); return out; } }
    IDS.forEach((id) => { const v = p.hits[id] && p.hits[id][i]; if (v) add(id, v); });
    if (p.crash && step === 0 && !out.some((h) => h.id === 'crash')) add('crash', .88);
    return out;
  }
  const expand = (p, bars) => { const out = []; for (let s = 0; s < bars * 16; s++) at(p, s, bars).forEach((h) => out.push({ id: h.id, vel: h.vel, at: s + h.late })); return out; };
  // En qué paso cae un golpe tocado a mano, contando el vaivén del ritmo.
  function nearest(p, pos) { const n = p.bars * 16; let best = 0, d = 9; for (let s = Math.floor(pos) - 1; s <= Math.floor(pos) + 2; s++) { const k = Math.abs(((s % 16) + 16) % 16 >= 0 ? s + late(p.swing, ((s % 16) + 16) % 16) - pos : 9); if (k < d) { d = k; best = s; } } return ((best % n) + n) % n; }
  // Lo hecho con la boca en Cántalo (o tocado en un teclado) entra encima de lo que ya hay. notes: [{ beat, midi, vel }].
  const NOTE = { 35: 'kick', 36: 'kick', 37: 'aro', 38: 'snare', 39: 'clap', 40: 'snare', 41: 'tomLow', 42: 'hatClosed', 43: 'tomLow', 44: 'hatClosed', 45: 'tomMid', 46: 'hatOpen', 47: 'tomMid', 48: 'tomHigh', 49: 'crash', 50: 'tomHigh', 51: 'ride', 53: 'ride', 54: 'tambourine', 55: 'crash', 56: 'cowbell', 57: 'crash', 59: 'ride', 60: 'bongo', 61: 'bongo', 62: 'conga', 63: 'conga', 64: 'tumba', 70: 'shaker', 73: 'guiro', 74: 'guiro', 75: 'claves', 82: 'shaker' };
  function pour(p, notes) {
    const q = notes.map((n) => ({ s: Math.max(0, Math.round(n.beat * 4)), id: NOTE[Math.round(n.midi)], vel: Math.max(.2, Math.min(1, n.vel == null ? .8 : n.vel)) })).filter((n) => n.id), end = Math.max(0, ...q.map((n) => n.s)) + 1, need = end <= 16 ? 1 : end <= 32 ? 2 : 4;
    const out = need > p.bars ? resize(p, need) : { ...p, hits: JSON.parse(JSON.stringify(p.hits)) }; let left = 0;
    // Una idea más corta que el ritmo se repite hasta llenarlo.
    q.forEach((n) => { if (n.s >= 64) { left++; return; } for (let k = n.s; k < out.bars * 16; k += need * 16) (out.hits[n.id] = out.hits[n.id] || {})[k] = n.vel; }); return { pattern: out, added: q.length - left, left };
  }
  const API = { PIECES, KIT, PERC, KITS, GENRES: G.map(([id, name, , v]) => ({ id, name, variants: Object.keys(v) })), NOTE, blank, preset, clean, count, resize, at, expand, nearest, pour, genreFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936Ritmos = API;
})(typeof window !== 'undefined' ? window : globalThis);
