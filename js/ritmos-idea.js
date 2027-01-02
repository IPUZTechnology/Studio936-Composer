// «Créala», «Mejórala» y pedir la batería con palabras. Sin pantalla ni sonido (pruebas/ritmos-idea.prueba.js).
// Todo sale de los ritmos de js/ritmos.js: funciona sin internet ni llave. La IA (js/tambores.js) solo entra con lo que aquí no se entiende.
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' && module.exports ? require('./ritmos.js') : root.Studio936Ritmos;
  const copy = (o) => JSON.parse(JSON.stringify(o)), dice = (seed) => { let a = (seed >>> 0) + 0x6D2B79F5; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const plain = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const put = (p, id, s, v) => { (p.hits[id] = p.hits[id] || {})[s] = Math.round(v * 100) / 100; }, has = (p, id, s) => !!(p.hits[id] && p.hits[id][s]);
  const drop = (p, id, s) => { if (!p.hits[id]) return; if (s == null) delete p.hits[id]; else { delete p.hits[id][s]; if (!Object.keys(p.hits[id]).length) delete p.hits[id]; } };
  const back = (p, s) => has(p, 'snare', s) || has(p, 'clap', s) || has(p, 'aro', s); // donde ya cae el golpe de atrás
  const fourOnFloor = (p) => [0, 4, 8, 12].every((s) => has(p, 'kick', s)), GHOSTS = ['funk', 'rnb', 'rock', 'dnb', 'blues'], OWNKICK = ['salsa', 'bolero', 'bossa', 'jazz', 'cumbia', 'bachata', 'merengue', 'chacha', 'flamenco', 'peru', 'bambuco', 'pasillo', 'pasillolento', 'vallenato', 'merenguev', 'sonv', 'tumbado']; // su bombo es del género y no se cambia

  // Cuánta fuerza pide cada parte de una canción, por su nombre. De 0 a 1.
  function energyOf(key, label) {
    const t = plain(key.replace(/__occ\d+$/, '') + ' ' + label), n = Number((/(\d+)/.exec(t) || [])[1]) || 1;
    if (/pre.?(coro|chorus|cho)/.test(t)) return .5; if (/coro|chorus|estribillo|hook|drop/.test(t)) return .85; if (/intro/.test(t)) return .2; if (/outro|final|salida/.test(t)) return .3;
    if (/puente|bridge|interlud/.test(t)) return .4; if (/solo/.test(t)) return .7; return Math.min(.6, .36 + .06 * n);
  }
  // Una batería nueva: el género pone el ritmo, la fuerza pone cuánto toca, y la suerte (seed) la hace distinta cada vez.
  // chords: pasos (0 a 31) donde cambia el acorde en los dos primeros compases; ahí el bombo acompaña.
  function create(o) {
    const g = R.GENRES.find((x) => x.id === o.genre) || R.GENRES[0], e = Math.max(0, Math.min(1, o.energy == null ? .5 : o.energy)), rnd = dice(o.seed || 1), v = g.variants[Math.min(g.variants.length - 1, Math.floor(e * g.variants.length))];
    const p = R.resize(R.preset(g.id, v), 2), four = fourOnFloor(p), own = OWNKICK.includes(g.id);
    if (o.kit) p.kit = o.kit;
    if (!own && !four) {
      // El segundo compás contesta: uno o dos golpes de bombo cambian de lugar, nunca encima del redoblante.
      const spots = [3, 6, 7, 10, 11, 14].filter((s) => !back(p, s + 16)).sort(() => rnd() - .5), want = e < .35 ? 1 : 2; let done = 0;
      for (const s of spots) { if (done >= want) break; if (has(p, 'kick', s + 16)) { if (rnd() < .5) { drop(p, 'kick', s + 16); done++; } } else if (!has(p, 'kick', s + 15) || e > .7) { put(p, 'kick', s + 16, .62 + .2 * e); done++; } }
      const one = [6, 7, 10, 11].filter((s) => !back(p, s) && !has(p, 'kick', s)); if (one.length && rnd() < .3 + .5 * e) put(p, 'kick', one[Math.floor(rnd() * one.length)], .6 + .2 * e);
    }
    if (!own) (o.chords || []).filter((s) => s < 32 && s % 2 === 0 && !back(p, s) && !has(p, 'kick', s)).slice(0, 4).forEach((s) => put(p, 'kick', s, .8));
    if (GHOSTS.includes(g.id) && p.hits.snare && e > .3) [7, 9, 15, 23, 25, 26, 31].forEach((s) => { if (rnd() < .22 + .35 * e && !has(p, 'snare', s) && !has(p, 'kick', s)) put(p, 'snare', s, .2 + .1 * rnd()); });
    if (p.hits.hatClosed && !own && e > .3) { const s = [14, 22, 30][Math.floor(rnd() * 3)]; if (!has(p, 'hatOpen', s)) { drop(p, 'hatClosed', s); put(p, 'hatOpen', s, .55 + .2 * e); } }
    // Un color de percusión, distinto cada vez.
    if (e > .4 && !own && rnd() < .55) add(p, ['shaker', 'tambourine', 'conga', 'cowbell'][Math.floor(rnd() * 4)], .8);
    if (['salsa', 'cumbia', 'bolero'].includes(g.id)) { const s = [22, 23, 27, 30, 31][Math.floor(rnd() * 5)]; if (!has(p, 'conga', s)) put(p, 'conga', s, .55 + .25 * rnd()); }
    human(p, rnd); p.fill = e < .3 ? 0 : e > .62 ? 2 : 1; p.crash = e > .6; p.name = 'Creada: ' + g.name; return o.pasos ? R.medida(p, o.pasos) : p; // pasos: el compás de la canción
  }
  // Que respire: el tiempo fuerte pesa un poco más y ningún golpe suena idéntico al anterior.
  function human(p, rnd) { Object.entries(p.hits).forEach(([id, l]) => Object.keys(l).forEach((s) => { const k = id === 'kick' || id === 'snare' ? .04 : .1; l[s] = Math.round(Math.max(.15, Math.min(1, l[s] + (s % 8 === 0 ? .03 : 0) + (rnd() - .5) * k)) * 100) / 100; })); return p; }

  // Con qué entra cada pieza cuando se pide por su nombre.
  const PART = { crash: 'X...............', ride: 'x.o.x.o.x.o.x.o.', hatOpen: '..x...x...x...x.', hatClosed: 'x.o.x.o.x.o.x.o.', tomHigh: '..........x.....', tomMid: '............x...', tomLow: '..............xx', snare: '....X.......X...', aro: '....x.......x...', kick: 'X.......X.......',
    conga: '....x.......x.xx', tumba: '..............x.', bongo: 'x.oox.o.x.oox.o.', cowbell: 'x...x...x...x...', claves: 'x..x..x...x.x...', shaker: 'xgogxgogxgogxgog', guiro: 'x...x.x.x...x.x.', tambourine: '....x..o....x..o', clap: '....x.......x...', timbal: '..........x.xxxx', cascara: 'x.ox.o.xx.o.xo.x', campana: 'x...x...x...x...', llamador: '..x...x...x...x.', alegre: 'x.xxx.xxx.xxx.x.', tambora: '............x.x.', guacharaca: 'x.xox.xox.xox.xo', maracon: '..x...x...x...x.', cajonGrave: 'X.......x.....x.', cajonAgudo: '....X..x....X...', cajonSuave: '..go.o..go.o..go', yembeBajo: 'X...x...X...x...', yembe: '..xo......xo....', yembePalmada: '......xo......xo', dundun: '........x.x.....', sangban: '....x.......x...', kenkeni: '..ox..ox..ox..ox', hierro: 'x..x..xo..x.x..x', shekere: 'o.x.o.X.o.x.o.X.', agogo: 'x.....x.....x...', agogoBajo: '...x.....x......', hablador: '........X...x...', cajaAbierto: '......x...x.X...', cajaQuemado: 'X...x...X.......', cajaFondo: '....x.......x...', cajaCanto: '..o...o...o...o.' }, F = { g: .24, o: .42, x: .66, X: .92 };
  function add(p, id, k) { const s16 = PART[id]; let n = 0; const N = R.pasos(p); for (let s = 0; s < p.bars * N; s++) { const v = F[s16[s % N]]; if (v && !has(p, id, s) && !(id === 'hatOpen' && has(p, 'kick', s))) { if (id === 'hatOpen') drop(p, 'hatClosed', s); put(p, id, s, v * (k || 1)); n++; } } return n; }

  // «Mejórala»: no quita ni mueve nada de lo tuyo. Suma acentos, golpes suaves, una respuesta en el último compás y el final.
  function improve(was, seed) {
    const p = R.resize(copy(was), Math.max(2, was.bars)), rnd = dice(seed || 1), N = R.pasos(p), end = p.bars * N, last = end - N, did = []; delete p.name; if (!R.count(p)) return { pattern: p, did };
    if (!p.hits.hatClosed && !p.hits.ride && !p.hits.shaker && !p.hits.hatOpen && !p.hits.guiro) { add(p, 'hatClosed'); did.push('un hi-hat que lleva el pulso'); }
    if (!p.hits.kick && !R.PERC.some((id) => p.hits[id])) { add(p, 'kick'); did.push('bombo'); }
    if (!['snare', 'aro', 'clap', ...R.PERC].some((id) => p.hits[id])) { add(p, 'snare'); did.push('redoblante en 2 y 4'); }
    if (p.hits.snare) { let n = 0; for (let s = 0; s < end; s++) if ([7, 9, 15].includes(s % N) && !has(p, 'snare', s) && !has(p, 'kick', s) && rnd() < .5) { put(p, 'snare', s, .22); n++; } if (n) did.push('golpes suaves de redoblante'); }
    if (p.hits.kick && !fourOnFloor(p)) { const s = [last + 10, last + 7, last + 14, last + 11].find((k) => k < end && !has(p, 'kick', k) && !back(p, k)); if (s != null) { put(p, 'kick', s, .72); did.push('una respuesta del bombo al final'); } }
    if (p.hits.hatClosed && !has(p, 'hatOpen', end - 2)) { drop(p, 'hatClosed', end - 2); put(p, 'hatOpen', end - 2, .6); did.push('el hi-hat que se abre al dar la vuelta'); }
    human(p, rnd); if (!p.fill) { p.fill = 1; did.push('un redoble corto'); } if (!p.crash) { p.crash = true; did.push('platillo al empezar'); } return { pattern: p, did };
  }

  // ── Con palabras ──
  const SAY = { crash: 'crash platillo platillos', ride: 'ride', hatOpen: 'abierto', hatClosed: 'hihat hi-hat hat hats charles', tomLow: 'tom toms', timbal: 'timbal timbales', cascara: 'cascara', campana: 'cencerro', llamador: 'llamador', alegre: 'alegre', tambora: 'tambora', guacharaca: 'guacharaca carrasca charrasca', maracon: 'maracon gaitero', snare: 'redoblante caja tarola snare', aro: 'aro rimshot', kick: 'bombo kick', conga: 'conga congas', tumba: 'tumba tumbadora', bongo: 'bongo bongos bongoes', cowbell: 'campana', claves: 'clave claves', shaker: 'maraca maracas shaker', guiro: 'guiro guira', tambourine: 'pandereta pandero', clap: 'palmas palma aplausos', cajonGrave: 'cajon', dundun: 'dundun dundunes dunun', sangban: 'sangban', kenkeni: 'kenkeni', hierro: 'hierro', shekere: 'shekere chekere', agogo: 'agogo', cajaAbierto: 'cajero', hablador: 'hablador' };
  const GEN = { rock: 'rock rockera', funk: 'funk funky func', pop: 'pop', ballad: 'balada romantica', blues: 'blues', jazz: 'jazz jazzera', bossa: 'bossa bossanova samba', salsa: 'salsa salsera son', cumbia: 'cumbia', bolero: 'bolero', reggae: 'reggae', rnb: 'rnb r&b soul', house: 'house', disco: 'disco setentera setentero', soul70: 'setentas motown', boogie: 'boogie', synthpop: 'synthpop', italo: 'italo', rap80: 'breakdance', freestyle: 'freestyle', newjack: 'newjack', afrobeat70: 'afrobeat70', highlife: 'highlife', soukous: 'soukous', djembe: 'djembe yembe', afrohouse: 'afrohouse africano africana africanos', techno: 'techno tecno', dembow: 'reggaeton regueton dembow perreo', nortena: 'nortena norteno corrido corridos polca ranchera', despecho: 'despecho popular carrilera guasca', bambuco: 'bambuco guabina', pasillo: 'pasillo fiestero', pasillolento: 'vals', vallenato: 'vallenato paseo', merenguev: 'merenguev', sonv: 'sonv', tumbado: 'tumbado tumbados belico', trap: 'trap', afro: 'afro afrobeat afrobeats', dnb: 'dnb' , bachata: 'bachata', merengue: 'merengue', chacha: 'chacha chachacha', flamenco: 'flamenco flamenca rumba tangos buleria bulerias', peru: 'festejo peruano peruana lando afroperuano', drill: 'drill', amapiano: 'amapiano', ukgarage: 'garage ukgarage', synthwave: 'synthwave ochentera ochentero', hardstyle: 'hardstyle', hiphop: 'hiphop boombap rap'};
  const DO = { soft: 'suave suaves suavecita suavecito tranquila tranquilo calmada delicada bajita', loud: 'fuerte fuertes dura duro potente energia pesada poderosa', less: 'sencilla sencillo simple facil limpia vacia minimalista', more: 'movida movido llena completa rica complicada sabor sabrosa', half: 'mitad', swing: 'swing', shuffle: 'shuffle tresillo atresillado', straight: 'recta recto', fill: 'redoble redobles relleno rellenos fill', electronic: 'electronica electronico', studio: 'acustica acustico', urban: 'urbana urbano 808', club: 'club discoteca 909', perc: 'percusion percusiones latina latino tambores' };
  const SKIP = new Set('que la lo las los el un una unos unas de del y e o a al en me mi se le les pon ponle ponme agrega agregale anade sume suma sumale mete metele dale haz hazla hazlo hacer quiero quisiera bateria batería ritmo ritmos sea suene suena mas muy mucho mucha poco poquito algo menos con sin quita quitale sacale saca solo pero tambien como para por favor tiempo compas compases estilo tipo toque golpes bien este esta esto ni otro otra cerrado final largo larga corto corta tan musica cancion hi'.split(' '));
  const index = (o) => Object.fromEntries(Object.entries(o).flatMap(([id, w]) => w.split(' ').map((x) => [x, id]))), PIECE = index(SAY), STYLE = index(GEN), VERB = index(DO);
  // Devuelve { pattern, did: [...], unknown: [palabras que no se entendieron] }.
  function ask(was, text, o) {
    o = o || {}; const words = plain(text).replace(/hi hat/g, 'hihat').replace(/corridos? tumbados?/g, 'tumbado').replace(/merengue vallenato/g, 'merenguev').replace(/son vallenato/g, 'sonv').replace(/caja vallenata/g, 'cajero').replace(/hip hop/g, 'hiphop').replace(/boom bap/g, 'boombap').replace(/cha cha cha/g, 'chachacha').replace(/drum (and|&|n) bass/g, 'dnb').replace(/bossa nova/g, 'bossa').split(/[^a-z0-9&-]+/).filter(Boolean), did = [], unknown = [], genre = words.map((w) => STYLE[w]).find(Boolean), verbs = words.map((w) => VERB[w]);
    let p = copy(was), minus = false, less = false; const soft = verbs.includes('soft'), loud = verbs.includes('loud');
    const flip = /\bmenos (fuerte|dura|pesada)/.test(plain(text)) ? 'soft' : /\bmenos suave/.test(plain(text)) ? 'loud' : '';
    if (genre || !R.count(p)) { const id = genre || o.genre || 'pop'; p = create({ genre: id, energy: soft || flip === 'soft' ? .15 : loud ? .9 : o.energy == null ? .5 : o.energy, seed: o.seed, chords: o.chords, pasos: o.pasos || p.pasos }); did.push('un ritmo de ' + R.GENRES.find((g) => g.id === id).name.toLowerCase()); }
    words.forEach((w, i) => {
      if (/^(sin|quita|quitale|sacale|saca|ni|menos)$/.test(w)) { minus = true; less = w === 'menos'; return; } if (/^(con|pon|ponle|ponme|agrega|agregale|anade|suma|sumale|mete|metele|pero|mas)$/.test(w)) { minus = false; less = false; return; }
      let id = PIECE[w]; const verb = VERB[w]; if (id === 'hatClosed' && words[i + 1] === 'abierto') return;
      if (id) {
        const name = (R.PIECES.find((x) => x[0] === id) || [])[1].toLowerCase(), all = id === 'crash' && w !== 'crash' ? ['crash', 'ride'] : id === 'tomLow' ? ['tomHigh', 'tomMid', 'tomLow'] : id === 'hatClosed' ? ['hatClosed', 'hatOpen'] : id === 'cajonGrave' ? ['cajonGrave', 'cajonAgudo', 'cajonSuave'] : [id];
        if (minus && less) { all.forEach((k) => Object.keys(p.hits[k] || {}).forEach((s) => put(p, k, s, Math.max(.15, p.hits[k][s] * .65)))); did.push('menos ' + w); }
        else if (minus) { all.forEach((k) => drop(p, k)); if (id === 'crash') p.crash = false; did.push('sin ' + w); }
        else if (id === 'crash') { p.crash = true; did.push('platillo al empezar'); } else { let n = 0; (id === 'tomLow' || id === 'cajonGrave' ? all : [id]).forEach((k) => { n += add(p, k); }); if (!n) Object.keys(p.hits[id] || {}).forEach((s) => put(p, id, s, Math.min(1, p.hits[id][s] * 1.25))); did.push((n ? '' : 'más ') + (id === 'tomLow' ? 'toms' : id === 'cajonGrave' ? 'cajón' : name)); }
      } else if (verb === 'fill') { p.fill = minus ? 0 : /larg/.test(words[i + 1] || '') ? 2 : /cort/.test(words[i + 1] || '') ? 1 : 2; did.push(minus ? 'sin redoble' : 'redoble al final'); }
      else if (verb === 'perc') { if (minus) R.PERC.forEach((k) => drop(p, k)); else ['conga', 'shaker', 'cowbell'].forEach((k) => add(p, k)); did.push(minus ? 'sin percusión' : 'conga, maraca y campana'); }
      else if (verb === 'electronic' || verb === 'studio' || verb === 'urban' || verb === 'club') { p.kit = verb; did.push('batería ' + w); } else if (verb === 'swing' || verb === 'shuffle' || verb === 'straight') { p.swing = verb === 'straight' ? 'recto' : verb; did.push(verb === 'straight' ? 'pareja' : 'con ' + w); }
      else if (verb === 'half') { ['snare', 'clap', 'aro'].forEach((k) => { if (!p.hits[k]) return; drop(p, k); for (let b = 0; b < p.bars; b++) put(p, k, b * R.pasos(p) + 8, .92); }); did.push('a mitad de tiempo'); }
      else if (verb === 'less' || verb === 'more' && minus) { Object.entries(copy(p.hits)).forEach(([k, l]) => Object.keys(l).forEach((s) => { if (l[s] < .36 || s % 2 && k !== 'kick' && k !== 'claves') drop(p, k, s); })); did.push('más sencilla'); } else if (verb === 'more') { const m = improve(p, o.seed); p = m.pattern; did.push('más movida'); }
      else if ((verb === 'soft' || verb === 'loud')) { if (!genre) { const down = (flip || verb) === 'soft'; Object.entries(p.hits).forEach(([k, l]) => Object.keys(l).forEach((s) => put(p, k, s, Math.max(.15, Math.min(1, down ? l[s] * .7 : l[s] * 1.25 + .03))))); if (down) p.crash = false; did.push(down ? 'más suave' : 'más fuerte'); } }
      else if (!STYLE[w] && !SKIP.has(w) && !/^\d+$/.test(w)) unknown.push(w);
    });
    if (did.length) p.name = undefined; delete p.name; return { pattern: R.clean(p), did, unknown };
  }

  // ── Para la IA ── El ritmo viaja escrito como cuadrícula; lo que vuelve se limpia antes de usarlo.
  const LV = [['g', .3], ['o', .54], ['x', .8], ['X', 2]];
  function toText(p) { return Object.fromEntries(Object.entries(p.hits).map(([id, l]) => [id, Array.from({ length: p.bars * R.pasos(p) }, (_, s) => (l[s] ? LV.find((k) => l[s] < k[1])[0] : '.')).join('')])); }
  function prompt(p, text, o) {
    return 'Eres baterista de sesión. Escribe un ritmo de batería para una canción.\nPedido: "' + String(text).slice(0, 300) + '"\nEstilo: ' + o.style + '. Tempo: ' + o.bpm + '. Parte: ' + o.part + '.\n' +
      'Ritmo de ahora (' + R.pasos(p) + ' pasos por compás' + (R.pasos(p) === 12 ? ', de a tres negras' : '') + '; . nada, g fantasma, o suave, x normal, X fuerte): ' + JSON.stringify({ kit: p.kit, bars: p.bars, swing: p.swing, fill: p.fill, crash: p.crash, hits: toText(p) }) + '\n' +
      'Si el pedido es un cambio, conserva lo demás. Piezas permitidas: ' + R.PIECES.map((x) => x[0]).join(', ') + '. kit: studio, rock, soft, electronic, urban (bombo largo) o club (bombo con pegada). bars: 1, 2 o 4. swing: recto, swing o shuffle. fill: 0, 1 o 2. crash: true o false.\n' +
      'Responde solo JSON con la misma forma y un campo "dice" de máximo 12 palabras en español que cuente qué hiciste. Cada texto de hits mide exactamente bars*' + R.pasos(p) + '.';
  }
  function fromAI(d, pasos) {
    if (Array.isArray(d)) d = d[0]; if (!d || typeof d !== 'object' || !d.hits || typeof d.hits !== 'object') return null; const bars = [1, 2, 4].includes(d.bars) ? d.bars : 1, p = { ...d, name: undefined, bars, hits: {}, pasos }, N = R.pasos(p);
    Object.entries(d.hits).forEach(([id, s]) => { if (typeof s !== 'string' || !s) return; s = s.replace(/[\s|]/g, ''); for (let i = 0; i < bars * N; i++) { const v = F[s[i % s.length]]; if (v) (p.hits[id] = p.hits[id] || {})[i] = v; } });
    const out = R.clean(p); return R.count(out) >= 2 ? { pattern: out, says: typeof d.dice === 'string' ? d.dice.slice(0, 120) : '' } : null;
  }
  const API = { create, improve, ask, energyOf, prompt, fromAI, toText };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936RitmosIdea = API;
})(typeof window !== 'undefined' ? window : globalThis);
