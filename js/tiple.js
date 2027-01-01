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
  function tune(id) { if (!TUNINGS[id]) return; own = id; try { store()?.setItem(KEY, id); } catch (_) {} try { root.dispatchEvent?.(new Event('s936-tiple')); } catch (_) {} }

  // El acorde en el mástil: un traste por orden, del cuarto al primero. Que estén todas las notas, que la mano alcance y lo más cerca de la cejuela.
  const cache = new Map();
  function shape(notes) {
    const pcs = [...new Set(notes.map(mod))], low = mod(Math.min(...notes)), key = tuning() + low + ':' + pcs.slice().sort((a, b) => a - b).join(); if (cache.has(key)) return cache.get(key);
    const O = open(), ways = O.map((m) => Array.from({ length: 10 }, (_, f) => f).filter((f) => pcs.includes(mod(m + f)))); let best = null;
    for (const a of ways[0]) for (const b of ways[1]) for (const c of ways[2]) for (const d of ways[3]) {
      const fr = [a, b, c, d], on = fr.filter(Boolean), span = on.length ? Math.max(...on) - Math.min(...on) : 0; if (span > 4) continue;
      const got = new Set(fr.map((f, i) => mod(O[i] + f))), cost = (Math.min(4, pcs.length) - got.size) * 40 + (got.has(low) ? 0 : 15) + Math.max(0, span - 2) * 4 + Math.max(0, ...on) * 1.6 + on.length * .4;
      if (!best || cost < best.cost) best = { cost, frets: fr };
    }
    const r = best && best.frets; cache.set(key, r); return r;
  }
  // Las notas de un acorde como las toca el tiple, de grave a aguda. El solista no rasguea: pica las tres de arriba. Con una o dos notas, suenan tal cual.
  function chord(inst, notes) {
    if (!IDS[inst] || !notes || notes.length < 3) return notes; const fr = shape(notes); if (!fr) return notes; const v = fr.map((f, i) => open()[i] + f); return inst === 'tipleSolo' ? v.slice(1) : v;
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
  const api = { is: (id) => !!IDS[id], TUNINGS, tuning, tune, shape, chord, place, pluck };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Studio936Tiple = api;
})(typeof window !== 'undefined' ? window : globalThis);
