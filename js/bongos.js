// El bongó como instrumento: se agrega en su canal («Agregar instrumento»), toca el golpe del estilo o los golpes que la persona escriba, y suena con las grabaciones de js/baterias/bongos.mp3.
// Cada golpe es una nota: las cinco teclas blancas desde el Do. Primero las cuentas, que se prueban en pruebas/bongos.prueba.js.
(function (root) {
  'use strict';
  const GOLPES = [[60, 'bongo', 'Macho'], [62, 'bongoQuemado', 'Macho quemado'], [64, 'bongoTapado', 'Macho tapado'], [65, 'bongoBajo', 'Hembra'], [67, 'bongoBajoTapado', 'Hembra tapada']];
  // Cualquier octava sirve. El Do♯ es la hembra, como en los teclados con batería.
  const DE = [0, 3, 1, 1, 2, 3, 3, 4, 4, 0, 2, 2], golpe = (midi) => GOLPES[DE[((Math.round(midi) % 12) + 12) % 12]], pieza = (midi) => golpe(midi)[1], nombre = (midi) => golpe(midi)[2];
  const ES = (inst) => inst === 'bongos', V = { g: .26, o: .44, x: .68, X: .94 }, NOTA = Object.fromEntries(GOLPES.map(([m, p]) => [p, m]));
  const b = (bongo, bongoTapado, bongoBajo, bongoQuemado, bongoBajoTapado) => ({ bongo, bongoTapado, bongoBajo, bongoQuemado, bongoBajoTapado });
  // Dos compases por renglón; el remate va en el último de la parte. suave: las estrofas; fuerte: los coros.
  const MARTILLO = {
    suave: b('X...o...X.......X...o...X.......', '..o...o...o...o...o...o...o...o.', '............x...............x.x.'),
    fuerte: b('X..oo...X..o....X..oo...X.......', '..o...o...o...o...o...o.......o.', '............X...............X.X.', '........................X.xx....'),
    remate: b('X...o...x.x.x...', '..o...o.........', '..............X.', '............X.x.') };
  const DERECHO = { suave: b('X...x...X.......X...x...X.......', '..o...o...o...o...o...o...o...o.', '............X...............X...'), fuerte: b('X.o.x.o.X.o.....X.o.x.o.X.......', '', '............X.x.............X.X.', '..........................xx....'), remate: b('X...x...........', '..o...o.........', '............X.X.', '........X.xxx...') };
  const PISTA = { suave: b('..x..x....x..x....x..x....x..x..', '....o...o...o...o...o...o...o...', '......x...............x.......x.'), fuerte: b('x.xo.x..x.xo.x..x.xo.x..x.xo.xx.', '....o...o...o.......o...o.......', '......X.......X.......X.......X.', '............x...............X...'), remate: b('x.xo.x..x.x.....', '....o...........', '......X.......X.', '............XxX.') };
  const TRESILLO = { suave: b('X.....x.........X.....x.........', '..o.o...o.o...o...o.o...o.o...o.', '............x...............x...'), fuerte: b('X..x..x.X..x....X..x..x.X..x....', '..o.o.....o...o...o.o.....o...o.', '............X...............X.X.', '............................X...'), remate: b('X..x..x.........', '....o...........', '..............X.', '........X.xxX...') };
  const SEIS = { suave: b('X.......o...X.......o...', '..o.o.....o...o.o.....o.', '......x...........x.....'), fuerte: b('X...o...x...X...o.......', '..o.......o...o.......o.', '......X...........X...X.', '....................x...'), remate: b('X...o...x...', '..o.........', '......X...X.', '........X.x.') };
  const TRES = { suave: b('X...........X...........', '..o...o...o...o...o...o.', '....x...o.......x...o...'), fuerte: b('X.....x.....X.....x.....', '..o.......o...o.......o.', '....X...X.......X...X...'), remate: b('X...........', '..o.........', '....X.....X.', '......X.x...') };
  const DEL = { nortena: TRESILLO, dembow: TRESILLO, reggae: TRESILLO, bambuco: SEIS, pasillo: TRES, pasillolento: TRES, bachata: DERECHO }, libro = (style, doce) => DEL[style] || (doce ? TRES : /house|techno|trance|electro|afrobeats|dnb|dubstep|funk/.test(style) ? PISTA : MARTILLO);
  const esCoro = (key) => /^(chorus|coro|final|finalchorus|montuno|hook)/i.test(String(key || ''));
  // El golpe de un compás: [{ beat, midi, v }]. o: { style, bar, bars, key, pasos }.
  function compas(o) {
    const P = o.pasos || 16, L = libro(o.style, P === 12), last = o.bars >= 4 && o.bar === o.bars - 1, book = last ? L.remate : esCoro(o.key) ? L.fuerte : L.suave, out = [];
    Object.entries(book).forEach(([lane, line]) => { if (!line) return; const from = last ? 0 : (o.bar % 2) * P; for (let s = 0; s < P; s++) { const v = V[line[from + s]]; if (v) out.push({ beat: s / 4, midi: NOTA[lane], v: v * (s % 8 === 0 ? 1 : .96) }); } });
    return out.sort((a, c) => a.beat - c.beat);
  }
  // steps: los tiempos de la canción (js/papeles.js). { parte: [{ bar, beat, duration, midi, v, off }] }. Donde la banda calla, calla.
  function ritmo(steps, style, pasos) {
    const out = {}, bars = {}, done = new Set(); steps.forEach((s) => { bars[s.instance] = Math.max(bars[s.instance] || 0, s.bar + 1); });
    const suena = new Set(steps.filter((s) => s.chord && s.rhythm !== 'rest').map((s) => s.instance + '/' + s.bar + '/' + s.beat));
    steps.forEach((s) => { const id = s.instance + '/' + s.bar; if (done.has(id)) return; done.add(id); const list = out[s.instance] = out[s.instance] || []; compas({ style, bar: s.bar, bars: bars[s.instance], key: s.section || s.instance, pasos }).forEach((g) => { if (suena.has(id + '/' + Math.floor(g.beat))) list.push({ bar: s.bar, beat: g.beat, duration: .22, midi: g.midi, v: g.v, off: 0 }); }); });
    return out;
  }
  const B = () => root.Studio936Bateria, API = { GOLPES, NOMBRE: 'Bongós', es: ES, pieza, nombre, compas, ritmo, libro,
    lista: () => !!B()?.ready('bongos'), carga: (c) => (B() ? B().load(c, 'bongos').then(() => true) : Promise.resolve(false)),
    // Una nota del canal. v: 0 a 1.
    toca: (c, dest, midi, v, when, room) => !!B()?.hit(c, dest, pieza(midi), { vel: v, volume: 1.75, when, roomOut: room }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936Bongos = API;
})(typeof window !== 'undefined' ? window : globalThis);
