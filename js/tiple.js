// El tiple colombiano: cuatro órdenes de tres cuerdas, como las cuatro primeras de la guitarra. Aquí están su afinación, cómo arma un acorde y qué orden toca cada nota.
// El sonido lo ponen js/guitarras/tiple-* (golpe) y tipleSolo-* (solista), que toca js/guitarras-reales.js. Se prueba en pruebas/tiple.prueba.js.
(function (root) {
  'use strict';
  const KEY = 's936_tiple_afinacion', IDS = { tiple: 1, tipleSolo: 1 }, mod = (n) => ((n % 12) + 12) % 12;
  // Del cuarto orden al primero, al aire. La nota es la de la cuerda gruesa (el bordón); las dos delgadas van una octava arriba. El primero no lleva bordón.
  const TUNINGS = { re: { name: 'Re La Fa Do', open: [48, 53, 57, 62] }, normal: { name: 'Mi Si Sol Re', open: [50, 55, 59, 64] } };
  let own = null; const store = () => { try { return root.localStorage || null; } catch (_) { return null; } };
  const tuning = () => { if (own) return own; let v; try { v = store()?.getItem(KEY); } catch (_) {} return TUNINGS[v] ? v : 're'; };
  const open = () => TUNINGS[tuning()].open;
  function tune(id) { if (!TUNINGS[id]) return; own = id; mine.clear(); try { store()?.setItem(KEY, id); } catch (_) {} try { root.dispatchEvent?.(new Event('s936-tiple')); } catch (_) {} }

  // Las figuras de la guitarra en sus cuatro primeras cuerdas (Re Sol Si Mi), de Do a Si: las que un guitarrista ya sabe. Por re es la misma figura y suena un tono abajo, así que para oír Do se pisa la de Re.
  // Donde la guitarra deja la raíz en la quinta o la sexta cuerda, que el tiple no tiene (Do con séptima mayor, La con séptima), va la figura móvil que sí la trae.
  const FIGURAS = {
    '0,4,7': '2010 3121 0232 1343 2100 3211 4322 0003 1114 2220 3331 4442', '0,3,7': '5543 2120 0231 1342 2000 3111 4222 5333 6444 2210 3321 4432', '0,4,7,10': '2313 3424 0212 1323 0100 1211 2322 0001 1112 2223 3334 1202',
    '0,3,7,10': '1313 2424 0211 1322 0000 1111 2222 3333 4444 2213 3324 0202', '0,4,7,11': '5557 6668 0222 1333 1100 3210 4321 0002 1113 2224 3335 4446'
  };
  const figura = (pcs, r) => { const l = FIGURAS[pcs.map((p) => mod(p - r)).sort((a, b) => a - b).join()]; return l ? [...l.split(' ')[mod(r + 64 - open()[3])]].map(Number) : null; };

  // El acorde en el mástil: un traste por orden, del cuarto al primero. Lo que no es figura de guitarra se calcula. Que estén todas las notas, que la mano alcance y lo más cerca de la cejuela.
  const cache = new Map();
  function shape(notes) {
    const pcs = [...new Set(notes.map(mod))], low = mod(Math.min(...notes)), key = tuning() + low + ':' + pcs.slice().sort((a, b) => a - b).join(); if (cache.has(key)) return cache.get(key);
    for (const r of [low, ...pcs]) { const f = figura(pcs, r); if (f) { cache.set(key, f); return f; } }
    const O = open(), ways = O.map((m) => Array.from({ length: 10 }, (_, f) => f).filter((f) => pcs.includes(mod(m + f)))); let best = null;
    for (const a of ways[0]) for (const b of ways[1]) for (const c of ways[2]) for (const d of ways[3]) {
      const fr = [a, b, c, d], on = fr.filter(Boolean), span = on.length ? Math.max(...on) - Math.min(...on) : 0; if (span > 4) continue;
      const got = new Set(fr.map((f, i) => mod(O[i] + f))), cost = (Math.min(4, pcs.length) - got.size) * 40 + (got.has(low) ? 0 : 15) + Math.max(0, span - 2) * 4 + Math.max(0, ...on) * 1.6 + on.length * .4;
      if (!best || cost < best.cost) best = { cost, frets: fr };
    }
    const r = best && best.frets; cache.set(key, r); return r;
  }
  // Una forma que ya está dibujada en el mástil (la del Chart o una hecha a mano) suena tal cual se ve.
  const mine = new Set(), sorted = (v) => [...v].sort((a, b) => a - b); function keep(midis) { if (midis.length > 2) mine.add(sorted(midis).join()); return midis; }
  // El acorde completo, un orden cada nota: la forma dibujada o la más cómoda.
  function form(notes) { const s = sorted(notes); if (s.length < 3 || mine.has(s.join())) return s; const fr = shape(notes); return fr ? fr.map((f, i) => open()[i] + f) : s; }
  // Las notas de un acorde como las toca el tiple, de grave a aguda. El solista no rasguea: pica las tres de arriba. Con una o dos notas, suenan tal cual.
  function chord(inst, notes) {
    if (!IDS[inst] || !notes || notes.length < 3) return notes; const s = sorted(notes); if (mine.has(s.join())) return inst === 'tipleSolo' ? s.slice(-3) : s; const fr = shape(notes); if (!fr) return notes; const v = fr.map((f, i) => open()[i] + f); return inst === 'tipleSolo' ? v.slice(1) : v;
  }
  // Una nota suelta: en qué altura del tiple cae, qué orden la toca (4 es el más grueso) y si son tres delgadas iguales (thin).
  // En el golpe, el primer orden va con lo agudo del acorde. El solista prefiere los de abajo, porque llevan la octava que le da brillo.
  function place(inst, midi) {
    const O = open(); let m = midi; while (m < O[0]) m += 12; while (m > 86) m -= 12; const thin = m >= (inst === 'tiple' ? O[3] : 75);
    return { midi: m, thin, course: thin ? 1 : m >= O[2] ? 2 : m >= O[1] ? 3 : 4 };
  }
  // Una cuerda no puede sonar dos veces: lo nuevo apaga lo que traía ese orden, y un acorde los apaga todos. Así un acorde no queda encima del otro.
  // ring: lo que está sonando, [{ at, course, cut(t) }]. Recibe la nota nueva; las del mismo golpe no se apagan entre ellas.
  const SAME = .07;
  function pluck(ring, n) {
    const mates = ring.filter((x) => Math.abs(x.at - n.at) <= SAME), first = Math.min(n.at, ...mates.map((x) => x.at)), all = mates.length >= 2;
    ring.forEach((x) => { if (mates.includes(x)) return; if (x.at < first) { if (all || x.course === n.course) x.cut(x.course === n.course ? n.at : first); } else if (x.strum || x.course === n.course) n.cut(x.at); });
    if (all) { n.strum = true; mates.forEach((x) => { x.strum = true; }); } ring.push(n);
    if (ring.length > 48) ring.splice(0, ring.length - 48);
  }
  // Cuánto suena un rasgueo, en segundos. Un tiple no corta el acorde: lo deja sonar hasta el golpe siguiente, que lo apaga (pluck). Cortado en seco solo queda la uña de doce cuerdas, y suena a platos.
  // Los golpes fantasma de la guitarra (dos notas cortadas) no se tocan: 0.
  const ring = (inst, count, dur) => (!IDS[inst] ? dur : count > 2 ? Math.max(dur, 1.9) : dur < .1 ? 0 : dur);
  // La mano del tiple cuando acompaña, por familia de estilos: pocos golpes y desiguales. Los patrones de la guitarra y del piano, con doce cuerdas, no dejan respirar.
  // golpe: [semicorchea, fuerza, 1 si la mano sube]. solo: [semicorchea, órdenes que pica (0 es el bordón), fuerza].
  const MANO = {
    // Abajo, abajo arriba, arriba, abajo arriba: el rasgueo del rock. El segundo compás aprieta un poco más.
    rock: { golpe: [[0, .95], [4, .85], [6, .5, 1], [10, .6, 1], [12, .9], [14, .5, 1]], otro: [[0, .95], [4, .85], [6, .5, 1], [8, .7], [10, .5, 1], [12, .95], [14, .6, 1]], solo: [[0, [0], .95], [2, [2, 3], .6], [4, [1], .8], [6, [2, 3], .6], [8, [0], .85], [10, [2, 3], .6], [12, [1], .8], [14, [2, 3], .6]] },
    recto: { golpe: [[0, .95], [4, .7], [6, .45, 1], [8, .85], [12, .7], [14, .45, 1]], solo: [[0, [0], .95], [2, [2], .6], [4, [3], .75], [6, [2], .6], [8, [1], .85], [10, [2], .6], [12, [3], .75], [14, [2], .6]] },
    lento: { golpe: [[0, .8], [8, .65], [12, .45], [14, .35, 1]], solo: [[0, [0], .85], [4, [2], .6], [6, [3], .65], [8, [1], .75], [12, [3], .65], [14, [2], .55]] },
    contratiempo: { golpe: [[0, .5], [2, .85], [6, .7], [10, .85], [14, .7]], solo: [[0, [0], .95], [2, [2, 3], .7], [6, [2, 3], .6], [8, [1], .85], [10, [2, 3], .7], [14, [2, 3], .6]] },
    sincopa: { golpe: [[0, .9], [3, .45, 1], [6, .7], [10, .65], [14, .45, 1]], solo: [[0, [0], .95], [3, [2], .65], [6, [3], .75], [8, [1], .8], [11, [2], .65], [14, [3], .7]] },
    swing: { golpe: [[0, .65], [4, .85], [8, .65], [12, .85], [14, .4, 1]], solo: [[0, [0], .85], [4, [2, 3], .65], [8, [1], .8], [12, [2, 3], .65], [14, [2], .5]] },
    reggae: { golpe: [[4, .85], [12, .85]], solo: [[0, [0], .8], [4, [2, 3], .7], [8, [1], .7], [12, [2, 3], .7]] }
  };
  const FAMILIA = { rock: 'rock', metal: 'rock', ballad: 'lento', bolero: 'lento', despecho: 'lento', dubstep: 'lento', techno: 'lento', cumbia: 'contratiempo', nortena: 'contratiempo', vallenato: 'contratiempo', bachata: 'contratiempo', sonv: 'lento', salsa: 'sincopa', bossa: 'sincopa', dembow: 'sincopa', afrobeats: 'sincopa', afrohouse: 'sincopa', funk: 'sincopa', jazz: 'swing', blues: 'swing', reggae: 'reggae' };
  // Qué toca en esta semicorchea: [{ midi, off, dur (en semicorcheas), vel }]. fresh: el acorde acaba de cambiar y tiene que oírse.
  function hand(inst, style, step, notes, fresh, bar) {
    const M = MANO[FAMILIA[style] || 'recto'], v = form(notes), solo = inst === 'tipleSolo', list = solo ? M.solo : bar % 2 && M.otro || M.golpe; let h = list.find((x) => x[0] === step);
    if (!h && fresh && !list.some((x) => x[0] > step && x[0] <= step + 2)) h = solo ? [step, [0], .8] : [step, .7]; if (!h) return [];
    // El solista pica: el bordón queda debajo y lo demás es corto, para que no suene a arpa.
    if (solo) return [...new Set(h[1].map((i) => v[Math.min(i, v.length - 1)]))].map((midi, i) => ({ midi, off: i * .012, dur: h[1][0] < 2 ? 7 : 3, vel: h[2] * .66 }));
    const up = h[2]; return (up ? v.slice().reverse() : v).map((midi, i) => ({ midi, off: i * .01, dur: 8, vel: h[1] * .5 }));
  }
  const api = { is: (id) => !!IDS[id], TUNINGS, tuning, tune, open, shape, form, keep, hand, chord, ring, place, pluck };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Studio936Tiple = api;
})(typeof window !== 'undefined' ? window : globalThis);
