// Los loops: pedazos que se repiten y se ajustan solos a la velocidad y a los acordes de la canción.
// Hay dos clases. Los del estudio son recetas (golpes y notas que se tocan de nuevo cada vez), así que siguen cada acorde y no ocupan espacio. Los de la persona son audio: se les busca la velocidad y el tono, y se estiran y se suben o bajan. El audio original nunca cambia.
// Primero las cuentas (se prueban en pruebas/loops.prueba.js), después el sonido, que usa la orquesta (js/orquesta.js), y al final la puerta de la pantalla (loops/).
// Cada loop de la canción: { id, loop (del estudio) o audio + { nombre, desde, largo, bars, tipo, clave, tono, semis, forma }, vol, mute, calla (músico que descansa mientras suena), partes: { parte: 1 } }
(function (root) {
  'use strict';
  const mod = (n, m = 12) => ((n % m) + m) % m, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), near = (d) => { d = mod(d); return d > 6 ? d - 12 : d; };
  const node = typeof module !== 'undefined' && module.exports, CUTS = () => (node ? require('./editar-cuentas.js') : root.EditarCuentas), SIN = () => (node ? require('./sintetizador.js') : root.Studio936Sintetizador);
  const FAMILIAS = { ritmo: 'Ritmo', bajo: 'Bajo', acordes: 'Acordes', melodia: 'Melodía', ambiente: 'Ambiente' }, CALLAN = { bajo: 'bajo', acordes: 'acomp' }, MUSICO = { bajo: 'el bajo', acomp: 'el acompañante', adorno: 'los adornos', perc: 'la percusión', drums: 'la batería' };

  // ── Los del estudio ── Golpes: una letra por semicorchea; del 1 al 9, la fuerza; de la «a» a la «i», lo mismo pero dos golpes seguidos.
  const R = (nombre, dice, kit, golpes, x) => ({ nombre, dice, familia: 'ritmo', kit, golpes, ...x });
  // Notas: [semicorchea, qué, duración, fuerza]. En el bajo: R la raíz, 5, 7, 3 y 8 (octava). En los acordes: X el acorde entero. En la melodía: el número de la nota del acorde, subiendo.
  const N = (familia, nombre, dice, sonido, compases, notas, x) => ({ familia, nombre, dice, sonido, compases, notas, ...x }), cada = (pasos, f) => pasos.map((s, i) => f(s, i)), rango = (n) => Array.from({ length: n }, (_, i) => i);
  const PROPIOS = {
    platillos: R('Platillos de house', 'House, disco', 'club', { hatOpen: '..8...8...8...8.', hatClosed: '5.3.5.3.5.3.5.35' }),
    shaker: R('Shaker que rueda', 'House, afro', 'club', { shaker: '8354835483548356' }),
    palmas: R('Palmas de club', 'House, pop', 'club', { clap: '....9.......9.......9.......9..4' }),
    congas: R('Congas de club', 'House latino', 'club', { conga: '..7..7....7.7.....7..7....7.77..', tumba: '.......7......8........7......87', congaTapada: '5...4...5...4...5...4...5...4...' }),
    bongos: R('Bongós tribales', 'Tribal, tech house', 'club', { bongo: '7.67.67.7.67.6a.7.67.67.7.676767', bongoBajo: '...5..8....5..8....5..8....5..88', cowbell: '........4...............4...4...' }),
    pandereta: R('Pandereta', 'Disco, pop', 'club', { tambourine: '4.746.744.746.76' }),
    metal: R('Platos de techno', 'Techno', 'club', { ride: '..7...7...7...7.', hatClosed: '6464646464646466', aro: '...5......5..5..' }),
    dosPasos: R('Garage de dos pasos', 'UK garage', 'club', { kick: '9.........8.....9......7..8.....', snare: '....9.......9.......9.......9..3', hatClosed: '6.56..5.6.56.5..6.56..5.6.56.5a.', aro: '.......5...............5..5.....' }, { sw: .2, calla: 'drums' }),
    roto: R('Ritmo roto', 'Breakbeat, big beat', 'rock', { kick: '9.9.......98....9.9.......9..8..', snare: '....9..3.3..9..3....9..3.3..9.33', hatClosed: '7.6.7.6.7.6.7.6.7.6.7.6.7.6.7...', hatOpen: '..............................7.' }, { calla: 'drums' }),
    jungla: R('Batería rápida', 'Drum & bass', 'rock', { kick: '9.........9.....9.........9..7..', snare: '....9..4.4..9.......9..4.4..9..5', ride: '6.5.6.5.6.5.6.5.6.5.6.5.6.5.6.5.' }, { calla: 'drums' }),
    perreo: R('Perreo', 'Reguetón', 'urban', { snare: '...8..8....8..8....8..8....8..8.', aro: '.......................4.....4.4', hatClosed: '4...4...4...4...4...4...4...4.4.' }),
    rollos: R('Platillos con redobles', 'Trap', 'urban', { hatClosed: '7.5.7.5.7.ee7.5.7.5.7.5.ffff7.5.', hatOpen: '......................6.........' }),
    afro: R('Afro', 'Afrobeats, amapiano', 'urban', { shaker: '7.5.7.5.7.5.7.57', claves: '7..7..7...7.7...', conga: '......6.......67', tumba: '...6......6.....' }),
    cumbia: R('Guacharaca y llamador', 'Cumbia electrónica', 'club', { guacharaca: '8...8...8...8...', guacharacaCorta: '..65..65..65..65', llamador: '....8.......8...', alegre: '..6...76..6...7.' }),
    salsa: R('Campana y cáscara', 'Salsa, house latino', 'club', { campana: '8...6...8...6...8...6...8...6...', cascara: '5..5..5...5.5..5..5.5..5..5.5...', claves: '7.....7.....7.......7...7.......' }),
    yembe: R('Yembé en rueda', 'Afro house, tribal', 'club', { yembeBajo: '8...6...8...6...8...6...8...6...', yembe: '..75......75......755.....757577', yembePalmada: '......76......76......76........' }),
    dundunes: R('Los tres dundunes', 'Afro house', 'club', { dundun: '........8.7.............8.7...6.', sangban: '....8.......8.......8.......8..6', kenkeni: '..57..57..57..57..57..57..57..57', hierro: '6.5.6.5.6.5.6.5.6.5.6.5.6.5.6.5.' }),
    campanaAfro: R('Campana y shékere', 'Afro house, house', 'club', { hierro: '8..7..86..7.8..7', shekere: '5.7.5.8.5.7.5.8.' }),
    agogos: R('Agogó de a tres', 'Afro house, tropical', 'club', { agogo: '8.....7.....8...', agogoBajo: '...7.....7......', shekere: '5.5.5.5.5.5.5.57' }),
    flamenco: R('Cajón y palmas', 'Rumba, flamenco', 'club', { cajonGrave: '9.....8.9.....8.', cajonAgudo: '...6..4...6..7..', cajonSuave: '5.55.5.55.55.5.5', palmaSeca: '..7...7...7...77' }),

    contratiempo: N('bajo', 'A contratiempo', 'House, eurodance', 'bajoGordo', 1, cada([2, 6, 10, 14], (s) => [s, 'R', 1.7, .85])),
    rodado: N('bajo', 'Rodado', 'Techno', { base: 'bajoGordo', brillo: .26, golpe: .3, sostiene: .35, sub: .75 }, 1, cada([1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15], (s) => [s, 'R', .8, s % 4 === 2 ? .85 : .6])),
    galope: N('bajo', 'Galope', 'Trance, psytrance', { base: 'bajoGordo', brillo: .34, golpe: .45, sostiene: .4 }, 1, cada([1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15], (s) => [s, 'R', .75, s % 4 === 1 ? .72 : .82])),
    acido: N('bajo', 'Ácido', 'Acid house, techno', 'bajoLiquido', 2, [[0, 'R', .8, .9], [2, 'R', .5, .6], [3, '8', .8, .95], [5, 'R', .6, .6], [6, 'R', 1.1, .7], [7, '7', .8, .9], [8, 'R', .6, .6], [10, '8', 1.1, .95], [11, 'R', .8, .6], [13, '5', .6, .7], [14, '7', .9, .9], [15, 'R', .8, .6], [16, 'R', .8, .9], [18, 'R', .5, .6], [19, '8', 1.1, .95], [20, '7', .8, .7], [22, 'R', .6, .65], [23, 'R', .5, .6], [25, '8', .8, .95], [26, '8', .5, .7], [28, '5', 1.1, .8], [29, '7', .8, .9], [31, 'R', .8, .7]]),
    elastico: N('bajo', 'Saltarín', 'House, funk', 'bajoElastico', 2, [[0, 'R', 1.5, .9], [3, 'R', .8, .7], [6, '8', .8, .85], [7, 'R', .8, .6], [10, '7', 1.2, .8], [12, '5', .8, .7], [14, '7', .8, .8], [16, 'R', 1.5, .9], [19, 'R', .8, .7], [22, '8', .8, .85], [24, '5', .8, .7], [26, 'R', 1.2, .8], [29, '7', .8, .75], [30, '8', 1, .85]]),
    garage: N('bajo', 'Órgano grave', 'UK garage, house', { base: 'organoClub', para: 'bajo', octava2: 1, brillo: .5, sub: .5, sala: 0 }, 2, [[0, 'R', 1.6, .9], [6, 'R', .8, .7], [7, '5', .8, .7], [10, '8', 1.4, .85], [13, '7', .9, .75], [16, 'R', 1.6, .9], [19, '5', .8, .65], [22, 'R', .9, .75], [26, '7', 1.2, .8], [29, '5', .8, .7]], { sw: .2 }),
    grave: N('bajo', 'Grave largo', 'Trap, reguetón', { base: 'bajoOscuro', onda: 'seno', onda2: 'triangulo', mezcla: .35, mueve: 0, sub: .4, brillo: .34, caida: .75, sostiene: .35, suelta: .2, calor: .5 }, 2, [[0, 'R', 5.4, .95], [6, 'R', 1.5, .7], [10, 'R', 4, .9], [16, 'R', 6, .95], [23, '5', 1.5, .7], [26, 'R', 3, .9], [30, '8', 1.6, .75]]),
    habla: N('bajo', 'Que habla', 'Dubstep', 'bajoQueHabla', 1, [[0, 'R', 5.6, .95], [6, 'R', 1.6, .8], [8, 'R', 5.6, .9], [14, '8', 1.6, .8]]),

    golpes: N('acordes', 'Golpes de house', 'House', 'golpeHouse', 2, [[0, 'X', 1.2, .9], [3, 'X', 1.1, .75], [6, 'X', 1.1, .85], [11, 'X', 1, .7], [14, 'X', 1.2, .8], [16, 'X', 1.2, .9], [19, 'X', 1.1, .75], [22, 'X', 1.1, .85], [26, 'X', 1, .7], [28, 'X', 1, .75], [30, 'X', 1, .8]]),
    pianoHouse: N('acordes', 'Piano de house', 'House de los 90', null, 2, [[0, 'X', 1.6, .8], [3, 'X', 1.4, .7], [6, 'X', 1.6, .8], [10, 'X', 1.4, .72], [12, 'X', 1.2, .66], [15, 'X', 2.4, .8], [19, 'X', 1.4, .7], [22, 'X', 1.6, .8], [26, 'X', 1.4, .72], [29, 'X', 2, .76]], { inst: 'piano', octavas: 1 }),
    organo: N('acordes', 'Órgano saltado', 'Garage, house', 'organoClub', 1, cada([2, 5, 8, 11, 14], (s, i) => [s, 'X', i % 2 ? .8 : 1.3, i % 2 ? .65 : .85]), { sw: .12 }),
    cortado: N('acordes', 'Cortado', 'Trance, pop', 'corte', 1, [[0, 'X', 16, .8]], { quieto: 1 }),
    festival: N('acordes', 'Muralla', 'Festival, EDM', 'festival', 2, [[0, 'X', 2.6, .9], [3, 'X', 2.6, .8], [6, 'X', 3.4, .85], [10, 'X', 2.6, .8], [14, 'X', 1.7, .8], [16, 'X', 2.6, .9], [19, 'X', 2.6, .8], [22, 'X', 5.5, .85], [28, 'X', 1.7, .8], [30, 'X', 1.7, .85]]),
    dub: N('acordes', 'Golpe con eco', 'Dub techno', { base: 'golpeHouse', brillo: .28, eco: .75, sala: .6, filo: .15, caida: .28 }, 2, [[2, 'X', .9, .85], [13, 'X', .7, .5], [18, 'X', .9, .8], [25, 'X', .8, .6]]),
    tropical: N('acordes', 'Tres, tres, dos', 'Tropical, reguetón', { base: 'gotas', para: 'acomp', onda: 'triangulo', octava2: 1, mezcla: .3, brillo: .6, caida: .3, eco: .25 }, 1, [[0, 'X', 2, .85], [3, 'X', 2, .75], [6, 'X', 1.6, .8], [8, 'X', 2, .8], [11, 'X', 2, .75], [14, 'X', 1.6, .8]]),

    gotas: N('melodia', 'Gotas', 'Deep house', 'gotas', 2, [[0, 2, 1, .8], [3, 4, 1, .7], [6, 3, 1, .75], [8, 5, 1, .8], [11, 4, 1, .65], [14, 2, 1, .7], [16, 2, 1, .8], [19, 4, 1, .7], [22, 6, 1, .85], [25, 5, 1, .7], [27, 4, 1, .65], [30, 3, 1, .7]]),
    carrera: N('melodia', 'Carrera', 'Trance', { base: 'lider', brillo: .6, sostiene: .3, caida: .25, suelta: .22, resbala: 0 }, 2, cada(rango(32), (s) => [s, [0, 2, 4, 3, 5, 4, 2, 3, 0, 2, 4, 3, 6, 5, 4, 3][s % 16] + (s > 27 ? 1 : 0), .7, s % 4 ? .5 : .78])),
    maquina: N('melodia', 'Máquina', 'Techno', { base: 'gotas', onda: 'sierra', brillo: .34, filo: .5, eco: .35 }, 1, [[0, 0, .6, .85], [2, 0, .5, .5], [3, 3, .6, .8], [5, 0, .5, .5], [6, 1, .6, .75], [8, 0, .6, .6], [9, 3, .6, .8], [11, 0, .5, .5], [12, 4, .6, .85], [14, 1, .6, .6], [15, 0, .5, .5]]),
    campanitas: N('melodia', 'Campanitas', 'Pop, lo-fi', 'vidrio', 4, [[0, 5, 3, .75], [4, 4, 3, .6], [10, 3, 3, .65], [16, 4, 3, .7], [22, 6, 4, .75], [32, 5, 3, .75], [36, 7, 3, .7], [42, 6, 3, .65], [48, 4, 3, .7], [52, 3, 3, .6], [56, 2, 6, .65]]),
    himno: N('melodia', 'Himno', 'Festival', 'lider', 4, [[0, 4, 5.5, .85], [6, 3, 1.7, .7], [8, 4, 3.5, .8], [12, 5, 3.6, .8], [16, 6, 7.5, .9], [24, 5, 3.6, .75], [28, 4, 3.6, .75], [32, 4, 5.5, .85], [38, 3, 1.7, .7], [40, 2, 3.5, .8], [44, 3, 3.6, .8], [48, 4, 11, .85], [60, 3, 3.6, .7]]),
    silbido: N('melodia', 'Silbido', 'Tropical, pop', 'silbido', 4, [[2, 4, 1.6, .75], [4, 5, 3.6, .8], [10, 4, 1.6, .7], [12, 3, 3.6, .75], [18, 2, 1.6, .7], [20, 3, 5.6, .8], [34, 4, 1.6, .75], [36, 6, 3.6, .85], [42, 5, 1.6, .7], [44, 4, 3.6, .75], [50, 3, 1.6, .7], [52, 2, 8, .75]]),

    colchon: N('ambiente', 'Colchón tibio', 'Para todo', 'colchonTibio', 1, [[0, 'X', 16, .75]], { quieto: 1 }),
    olas: N('ambiente', 'Olas', 'Deep house, ambient', 'olas', 1, [[0, 'X', 16, .75]], { quieto: 1 }),
    aire: N('ambiente', 'Aire', 'Intros y pausas', 'aire', 1, [[0, 'X', 16, .75]], { quieto: 1 }),
    estrellas: N('ambiente', 'Estrellas', 'Intros y pausas', { base: 'vidrio', eco: .7, sala: .8, brillo: .7 }, 4, [[3, 6, 2, .4], [9, 8, 2, .5], [18, 5, 2, .4], [27, 7, 2, .5], [35, 8, 2, .45], [44, 6, 2, .4], [53, 9, 2, .5], [59, 7, 2, .4]])
  };
  // Cuánto subir o bajar cada sonido para que todos queden parejos. Sale de Studio936Sintetizador.parejo; lo escribe herramientas/loops-parejos.js.
  const PAR = { contratiempo: 1.746, rodado: 1.597, galope: 1.786, acido: 2.913, elastico: 1.76, garage: 1.628, grave: 2.864, habla: 1.691, golpes: 2.54, organo: 1.79, cortado: 2.041, festival: 1.609, dub: 2.316, tropical: 2.673, gotas: 5.633, carrera: 3.676, maquina: 4.46, campanitas: 1.857, himno: 2.503, silbido: 1.27, colchon: 1.003, olas: 1.145, aire: 1.115, estrellas: 1.379 };
  for (const [id, p] of Object.entries(PROPIOS)) { p.id = id; if (p.golpes) p.compases = Math.max(...Object.values(p.golpes).map((g) => g.length)) / 16; else if (p.sonido) { const s = typeof p.sonido === 'string' ? { base: p.sonido } : p.sonido, { base, ...own } = s; p.pide = { base, own }; } if (p.calla === undefined) p.calla = CALLAN[p.familia] || ''; }
  const sonidos = {}, sonido = (id) => { const p = PROPIOS[id]; if (!p?.pide) return null; return sonidos[id] || (sonidos[id] = SIN().clean({ ...SIN().PARTIDA[p.pide.base], para: { bajo: 'bajo', acordes: 'acomp', melodia: 'adorno', ambiente: 'colchon' }[p.familia], ...p.pide.own, ...(PAR[id] ? { par: PAR[id] } : {}) })); };

  // Deja solo lo que sirve: una canción guardada puede venir rota.
  const num = (x, d, a, b) => (Number.isFinite(x) ? clamp(x, a, b) : d), esAudio = (k) => typeof k === 'string' && /^loop[\w-]{1,40}$/.test(k), PASOS = [.25, .5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32];
  function cleanOne(l) {
    if (!l || typeof l !== 'object') return null; const mio = esAudio(l.audio); if (!mio && !(typeof l.loop === 'string' && Object.hasOwn(PROPIOS, l.loop))) return null;
    const out = { id: /^[\w-]{1,40}$/.test(l.id || '') ? l.id : nuevoId(), vol: num(l.vol, 1, 0, 1.5), partes: Object.fromEntries(Object.entries(l.partes && typeof l.partes === 'object' ? l.partes : {}).filter(([k, v]) => v && /^[\w-]{1,80}$/.test(k)).map(([k]) => [k, 1])), calla: MUSICO[l.calla] ? l.calla : '' }; if (l.mute) out.mute = 1;
    if (!mio) return { ...out, loop: l.loop };
    const bars = PASOS.includes(l.bars) ? l.bars : Number.isInteger(l.bars) && l.bars > 0 && l.bars <= 64 ? l.bars : 1, c = l.clave;
    return { ...out, audio: l.audio, nombre: String(l.nombre || 'Mi loop').slice(0, 60), desde: num(l.desde, 0, 0, 3600), largo: num(l.largo, 2, .1, 600), bars, tipo: l.tipo === 'notas' ? 'notas' : 'ritmo', clave: c && Number.isInteger(c.root) ? { root: mod(c.root), minor: !!c.minor } : null, tono: ['clave', 'acordes', 'igual'].includes(l.tono) ? l.tono : 'clave', semis: Math.round(num(l.semis, 0, -12, 12)), forma: (Array.isArray(l.forma) ? l.forma : []).slice(0, 96).map((v) => Math.round(num(v, 0, 0, 1) * 100) / 100) };
  }
  const nuevoId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), MAX = 12;
  function clean(list) { const ids = new Set(); return (Array.isArray(list) ? list : []).map(cleanOne).filter((l) => l && !ids.has(l.id) && ids.add(l.id)).slice(0, MAX); }
  const familia = (l) => (l.audio ? (l.tipo === 'ritmo' ? 'ritmo' : 'notas') : PROPIOS[l.loop].familia), papel = (l) => (familia(l) === 'ritmo' ? 'loopsRitmo' : 'loops'), nombre = (l) => (l.audio ? l.nombre : PROPIOS[l.loop].nombre), compases = (l) => (l.audio ? l.bars : PROPIOS[l.loop].compases), bpmDe = (l) => l.bars * 240 / l.largo;
  const enParte = (list, key) => (list || []).filter((l) => !l.mute && l.vol > 0 && l.partes[key]);

  // ── Qué toca un loop del estudio en esta semicorchea ── o: { at (desde que empezó la parte), c (el acorde), left (hasta el cambio), since (desde que empezó) }. Devuelve golpes { lane, vel, off } y notas { midi, dur, vel }.
  const voz = (c, base) => { const t = c.tones.length > 4 ? c.tones.filter((p) => p !== c.r).slice(0, 4) : c.tones; return [...new Set(t)].map((p) => base + mod(p - base)).sort((a, b) => a - b); };
  function notas(p, o) {
    const out = [], n = p.compases * 16, s = mod(o.at, n);
    if (p.golpes) { for (const [lane, g] of Object.entries(p.golpes)) { const k = g[s % g.length]; if (k === '.') continue; const two = k >= 'a', v = (two ? k.charCodeAt(0) - 96 : Number(k)) / 9; out.push({ lane, vel: v, off: 0 }); if (two) out.push({ lane, vel: v * .85, off: .5 }); } return out; }
    const c = o.c; if (!c) return out; const left = Math.max(1, o.left || 16), put = (midi, dur, vel) => out.push({ midi, dur: Math.max(.2, Math.min(dur, left - .06)), vel });
    if (p.quieto) { if (!o.since || !o.at) voz(c, 57).forEach((m) => put(m, left, p.notas[0][3])); return out; } // un acorde largo entra con cada cambio
    for (const [at, q, dur, vel] of p.notas) {
      if (at !== s) continue;
      if (p.familia === 'bajo') { const low = 28 + mod(c.low - 4), r = 28 + mod(c.r - 4); put({ R: low, 8: low + 12, 5: r + c.fifth, 7: r + c.seventh, 3: r + c.third }[q], dur, vel); }
      else if (q === 'X') { const v = voz(c, 57); v.forEach((m) => put(m, dur, vel)); if (p.octavas) { put(v[v.length - 1] - 12 > 50 ? v[v.length - 1] - 12 : v[0], dur, vel * .8); put(48 + mod(c.r), dur, vel * .9); } }
      else { const v = voz({ ...c, tones: c.tones.slice(0, 4) }, 60); put(v[q % v.length] + 12 * Math.floor(q / v.length), dur, vel); }
    }
    return out;
  }

  // ── Reconocer un loop traído ──
  // Lo que dice el nombre del archivo: casi todos los paquetes lo escriben («Bass_124bpm_Am»).
  const LETRA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function leeNombre(s) {
    s = ' ' + String(s || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_\-()[\],]+/g, ' ') + ' '; const b = s.match(/\s(\d{2,3}(?:\.\d+)?)\s*bpm\s/i) || s.match(/\sbpm\s*(\d{2,3}(?:\.\d+)?)\s/i) || s.match(/\s(\d{2,3})\s/), bpm = b && Number(b[1]) >= 50 && Number(b[1]) <= 220 ? Number(b[1]) : null;
    const k = s.match(/\s([A-G])([#b♯♭]?)\s?(maj|min|major|minor|m)\s/i) || s.match(/\s([A-G])([#♯♭b])\s/) || (bpm && s.match(/\s([A-G])()\s/)), ok = k && /[A-G]/.test(k[1]) && (k[1] !== 'A' || k[2] || k[3] || bpm);
    return { bpm, clave: ok ? { root: mod(LETRA[k[1]] + (/[#♯]/.test(k[2]) ? 1 : /[b♭]/.test(k[2]) ? -1 : 0)), minor: /^(m|min|minor)$/i.test(k[3] || '') && k[3] !== 'M' } : null, ritmo: /\b(drum|drums|beat|beats|perc|percusion|percussion|hat|hats|kick|snare|clap|top|tops|break|breaks|shaker|conga|congas|bongo|bongos|bateria|ritmo|tambor)\b/i.test(s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) };
  }
  // Cuántos compases tiene. dur: segundos de sonido; dicho: la velocidad del nombre; oido: la que se oyó ({ bpm, uno }) o null; song: la de la canción.
  // Un loop bien cortado dura un número entero de compases: con eso la velocidad sale exacta. Si no, manda lo que se oyó y se corta donde cierre.
  function medir(dur, dicho, oido, song, cuadra) {
    const lejos = (a, b) => Math.abs(Math.log2(a / b)), ENT = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 64], vel = (b) => b * 240 / dur;
    if (dicho) { const b = dur * dicho / 240, r = ENT.reduce((m, x) => (lejos(x, b) < lejos(m, b) ? x : m)); if (lejos(r, b) < .035) return { bars: r, desde: 0, largo: dur, seguro: 1 }; const n = Math.max(1, Math.floor(b + .04)); if (b > .9) return { bars: n, desde: 0, largo: Math.min(dur, n * 240 / dicho), seguro: 1 }; }
    const igual = (a, b) => Math.min(lejos(a, b), lejos(a * 2, b), lejos(a, b * 2)), posibles = [1, 2, 4, 8, 16, 32].filter((b) => vel(b) >= 55 && vel(b) <= 210), cerca = () => posibles.reduce((m, b) => (lejos(vel(b), song) < lejos(vel(m), song) ? b : m)); // sin que el nombre lo diga, tres o seis compases es rarísimo
    const oye = oido && posibles.filter((b) => igual(vel(b), oido.bpm) < .05); if (oye?.length) return { bars: oye.reduce((m, b) => (lejos(vel(b), song) < lejos(vel(m), song) ? b : m)), desde: 0, largo: dur, seguro: 1 };
    if (cuadra && posibles.length) return { bars: cerca(), desde: 0, largo: dur, seguro: 1 };
    if (oido && posibles.some((b) => igual(vel(b) * 4 / 3, oido.bpm) < .03 || igual(vel(b) * 3 / 4, oido.bpm) < .03)) return { bars: cerca(), desde: 0, largo: dur, seguro: 0 }; // el oído se confunde con los ritmos cruzados
    if (oido && oido.firme && dur * oido.bpm / 240 >= 1.2) { let bpm = oido.bpm; while (lejos(bpm * 2, song) < lejos(bpm, song)) bpm *= 2; while (lejos(bpm / 2, song) < lejos(bpm, song)) bpm /= 2; const bar = 240 / bpm, uno = mod(oido.uno || 0, bar), n = Math.floor((dur - uno) / bar + .04); if (n >= 1) { const bars = [16, 8, 4, 2, 1].find((x) => x <= n && x > n * .6) || n; return { bars, desde: uno, largo: bars * bar, seguro: 0 }; } }
    return { bars: posibles.length ? cerca() : 1, desde: 0, largo: dur, seguro: 0 };
  }
  // Qué tan bien caen los golpes en las semicorcheas de un loop que empieza en «desde» y dura «largo»: 1, todos en su puesto. Con menos de cinco golpes no dice nada.
  function cierra(golpes, desde, largo) { if (golpes.length < 5) return 0; let best = 0; for (let six = largo / 16; six > .065; six /= 2) { if (six > .15) continue; let x = 0, y = 0; golpes.forEach((t) => { const a = 2 * Math.PI * (t - desde) / six; x += Math.cos(a); y += Math.sin(a); }); best = Math.max(best, x / golpes.length); } return best; }
  // ¿Lleva notas o son golpes? Una nota se queda en la misma frecuencia; un golpe ocupa todas en un instante. Devuelve 0 (golpes) a 1 (notas).
  function notoso(x, rate) {
    const N2 = 1024, H = 512, bins = 300, cos = new Float32Array(N2 / 2), sin = new Float32Array(N2 / 2), rev = new Uint16Array(N2), S = []; for (let i = 0; i < N2 / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N2); sin[i] = Math.sin(2 * Math.PI * i / N2); } for (let i = 0; i < N2; i++) { let r = 0; for (let b = 1, k = i; b < N2; b <<= 1, k >>= 1) r = (r << 1) | (k & 1); rev[i] = r; }
    for (let a = 0; a + N2 <= x.length && S.length < 500; a += H) { const re = new Float32Array(N2), im = new Float32Array(N2); for (let i = 0; i < N2; i++) re[rev[i]] = x[a + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N2)); for (let n = 2; n <= N2; n <<= 1) for (let i = 0, st = N2 / n; i < N2; i += n) for (let j = 0; j < n / 2; j++) { const c = cos[j * st], s = sin[j * st], p = i + j, q = p + n / 2, u = re[q] * c + im[q] * s, v = im[q] * c - re[q] * s; re[q] = re[p] - u; im[q] = im[p] - v; re[p] += u; im[p] += v; } S.push(Float32Array.from({ length: bins }, (_, k) => Math.hypot(re[k], im[k]))); }
    if (S.length < 9) return .5; const med = (l) => l.sort((p, q) => p - q)[l.length >> 1]; let h = 0, t = 0; const from = Math.round(150 / rate * N2); // los graves de un bombo también duran: no cuentan
    for (let f = 4; f < S.length - 4; f += 2) for (let k = from + 6; k < bins - 6; k += 2) { const l = [], m = []; for (let j = -4; j <= 4; j++) l.push(S[f + j][k]); for (let j = -6; j <= 6; j++) m.push(S[f][k + j]); const a = med(l), b = med(m), e = S[f][k] ** 2; h += e * a * a / (a * a + b * b + 1e-12); t += e; }
    return t ? h / t : 0;
  }
  // Lo otro que delata una nota, sobre todo en un bajo de notas cortas: la onda se repite igual. Devuelve qué parte del sonido lo hace.
  function firme(x, rate) {
    const N2 = 1024, hi = Math.round(rate / 38), lo = Math.round(rate / 900), M = N2 - hi; let yes = 0, all = 1e-9;
    for (let a = 0; a + N2 <= x.length && a < rate * 24; a += 512) { let e = 0, best = 0, down = false; for (let i = 0; i < N2; i++) e += x[a + i] ** 2; if (e < 1e-7) continue; for (let l = 4; l <= hi && best < .85; l++) { let ab = 0, aa = 1e-12, bb = 1e-12; for (let i = 0; i < M; i += 2) { const u = x[a + i], v = x[a + i + l]; ab += u * v; aa += u * u; bb += v * v; } const r = ab / Math.sqrt(aa * bb); if (r < .3) down = true; else if (down && l >= lo && r > best) best = r; } all += Math.sqrt(e); if (best >= .85) yes += Math.sqrt(e); } return yes / all;
  }
  // ¿Mayor o menor? Muchos bajos nunca tocan la tercera: ahí no hay cómo saberlo, y se toma el que pida moverlo menos. Devuelve null si es un bajo que no la toca, y vacío si no es un bajo y no está claro.
  function modo(x, rate, r) {
    const N2 = 8192, e = (pc, lo, hi) => { let all = 0; for (let m = lo + mod(pc - lo); m < hi; m += 12) { const k = 2 * Math.cos(2 * Math.PI * 440 * 2 ** ((m - 69) / 12) / rate); for (let a = 0; a < x.length; a += N2) { let p = 0, q = 0; for (let i = a, z = Math.min(x.length, a + N2); i < z; i++) { const s = x[i] * (.5 - .5 * Math.cos(2 * Math.PI * (i - a) / N2)) + k * p - q; q = p; p = s; } all += Math.max(0, p * p + q * q - k * p * q); } } return Math.sqrt(all); };
    const grave = e(r, 24, 52), [lo, hi] = grave > e(r, 52, 84) * .8 ? [24, 52] : [48, 84], root = e(r, lo, hi), min = e(r + 3, lo, hi), max = e(r + 4, lo, hi); return min > root * .3 && min > max ? 'menor' : max > root * .5 && max > min * 1.2 ? 'mayor' : lo > 30 ? '' : null; // un bajo se mira abajo: más arriba toda nota trae una tercera mayor entre sus armónicos
  }
  const dibujo = (x, n = 64) => { const k = Math.floor(x.length / n) || 1, out = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * k; j < (i + 1) * k && j < x.length; j++) m = Math.max(m, Math.abs(x[j])); return m; }), top = Math.max(.001, ...out); return out.map((v) => Math.round(v / top * 100) / 100); };

  // ── Ajustarlo ──
  // Dónde pega cada golpe, en muestras.
  function ataques(chans, rate) {
    const x = chans[0], y = chans[1] || x, H = 128, n = Math.floor(x.length / H), e = new Float32Array(n); let top = 1e-9; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * H + 1; j < (i + 1) * H; j++) { const d = x[j] + y[j] - x[j - 1] - y[j - 1]; s += d * d; } e[i] = Math.sqrt(s / H); top = Math.max(top, e[i]); }
    const out = [0], gap = rate * .045; for (let i = 3; i < n; i++) { const was = Math.max(e[i - 1], e[i - 2], e[i - 3]), at = Math.max(0, i * H - Math.round(rate * .002)); if (e[i] > top * .03 && e[i] > was * 1.9 && at - out[out.length - 1] > gap) out.push(at); } return out;
  }
  // Para golpes: cada uno se corre a su lugar nuevo con su ataque entero. Si hace falta más tiempo, se alarga solo la cola.
  function corre(chans, rate, k) {
    const n = chans[0].length, size = Math.round(n * k), out = chans.map(() => new Float32Array(size)), A = [...ataques(chans, rate), n], f = Math.round(rate * .003);
    for (let q = 0; q + 1 < A.length; q++) {
      const a = A[q], z = A[q + 1], o = Math.round(a * k), M = Math.min(size, Math.round(z * k)) - o, L = z - a; if (M < 2) continue; let part = chans.map((x) => x.slice(a, a + Math.min(L, M)));
      if (M > L + 8) { const at = Math.min(Math.round(rate * .06), L >> 1), tail = CUTS().stretch(chans.map((x) => x.slice(a + at - Math.min(f, at), z)), rate, (M - at + f) / (L - at + Math.min(f, at))); part = chans.map((x, c) => { const y = new Float32Array(M); y.set(x.subarray(a, a + at)); for (let i = 0; i < f && at - f + i >= 0; i++) { const w = i / f; y[at - f + i] = y[at - f + i] * (1 - w) + (tail[c][i] || 0) * w; } for (let i = at; i < M; i++) y[i] = tail[c][i - at + f] || 0; return y; }); }
      const len = part[0].length; part.forEach((y, c) => { for (let i = 0; i < len; i++) { const end = len - i; out[c][o + i] += y[i] * (q + 2 < A.length || M < L ? Math.min(1, end / f) : 1); } });
    } return out;
  }
  // El pedazo del audio, a otra velocidad y en otra nota. Sale exacto, al ras de los compases.
  function ajusta(chans, rate, l, bpm, semis) {
    const a = Math.round(l.desde * rate), n = Math.round(l.largo * rate), size = Math.round(l.bars * 240 / bpm * rate), k = size / n, cut = chans.map((x) => { const y = new Float32Array(n); y.set(x.subarray(a, a + n)); return y; }), E = CUTS();
    const p = 2 ** (semis / 12), got = l.tipo === 'ritmo' ? corre(semis ? E.shift(cut, rate, semis) : cut, rate, k) : semis ? E.resample(E.stretch(cut, rate, k * p), p) : E.stretch(cut, rate, k);
    return got.map((x) => { const y = new Float32Array(size); y.set(x.subarray(0, Math.min(size, x.length))); return y; });
  }
  // Cuántos semitonos moverlo. clave: la de la canción; c: el acorde que suena. Las claves hermanas (Do y La menor) tienen las mismas notas: se comparan por ahí, y se mueve lo menos posible.
  const hermana = (k) => mod(k.root + (k.minor ? 3 : 0));
  function mueve(l, clave, c) { const s = l.semis || 0; if (l.tipo === 'ritmo' || l.tono === 'igual' || !l.clave) return s; if (l.tono === 'acordes') return c ? near(c.r - l.clave.root) + s : null; return (clave ? near(hermana(clave) - hermana(l.clave)) : 0) + s; }

  const CUENTAS = { FAMILIAS, MUSICO, PROPIOS, MAX, PASOS, PAR, clean, familia, papel, nombre, compases, bpmDe, enParte, notas, leeNombre, medir, cierra, notoso, firme, modo, dibujo, ataques, corre, ajusta, mueve, sonido, nuevoId };
  if (node) { module.exports = CUENTAS; return; }

  // ── Sonido ──
  const ctx = () => root.__studio936AudioCtx, T = () => root.Studio936TrackRecorder, O = () => root.Studio936Orquesta, bases = new Map(), hechas = new Map(), faltan = new Set(), pausa = () => new Promise((r) => setTimeout(r, 0));
  // El audio de un loop: de este equipo o de la nube. Se abre una sola vez.
  function base(id) { if (!bases.has(id)) bases.set(id, (async () => { const b = await T().localAudio(id) || await root.Studio936Respaldo?.file('canal', id); if (!b) throw new Error('falta'); const a = await ctx().decodeAudioData(await b.arrayBuffer()); faltan.delete(id); return { rate: a.sampleRate, chans: Array.from({ length: Math.min(2, a.numberOfChannels) }, (_, c) => a.getChannelData(c)) }; })().catch((e) => { faltan.add(id); setTimeout(() => bases.delete(id), 8000); throw e; })); return bases.get(id); }
  const llave = (l, bpm, s) => [l.audio, l.desde, l.largo, l.bars, l.tipo, Math.round(bpm * 100), s].join('|');
  // Una versión lista para sonar. Devuelve el AudioBuffer, o null si todavía se está haciendo.
  function version(l, bpm, s) { const v = hechas.get(llave(l, bpm, s)); return v && !(v instanceof Promise) ? v : null; }
  function haz(l, bpm, s) {
    const k = llave(l, bpm, s), was = hechas.get(k); if (was) { hechas.delete(k); hechas.set(k, was); return was; }
    const p = (async () => { const b = await base(l.audio); await pausa(); const x = ajusta(b.chans, b.rate, l, bpm, s), out = new AudioBuffer({ numberOfChannels: x.length, length: x[0].length, sampleRate: b.rate }); x.forEach((y, c) => out.copyToChannel(y, c)); hechas.set(k, out); return out; })(); p.catch(() => hechas.delete(k)); hechas.set(k, p); while (hechas.size > 60) hechas.delete(hechas.keys().next().value); return p;
  }
  // La clave de la canción, con el cambio de tono de la práctica.
  let claveEs = null, claveAt = 0; function clave() { if (!claveEs || performance.now() - claveAt > 1500) { claveAt = performance.now(); const k = root.Studio936Tono?.now?.() || null; claveEs = k && { ...k, root: mod(k.root + (Number(root.Studio936SuiteProChart?.practice?.tone?.()) || 0)) }; } return claveEs; }
  // Deja listas todas las versiones que pide la canción. Devuelve cuántos loops no tienen su audio.
  async function lista(list, bpm, chords) {
    let lost = 0; claveEs = null; const S = root.Studio936SampleEngine; for (const l of list) { if (!l.audio) { const p = PROPIOS[l.loop]; if (p.inst) await S?.load(ctx(), p.inst); if (p.golpes) await root.Studio936Bateria?.loadKit(ctx(), p.kit).then(() => root.Studio936Bateria.trae(ctx(), Object.keys(p.golpes))).catch(() => {}); continue; } try { for (const s of new Set(l.tono === 'acordes' && l.tipo === 'notas' ? chords.map((n) => mueve(l, clave(), O().chord(n))).filter((v) => v != null) : [mueve(l, clave(), null) ?? 0])) await haz(l, bpm, s); } catch (_) { lost++; } } return lost;
  }
  // Un paso de un loop. o: { c (reloj de audio), dest, room, at, step, when, six, bpm, chord, left, since, late, groove, calla, mem (lo que recuerda entre pasos), pasos }.
  function paso(l, o) {
    const vol = l.vol * o.groove; if (!l.audio) {
      const p = PROPIOS[l.loop], odd = o.step % 2, late = p.sw && odd ? p.sw * o.six : o.late; notas(p, { at: o.at, c: o.chord, left: o.left, since: o.since }).forEach((e) => {
        const when = o.when + late + (e.off || 0) * o.six; if (e.lane) { if (!o.calla?.(e.lane)) { const B = root.Studio936Bateria, k = { vel: e.vel, when, volume: vol * (NIVEL[e.lane] || 1), kit: p.kit, roomOut: o.room, aparte: l.id }; if (!B?.hit(o.c, o.dest, e.lane, k)) root.Studio936Sintes?.drum?.(o.c, o.dest, e.lane, { ...k, volume: k.volume * .6 }); } return; }
        if (p.inst) root.Studio936SampleEngine?.hasSample(p.inst) && root.Studio936SampleEngine.playSampledNote(o.c, o.dest, p.inst, e.midi, e.dur * o.six, e.vel * vol * .55, when); else SIN().nota(o.c, o.dest, sonido(l.loop), { midi: e.midi, dur: e.dur * o.six, vel: e.vel, volume: e.vel * vol * (p.familia === 'acordes' || p.familia === 'ambiente' ? .8 : .95), when, roomOut: o.room, bpm: o.bpm });
      }); return;
    }
    if (o.step % 4 && o.since) return; const s = mueve(l, clave(), o.chord), v = s == null ? null : version(l, o.bpm, s), n = l.bars * 16, was = o.mem[l.id], t = o.when; if (s == null) return;
    const sigue = Math.floor(o.at / 4) * 4 + 4; if (was && was.s === s && was.v === v && o.at > was.next - 4.01 && o.at < was.next + .01 && t < was.end - .02) { was.next = sigue; return; } // sigue sonando lo que ya se puso
    const fin = (w, at) => { try { w.g.gain.cancelScheduledValues(at); w.g.gain.setValueAtTime(1, at); w.g.gain.linearRampToValueAtTime(0, at + .004); w.src.stop(at + .01); } catch (_) {} };
    if (was && was.end > t + .006) fin(was, t); let src, from, hasta;
    if (v) { from = mod(o.at, n) / n * v.duration; hasta = Math.min((16 - o.step) * o.six, v.duration - from); src = o.c.createBufferSource(); src.buffer = v; }
    else { haz(l, o.bpm, s).catch(() => {}); const b = crudo(l); if (!b) return; from = mod(o.at, n) / n * b.duration; hasta = Math.min(4 * o.six, b.duration - from); src = o.c.createBufferSource(); src.buffer = b; } // mientras se ajusta: a su velocidad de siempre, pero entrando en cada tiempo
    const g = o.c.createGain(), end = t + hasta, soft = from < .001 ? .001 : .004; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol ? 1 : 0, t + soft); g.gain.setValueAtTime(1, end); g.gain.linearRampToValueAtTime(0, end + .004); src.connect(g); g.connect(o.dest); src.start(t, from, hasta + .006); src.onended = () => { try { g.disconnect(); } catch (_) {} }; o.mem[l.id] = { s, v, g, src, end, next: sigue };
  }
  const NIVEL = { hatClosed: 1.9, hatOpen: 1.9, ride: 1.7, shaker: 1.7, clap: 1.2, snare: 1.2, tambourine: 1.3 }; // en un loop suelto los platillos van al frente
  const crudos = new Map(); function crudo(l) { const k = llave(l, 0, 0), h = crudos.get(k); if (h) return h; const b = bases.get(l.audio); if (!b) return null; b.then((d) => { const a = Math.round(l.desde * d.rate), n = Math.round(l.largo * d.rate), out = new AudioBuffer({ numberOfChannels: d.chans.length, length: n, sampleRate: d.rate }); d.chans.forEach((x, c) => out.copyToChannel(x.subarray(a, a + n), c)); crudos.set(k, out); if (crudos.size > 16) crudos.delete(crudos.keys().next().value); }).catch(() => {}); return null; }

  // ── Traer uno ── Devuelve el loop ya medido. El audio queda guardado tal como llegó.
  async function trae(file, song) {
    const buf = await ctx().decodeAudioData(await file.arrayBuffer()); if (buf.duration < .4) throw { says: 'Dura muy poco para repetirlo. Para un golpe suelto usa la Caja de ritmos.' }; if (buf.duration > 90) throw { says: 'Dura más de minuto y medio: es una canción, no un loop. Tráela con «Traer archivo».' };
    const ch = buf.getChannelData(0), two = buf.numberOfChannels > 1 ? buf.getChannelData(1) : ch; let top = 0, a = 0, z = ch.length - 1; for (let i = 0; i < ch.length; i++) top = Math.max(top, Math.abs(ch[i]), Math.abs(two[i])); if (top < .002) throw { says: 'Está en silencio.' }; const oye = top * .004; while (Math.abs(ch[a]) < oye && Math.abs(two[a]) < oye) a++; while (Math.abs(ch[z]) < oye && Math.abs(two[z]) < oye) z--;
    const quieto = a / buf.sampleRate, name = leeNombre(file.name), plano = (from) => root.Studio936Oido.flat([{ buffer: buf, at: 0, from, dur: buf.duration - from }], buf.duration - from, 11025), pulso = async (y) => { try { const e = await root.Studio936Oido.follow([{ x: y, kind: 'todo' }], null); return e && e.sure >= .56 ? e : null; } catch (_) { return null; } };
    // Repetido varias veces, hasta un loop de dos segundos deja oír su pulso. Así también se nota si está bien cortado.
    const gira = (x) => { const m = x.length, veces = Math.max(1, Math.ceil(13 * 11025 / m)), y = new Float32Array(m * veces); for (let i = 0; i < veces; i++) y.set(x, i * m); return y; }, x = await plano(0); let e = await pulso(gira(x));
    // El silencio del comienzo puede ser parte del loop (un bajo a contratiempo) o sobrar: se queda como cierre mejor con el pulso.
    // También se mira si los golpes caen en la cuadrícula: si caen, está bien cortado, y la velocidad sale del largo, exacta.
    const sale = quieto > .012 ? Math.max(0, quieto - .003) : 0, lejos = (d, p = e) => { const v = name.bpm || p?.bpm; if (!v) return 0; const q = Math.log2(d * v / 240); return Math.abs(q - Math.round(q)); }, golpes = ataques([ch, two], buf.sampleRate).map((v) => v / buf.sampleRate).filter((t) => t >= sale), todo = cierra(golpes, 0, buf.duration), sin = sale ? cierra(golpes, sale, buf.duration - sale) : 0, cuadra = !name.bpm && Math.max(todo, sin) > .8; let desde0 = 0;
    if (cuadra) { if (sin > todo + .05) desde0 = sale; } else if (sale) { const otro = await pulso(gira(await plano(sale))); if ((name.bpm || otro) && (lejos(buf.duration) > lejos(buf.duration - sale, otro) + .004 || !(name.bpm || e))) { desde0 = sale; e = otro || e; } }
    const dur = buf.duration - desde0; let oido = e && { bpm: e.bpm, uno: 0 };
    if (oido && !name.bpm && !cuadra && lejos(dur) > .05) { const solo = dur > 6.5 ? await pulso(await plano(desde0)) : null; if (solo) oido = { bpm: solo.bpm, uno: solo.beats[solo.first], firme: solo.steady }; } // no cierra: se oye de corrido, por si es una grabación suelta
    const tonal = Math.max(notoso(x, 11025), firme(x, 11025)), tipo = name.ritmo || (!name.clave && tonal < NOTAS) ? 'ritmo' : 'notas', M = medir(dur, name.bpm, oido, song, cuadra), k = name.clave || (tipo === 'notas' && e?.key ? { root: e.key.pc ?? e.key.root, minor: !!e.key.minor } : null), como = k && !name.clave && modo(x, 11025, k.root); if (k && !name.clave) k.minor = como ? como === 'menor' : como === null && clave() ? Math.abs(near(hermana(clave()) - k.root - 3)) < Math.abs(near(hermana(clave()) - k.root)) : k.minor;
    const id = 'loop' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); if (!await T().keepAudio(id, file)) throw { says: 'No hay espacio en este equipo para guardarlo.' }; const r0 = Math.round((desde0 + M.desde) * buf.sampleRate);
    return { ...cleanOne({ audio: id, nombre: file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim(), desde: desde0 + M.desde, largo: M.largo, bars: M.bars, tipo, clave: k, tono: 'clave', forma: dibujo(ch.subarray(r0, r0 + Math.round(M.largo * buf.sampleRate))) }), seguro: !!M.seguro };
  }
  const NOTAS = .46;
  // ── Oír uno solo ── Con la canción parada: a su velocidad y con los acordes de esa parte. tiempos: los de songExport.steps(). Devuelve cómo pararlo.
  function suelto(l, tiempos, bpm, fin) {
    const c = ctx(), out = c.createGain(), bus = root.__studio936MasterBus || c.destination, six = 15 / bpm, mem = {}, total = Math.max(4, compases(l)) * 16, chords = tiempos.length ? tiempos.map((s) => s.chord) : ['C']; let at = 0, t0 = 0, off = false, timer = 0; out.gain.value = .8; out.connect(bus); c.resume();
    const para = () => { if (off) return; off = true; clearInterval(timer); out.gain.setTargetAtTime(0, c.currentTime, .03); setTimeout(() => out.disconnect(), 400); fin?.(); };
    const pon = () => { while (!off && at < total && t0 + at * six < c.currentTime + .35) { const b = Math.floor(at / 4) % chords.length, name = chords[b]; let left = 4 - at % 4, since = at % 4; for (let k = 1; k < 16 && chords[(b + k) % chords.length] === name; k++) left += 4; for (let k = 1; k < 16 && at >= k * 4 && chords[(b - k + chords.length) % chords.length] === name; k++) since += 4; paso(l, { c, dest: out, room: out, at, step: at % 16, when: t0 + at * six, six, bpm, chord: O().chord(name), left, since, late: 0, groove: 1, mem }); at++; } if (at >= total && c.currentTime > t0 + total * six + .3) para(); };
    lista([l], bpm, [...new Set(chords.filter(Boolean))]).then((lost) => { if (off) return; if (lost) return para(); t0 = c.currentTime + .05; pon(); timer = setInterval(pon, 60); }); return para;
  }

  // ── Mis loops ── Los que la persona trajo, para todas sus canciones. Suben a su nube (js/respaldo.js).
  const LIB = 's936_loops_mios_v1', libreria = { lista() { try { const l = JSON.parse(localStorage.getItem(LIB)); return (Array.isArray(l) ? l : []).filter((x) => esAudio(x?.audio)).map((x) => cleanOne({ ...x, id: x.audio, partes: {} })); } catch (_) { return []; } }, guarda(x) { const y = cleanOne({ ...x, id: x.audio, partes: {}, vol: 1, mute: 0 }), l = libreria.lista(), i = l.findIndex((q) => q.audio === y.audio); if (i < 0) l.push(y); else l[i] = y; localStorage.setItem(LIB, JSON.stringify(l)); root.Studio936Respaldo?.soon(); }, quita(audio) { localStorage.setItem(LIB, JSON.stringify(libreria.lista().filter((x) => x.audio !== audio))); root.Studio936Respaldo?.gone('loop', audio); } };
  // Los audios que nombra una canción (un proyecto guardado): para la nube y para el archivo .s936.
  const audiosDe = (p) => (Array.isArray(p?.orquesta?.loops) ? p.orquesta.loops : []).map((l) => l?.audio).filter(esAudio);

  // ── La puerta de la pantalla ──
  const V = '?v=1'; let loading = null, isOpen = false, back = null;
  const load = () => loading || (loading = new Promise((ok, no) => { const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'loops/loops.css' + V; js.src = 'loops/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css); }));
  async function open() { if (isOpen) return; isOpen = true; back = document.activeElement; try { await load(); if (isOpen) root.Studio936LoopsApp.open(); } catch (_) { isOpen = false; T()?.say?.('No pude abrir esta parte. Revisa el internet y prueba otra vez.'); } }
  function close() { if (!isOpen) return; isOpen = false; root.Studio936LoopsApp?.close(); if (back?.isConnected) back.focus({ preventScroll: true }); back = null; }
  function button() { const b = document.createElement('button'); b.type = 'button'; b.className = 's936-ch-export s936-ch-loops'; b.title = 'Loops: ritmos, bajos y melodías que se ajustan solos a la canción'; b.setAttribute('aria-label', 'Loops'); b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3l3 3-3 3M4 11V9a3 3 0 013-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 01-3 3H4"/></svg><span>Loops</span>'; b.onclick = () => open(); return b; }
  root.Studio936Loops = Object.assign({ base, haz, version, lista, paso, suelto, trae, clave, libreria, audiosDe, falta: (id) => faltan.has(id), open, close, button, isOpen: () => isOpen }, CUENTAS);
})(typeof window !== 'undefined' ? window : globalThis);
