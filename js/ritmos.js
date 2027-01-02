// Los ritmos de batería ya hechos y su lógica, sin pantalla ni sonido (pruebas/ritmos.prueba.js). Los usa el panel de batería (js/tambores.js).
// Un ritmo: { kit, bars (1, 2 o 4), swing, hits: { pieza: { paso: fuerza } }, fill, crash }. Dieciséis pasos por compás; fuerza de 0 a 1.
// Los de bambuco y pasillo cuentan de a tres: traen pasos: 12. medida() pasa un ritmo al compás de la canción.
(function (root) {
  'use strict';
  const PIECES = [['crash', 'Crash'], ['ride', 'Ride'], ['hatOpen', 'Hi-hat abierto'], ['hatClosed', 'Hi-hat'], ['tomHigh', 'Tom alto'], ['tomMid', 'Tom medio'], ['tomLow', 'Tom de piso'], ['snare', 'Redoblante'], ['aro', 'Aro'], ['kick', 'Bombo'],
    ['conga', 'Conga'], ['tumba', 'Tumba'], ['bongo', 'Bongó'], ['cowbell', 'Campana'], ['claves', 'Claves'], ['shaker', 'Maraca'], ['guiro', 'Güiro'], ['tambourine', 'Pandereta'], ['clap', 'Palmas'],
    ['congaQuemado', 'Conga quemada'], ['congaTapada', 'Conga tapada'], ['bongoBajo', 'Bongó hembra'], ['bongoTapado', 'Bongó tapado'], ['timbal', 'Timbal'], ['timbalBajo', 'Timbal bajo'], ['cascara', 'Cáscara'], ['campana', 'Campana de mano'], ['llamador', 'Llamador'], ['alegre', 'Alegre'], ['alegreQuemado', 'Alegre quemado'], ['alegreTapado', 'Alegre tapado'], ['alegreBajo', 'Alegre bajo'], ['tambora', 'Tambora'], ['tamboraPalo', 'Tambora, palo'], ['guacharaca', 'Guacharaca'], ['guacharacaCorta', 'Guacharaca corta'], ['maracon', 'Maracón'], ['cajonGrave', 'Cajón grave'], ['cajonAgudo', 'Cajón seco'], ['cajonSuave', 'Cajón suave'], ['palmaSeca', 'Palma seca'], ['palmaSorda', 'Palma sorda'],
    ['yembeBajo', 'Yembé grave'], ['yembe', 'Yembé'], ['yembePalmada', 'Yembé palmada'], ['dundun', 'Dundún'], ['sangban', 'Sangbán'], ['kenkeni', 'Kenkení'], ['hierro', 'Campana de hierro'], ['shekere', 'Shékere'], ['agogo', 'Agogó'], ['agogoBajo', 'Agogó bajo'], ['hablador', 'Tambor que habla'],
    ['cajaAbierto', 'Caja vallenata'], ['cajaQuemado', 'Caja, quemado'], ['cajaFondo', 'Caja, fondo'], ['cajaCanto', 'Caja, canto']];
  const IDS = PIECES.map((p) => p[0]), KIT = IDS.slice(0, 10), PERC = IDS.slice(10), LATIN = [...IDS.slice(19, 37), ...IDS.slice(-4)], CAJON = IDS.slice(37, 42), AFRICA = IDS.slice(42, -4);
  const KITS = [['studio', 'Acústica'], ['rock', 'Rock'], ['soft', 'Suave'], ['electronic', 'Electrónica'], ['urban', 'Urbana'], ['club', 'Club']], MACHINE = ['electronic', 'urban', 'club'];
  // Fuerzas: g fantasma, o suave, x normal, X fuerte.
  const V = { g: .24, o: .42, x: .68, X: .94 };
  const H8 = 'x.o.x.o.x.o.x.o.', H16 = 'xgogxgogxgogxgog', H4 = 'x...x...x...x...', B24 = '....X.......X...', R24 = '....x.......x...', FOUR = 'X...X...X...X...';
  // Doce pulsos (flamenco y Perú) en un compás a tresillos: tres pulsos por tiempo. Va con vaivén «shuffle».
  const P12 = (s) => s.replace(/(...)/g, '$1.');
  const BULERIA = { _swing: 'shuffle', palmaSeca: P12('x..x..x.x.x.'), palmaSorda: P12('.oo.oo.o.o.o') };
  // El libro de las manos: la percusión de los ritmos sin batería. Lo leen la banda (js/orquesta.js), la consola y los ritmos listos de aquí abajo; un arreglo se hace una sola vez.
  // siempre, verso, coro y remate (el cuarto compás). Una lista son compases distintos que se van turnando.
  const MANOS = {
    bolero: {
      siempre: { shaker: 'o.x.o.x.o.x.o.x.', bongo: 'X...o...X.......', bongoTapado: '..oo..o...oo..o.', bongoBajo: '............x...', congaTapada: 'o.....o.o.......', congaQuemado: '....o...........', tumba: '..........o.....', conga: '............x.x.' }, coro: { claves: '..o.o...o..o..o.' } },
    salsa: {
      siempre: { claves: '..x.x...x..x..x.', congaTapada: 'og.goo..og..oo..', congaQuemado: '..X.......X.....', conga: '......xX......xX', tumba: '...........X....', shaker: 'x.o.x.o.x.o.x.o.', guiro: 'x.......x.......' },
      verso: { cascara: 'X.oX.o.Xx.o.Xo.X', bongo: 'X...o...X...o...', bongoBajo: '......x.......x.', bongoTapado: '.ggg.g.g.ggg.g.g' }, coro: { cowbell: 'x.ox.o.oX.o.Xo.o', campana: 'X...x...X...x...' }, remate: { timbalBajo: '..........x.....', timbal: '...........xxxXX' } },
    cumbia: {
      siempre: { llamador: '..X...X...X...X.', guacharaca: 'X...x...X...x...', guacharacaCorta: '..xo..xo..xo..xo', maracon: '..X...x...X...x.', tamboraPalo: 'x.oxx.oxx.ox....',
        tambora: ['............x.X.', '....o.x.....x.X.', '............x.X.', '........o...x.X.'] },
      verso: { alegreQuemado: ['X...x...X...x...', 'X...x...X.......', 'X...x...X...x...', 'X...x...x..x....'], alegre: ['..oX..oX..oX..x.', '..oX..oX..xx.oX.', '..oX..oX..oX..xx', '..oX..oX.....xX.'], alegreTapado: ['.g...g...g...g..', '.g...g...g..g..g', '.g...g...g...g..', '.g...g...g..g...'], alegreBajo: ['...............o', '............x...', '................', '..........x....o'] },
      coro: { alegreQuemado: ['X...X...X...X...', 'X...x...X..X..x.', 'X...X...X...X...', 'X..X..X.x...X...'], alegre: ['..xX..xX..xX..xX', '..xX.oxX..x..x.X', '..xX..xX.oxX..xX', '.ox.ox.x..xX.oxX'], alegreTapado: ['.g...g...g...g..', '.g..g....g..g...', '.g...g...g...g..', 'g...g........g..'], alegreBajo: ['................', '............o...', '...............o', '..........x.....'], tambora: ['............x.X.', '....x.x.....x.X.', '......o.....x.X.', '....x.x...o.x.XX'] },
      remate: { alegreQuemado: 'X..X..X..X..XX..', alegre: '.oX.oX.oX.xX..XX', alegreTapado: '', alegreBajo: '' } },
    // Afro house: el acompañamiento del Djolé (África occidental) sobre el bombo de la pista. El kenkení va a contratiempo, el sangbán en el dos y el cuatro, y el dundún deja libre el uno, que es del bombo.
    // La campana es el patrón de siempre en dieciséis pulsos; el agogó agrupa de a tres contra el cuatro: eso es lo que hace bailar.
    afrohouse: {
      siempre: { shekere: 'o.x.o.X.o.x.o.X.', kenkeni: '..ox..ox..ox..ox', yembeBajo: 'x...o...x...o...', yembe: '..xo......xo....', yembePalmada: '......xo......xo' },
      verso: { hierro: 'o..o..og..o.o..o', dundun: ['........x.x.....', '........x.x...o.'] },
      coro: { hierro: 'x..x..xo..x.x..x', dundun: ['......o.X.x.....', '......o.X.x...x.'], sangban: ['....x.......x...', '....x.......x..x'], agogo: 'x.....x.....x...', agogoBajo: '...x.....x......', yembe: ['..xo......xo....', '..xoo.....xoxoxo'] },
      remate: { yembeBajo: 'X...x...X.......', yembe: '..xox.xo..xoxoxX', yembePalmada: 'X..X..X...X...X.', hablador: '........X...x...' } },
    // Vallenato. La guacharaca del paseo no para: baja en el tiempo, sube y baja en las dos últimas semicorcheas. En el paseo la caja va en corcheas y descansa en la última: canteo, fondeo, dos quemados, canteo y dos quemados (Universidad Pedagógica Nacional).
    vallenato: {
      siempre: { guacharaca: 'X...x...X...x...', guacharacaCorta: '..ox..ox..ox..ox' },
      verso: { cajaCanto: 'X.......X.......', cajaFondo: '..x.............', cajaQuemado: ['....x.x...x.x...', '....x.x...x.x...', '....x.x...x.x...', '....x.x...x.....'], cajaAbierto: ['................', '................', '................', '............X.o.'] },
      coro: { cajaCanto: 'X.......X.......', cajaFondo: '..X.............', cajaQuemado: '....X.x...X.x...', cajaAbierto: ['............x...', '............X.x.'], conga: '............x.x.', congaTapada: 'o.o...o.o.o.....', campana: 'x.......x.......' },
      remate: { cajaAbierto: '......x.x.xxX.X.', cajaQuemado: 'X...x........x..' } },
    // Son vallenato: más lento. El fondeo cae después del dos, y cada dos compases también en el cuatro; los quemados contestan al final del primero (transcripción de Bermúdez). En el coro la caja abre en los tiempos flojos.
    sonv: {
      siempre: { guacharaca: 'X.......X.......', guacharacaCorta: '....x.o.....x.o.', cajaFondo: ['......X.........', '......X.....X...'] },
      verso: { cajaQuemado: ['..........oox.x.', '................'], cajaCanto: 'o.......o.......' },
      coro: { cajaQuemado: ['..........xxX.x.', '..........o...x.'], cajaCanto: 'x.......x.......', cajaAbierto: ['....X...........', '....X.......X...'], conga: '............x.x.', campana: 'x.......x.......' },
      remate: { cajaAbierto: '....x.x...xxX.X.' } },
    // Bachata: en el verso (derecho) el bongó y la güira llevan las ocho corcheas, agudo en el uno y el tres y grave en el cuatro. En el coro (majao) la güira solo raya los cuatro tiempos.
    bachata: {
      siempre: { bongoBajo: ['............X...', '............X...', '............X...', '............X.o.'] },
      verso: { bongo: 'X...o...X.......', bongoTapado: '..o...o...o...o.', guacharaca: 'x...x...x...x...', guacharacaCorta: '..x...x...x...x.' },
      coro: { bongo: ['X...X...X.......', 'X...X...X.....x.'], bongoTapado: '..g...g...g.....', guacharaca: 'X...X...X...X...', conga: '............o.x.' },
      remate: { bongo: 'X...x...X.x...xx' } },
    // El afrobeats de Nigeria: la batería lleva el bombo y el aro; aquí, lo que la rodea. El shékere pesa en el «y» del dos y del cuatro, y el tambor que habla solo contesta al final.
    afrobeats: {
      siempre: { shekere: 'o.g.o.X.o.g.o.X.', yembeBajo: '........x.......', yembe: ['......o.......oo', '...o..o.......ox'] },
      verso: {}, coro: { agogo: 'x.......x.......', agogoBajo: '......x.......x.', yembePalmada: '....o.......x...', yembe: ['..o...xo......xx', '..o...xo..o..xox'] },
      remate: { hablador: '..........x..X..' } },
    // Doce semicorcheas. Merengue vallenato, en 6/8: la guacharaca acentúa la primera y la tercera corchea; la caja fondea en la primera y contesta en la tercera y la quinta; cada dos compases parte la segunda mitad en dos golpes iguales (transcripción de Bermúdez).
    merenguev: {
      siempre: { guacharaca: 'X...x.......', guacharacaCorta: '..o...x.o.x.' },
      verso: { cajaFondo: 'X...........', cajaQuemado: ['....x...x...', '..x.x.x..x..'], cajaCanto: ['......o...o.', '............'] },
      coro: { cajaFondo: 'X...........', cajaQuemado: ['....X.......', '..x.X.x..x..'], cajaCanto: ['..o...o...o.', '............'], cajaAbierto: ['........X...', '............'], conga: '........x.x.', campana: 'x.....x.....' }, remate: { cajaAbierto: '....x.x.X.xX' } },
    // Corrido tumbado, en 3/4: no lleva batería. Un cajón suave marca el dos y el tres, detrás de las guitarras.
    tumbado: { siempre: { cajonGrave: 'o...........', cajonSuave: '..g.x.g.x.g.' }, coro: { cajonGrave: 'x.........o.', cajonAgudo: '....o...o...' }, remate: { cajonAgudo: '....o...x.x.' } },
    // Bambuco, en 6/8: el chucho marca los dos pulsos y la tambora calla el uno y entra con el bajo, en la tercera y la quinta corchea.
    bambuco: {
      siempre: { maracon: 'x.o.o.x.o.o.', tambora: ['....x...x...', '....x...x.o.'], tamboraPalo: 'o.....o.....' },
      coro: { tambora: ['....X...x...', '....X...x.x.'], tamboraPalo: 'x.o...x...o.', guacharaca: 'x.....x.....', guacharacaCorta: '..o.x...o.x.' }, remate: { tambora: '....X.x.X.xx' } },
    // Pasillo lento: el chucho, con la tambora en el uno, más firme cuando llega el coro.
    pasillolento: { siempre: { maracon: 'x...o.o.o...', tambora: 'o...........' }, coro: { maracon: 'X...x.o.x.o.', tambora: 'x...........' }, remate: {} },
    // Pasillo fiestero, en 3/4: la tambora cae en el uno y el resto contesta en el «y» del dos y en el tres.
    pasillo: {
      siempre: { maracon: 'x...o.o.x...', tambora: 'x...........', tamboraPalo: '......o.x...' },
      coro: { tambora: ['X...........', 'X.........o.'], tamboraPalo: '....o.x.x...', guacharaca: 'x.......x...', guacharacaCorta: '..o.o.x...o.' }, remate: { tambora: 'X.....x.X.x.' } }
  };
  const DOCE = { bambuco: 1, pasillo: 1, pasillolento: 1, merenguev: 1, tumbado: 1 };
  const linea = (l, bar) => (Array.isArray(l) ? l[bar % l.length] : l), juntas = (id, big, bar) => ({ ...MANOS[id].siempre, ...(big ? MANOS[id].coro : MANOS[id].verso), ...(bar % 4 === 3 ? MANOS[id].remate : null) });
  // Lo que suena en un paso: [[pieza, fuerza]].
  const manos = (id, big, bar, s) => Object.entries(juntas(id, big, bar)).map(([lane, l]) => [lane, V[linea(l, bar)[s]]]).filter((x) => x[1]);
  // Lo mismo, escrito como ritmo listo de uno, dos o cuatro compases.
  const listo = (id, big, bars) => { const all = Array.from({ length: bars }, (_, b) => juntas(id, big, b)), o = {}; all.forEach((x) => Object.keys(x).forEach((lane) => { o[lane] = all.map((y, b) => (linea(y[lane] || '', b) || '').padEnd(DOCE[id] ? 12 : 16, '.')).join(''); })); return o; };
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
      Suave: { claves: '..x.x...x..x..x.', conga: '......xx......xx', congaTapada: 'og.goo..og..oo..', shaker: 'x.o.x.o.x.o.x.o.', bongo: 'x...o...x...o...', bongoTapado: '.ggg.ggg.ggg.ggg' },
      Normal: listo('salsa', false, 1),
      Bongó: { claves: '..x.x...x..x..x.', bongo: 'X...x...X...x...X...x...X.xxx.x.', bongoBajo: '......X.......X.......X........X', bongoTapado: '.ooo.o.o.ooo.o.o.ooo.o.o.o...o..', shaker: 'x.o.x.o.x.o.x.o.' },
      Montuno: listo('salsa', true, 1) }],
    ['cumbia', 'Cumbia', { kit: 'studio' }, {
      Suave: { llamador: '..x...x...x...x.', guacharaca: 'x...x...x...x...', guacharacaCorta: '..xo..xo..xo..xo', maracon: '..x...x...x...x.' },
      Normal: listo('cumbia', false, 4),
      Revuelo: listo('cumbia', true, 4) }],
    ['bolero', 'Bolero', { kit: 'soft' }, {
      Suave: { bongo: 'x...o...x...o...', bongoTapado: '.ggg.ggg.ggg.ggg', shaker: 'o.x.o.x.o.x.o.x.' },
      Normal: listo('bolero', false, 1),
      Bongó: { shaker: 'x.o.x.o.x.o.x.o.', claves: 'x.....x.....x...', bongo: 'X...x...X...x...', bongoBajo: '......X.......X.', bongoTapado: '.gog.g.g.gog.g.g' },
      Repicado: { shaker: 'x.o.x.o.x.o.x.o.', bongo: 'X...x...X...x...X...x...X.xxxx.x', bongoBajo: '......X.......X.......X.......X.', bongoTapado: '.gog.g.g.gog.g.g.gog.g.g........', conga: '............x.x.', congaQuemado: '....o...........' } }],
    ['bachata', 'Bachata', { kit: 'studio' }, {
      Derecho: { bongo: 'X...x...x.......', bongoTapado: '..o...o...o.....', bongoBajo: '............X...', guacharaca: 'x.......x.......', guacharacaCorta: '..o.x.o...o.x.ox', kick: 'x.......x...x...' },
      Majao: { bongo: 'X.x.X.x.X.x.....', bongoBajo: '............X.x.', guacharaca: 'X...X...X...X...', guacharacaCorta: '..x...x...x...xx', kick: 'X.......X...x...' },
      Mambo: { bongo: 'X.xxX.xxX.xx...x', bongoBajo: '............X.X.', campana: 'X...X...X...X...', guacharaca: 'X...X...X...X...', guacharacaCorta: '..xx..xx..xx..xx', kick: 'X.......X...x...' } }],
    ['merengue', 'Merengue', { kit: 'studio' }, {
      Suave: { guacharaca: 'x...x...x...x...', guacharacaCorta: '..oo..oo..oo..oo', tamboraPalo: 'x...x...x.......', tambora: '............x.x.' },
      Derecho: { guacharaca: 'X...X...X...X...', guacharacaCorta: '..xx..xx..xx..xx', tamboraPalo: 'x..xx..xx.......', tambora: '..........o.X.XX', conga: '......xx......xx', kick: 'x...x...x...x...' },
      Mambo: { guacharaca: 'X...X...X...X...', guacharacaCorta: '..xx..xx..xx..xx', tamboraPalo: 'x..xx..xx..x....', tambora: '......X.....X.XX', conga: '..xx..xx..xx..xx', campana: 'X...X...X...X...', kick: FOUR } }],
    ['chacha', 'Chachachá', { kit: 'studio' }, {
      Suave: { guiro: 'x...o.o.x...o.o.', shaker: 'x.o.x.o.x.o.x.o.', congaTapada: 'o.o...o.o.o.....', congaQuemado: '....x...........', conga: '............x.x.' },
      Normal: { cowbell: 'X...X...X...X...', guiro: 'X...x.x.X...x.x.', congaTapada: 'o.o...o.o.o.....', congaQuemado: '....X...........', conga: '............X.X.', bongo: 'x...o...x...o...', bongoBajo: '......x.......x.' },
      Fuerte: { campana: 'X...X...X...X...', guiro: 'X...x.x.X...x.x.', congaTapada: 'o.o...o.o.o.....', congaQuemado: '....X...........', conga: '............X.X.', timbal: '..............................xx', kick: 'x.......x.......', cascara: 'x.x.x.x.x.x.x.x.' } }],
    ['flamenco', 'Flamenco', { kit: 'studio' }, {
      Rumba: { cajonGrave: 'X.......X.....x.', cajonAgudo: '...x..X....x..X.', cajonSuave: '.go.og.o.go.og.o', palmaSorda: '..o...o...o...o.' },
      Tangos: { cajonGrave: 'X.....x...x.....', cajonAgudo: '....X...x...X...', cajonSuave: '..o..o.o.o.o..og', palmaSeca: '....x...x...x...', palmaSorda: '..o...o...o...o.' },
      Bulería: { ...BULERIA, cajonGrave: P12('X......x....'), cajonAgudo: P12('...X..X.X.X.'), cajonSuave: P12('.go.go...o.o') },
      Remate: { ...BULERIA, cajonGrave: P12('X......x....X..x..x.....'), cajonAgudo: P12('...X..X.X.X....X.xX.XxX.'), cajonSuave: P12('.go.go...o.o.go.o..o...x') } }],
    ['peru', 'Afroperú', { kit: 'studio', swing: 'shuffle' }, {
      Festejo: { cajonGrave: P12('X....xX.....'), cajonAgudo: P12('..x.X...x.X.'), cajonSuave: P12('.o.o.....o.o'), cowbell: P12('x..x..x..x..'), palmaSeca: P12('...x.....x..') },
      Landó: { cajonGrave: P12('X......x....'), cajonAgudo: P12('....x.....X.'), cajonSuave: P12('..o..go.o..o'), cowbell: P12('x.o.x.x.o.x.'), palmaSorda: P12('...o.....o..') } }],
    ['reggae', 'Reggae', { kit: 'studio', swing: 'swing' }, {
      Suave: { kick: '........x.......', aro: '........x.......', hatClosed: '..x...x...x...x.' },
      Normal: { kick: '........X.......', snare: '........X.......', hatClosed: 'o.x.o.x.o.x.o.xg' },
      Fuerte: { kick: FOUR, snare: '........X......x', hatClosed: 'o.xgo.xgo.xgo.x.', hatOpen: '..............x.', cowbell: '......o.......o.' } }],
    ['rnb', 'R&B', { kit: 'studio', swing: 'swing' }, {
      Suave: { kick: 'x......x..x.....', aro: R24, hatClosed: H8 },
      Normal: { kick: 'X..x...x..X....x', snare: '....X..g....X...', hatClosed: 'xgo.xgo.xgo.xgo.' },
      Fuerte: { kick: 'X..x...x..X....xX.x....X..X.....', snare: '....X..g.g..X.......X..g....X.gg', hatClosed: H16, clap: B24 } }],
    ['house', 'House', { kit: 'club' }, {
      Suave: { kick: 'x...x...x...x...', hatOpen: '..o...o...o...o.', shaker: H16 },
      Normal: { kick: FOUR, clap: B24, hatOpen: '..x...x...x...x.', hatClosed: H16 },
      Fuerte: { kick: FOUR, clap: '....X.......X..x', hatOpen: '..X...X...X...X.', hatClosed: H16, conga: '...x..x....x..x.', tambourine: H8 } }],
    ['techno', 'Techno', { kit: 'club' }, {
      Normal: { kick: FOUR, hatClosed: 'gogogogogogogogo', hatOpen: '..x...x...x...x.' },
      Fuerte: { kick: 'X...X...X...X..x', clap: B24, hatClosed: H16, hatOpen: '..X...X...X...X.', tomLow: '...x..x....x..x.' } }],
    ['dembow', 'Reguetón', { kit: 'urban' }, {
      Suave: { kick: 'x...x...x...x...', aro: '...x..x....x..x.', shaker: H8 },
      Normal: { kick: FOUR, snare: '...X..X....X..X.', hatClosed: H8 },
      Fuerte: { kick: FOUR, snare: '...X..X....X..X.', clap: '...x..x....x..x.', hatClosed: H16, tomLow: '..............xx' } }],
    // Norteña: el contrabajo cae en cada tiempo y la tarola contesta en medio, como en la polca. El verso va al aro para dejar cantar.
    ['nortena', 'Norteña', { kit: 'studio' }, {
      Suave: { kick: 'x...x...x...x...', aro: '..x...x...x...x.' },
      Normal: { kick: 'X...x...X...x...X...x...X...x...', aro: '..x...x...x...x...x...x...x.....', snare: '.............................oox', hatClosed: 'o.x.o.x.o.x.o.x.' },
      Fuerte: { kick: FOUR, snare: '..X...X...X...Xg..X...X...X..oxX', hatClosed: 'x.x.x.x.x.x.x.x.', hatOpen: '..............o.' } }],
    // Despecho: bombo y respuesta, sin afán, como una ranchera derecha. En el coro entra el platillo.
    ['despecho', 'Despecho', { kit: 'studio' }, {
      Suave: { kick: 'x.......x.......', aro: R24, hatClosed: 'o...o...o...o...' },
      Normal: { kick: 'X.......X.......', aro: '....x.......x.o.', hatClosed: 'x.o.x.o.x.o.x.o.' },
      Fuerte: { kick: 'X.......X.....o.X.......X...o...', snare: '....X.......X.......X.......X.x.', ride: 'x.o.x.o.x.o.x.o.' } }],
    // Bambuco y pasillo: no llevan batería, sino chucho, tambora y guacharaca, suaves.
    ['bambuco', 'Bambuco', { kit: 'soft', pasos: 12 }, {
      Suave: { maracon: 'x.o.o.x.o.o.', tambora: '....o...o...' },
      Normal: listo('bambuco', false, 2),
      Fiesta: listo('bambuco', true, 4) }],
    ['pasillolento', 'Pasillo lento', { kit: 'soft', pasos: 12 }, {
      Suave: { maracon: 'x...o.g.o...x...o.g.o...', tambora: 'o...........o...........' },
      Normal: listo('pasillolento', false, 2),
      Fuerte: listo('pasillolento', true, 2) }],
    ['pasillo', 'Pasillo fiestero', { kit: 'soft', pasos: 12 }, {
      Suave: { maracon: 'x...o.o.x...', tambora: 'o.......g...' },
      Normal: listo('pasillo', false, 1),
      Fiesta: listo('pasillo', true, 4) }],
    ['vallenato', 'Paseo vallenato', { kit: 'soft' }, {
      Suave: { guacharaca: 'x.......x.......', guacharacaCorta: '....o.o.....o.o.', cajaQuemado: 'x...............', cajaAbierto: '..........o.x...' },
      Normal: listo('vallenato', false, 4),
      Parranda: listo('vallenato', true, 4) }],
    ['merenguev', 'Merengue vallenato', { kit: 'soft', pasos: 12 }, {
      Suave: { guacharaca: 'x...o.......', guacharacaCorta: '..o...o.o.o.', cajaQuemado: 'x...........', cajaAbierto: '........x...' },
      Normal: listo('merenguev', false, 4),
      Parranda: listo('merenguev', true, 4) }],
    ['sonv', 'Son vallenato', { kit: 'soft' }, {
      Suave: { guacharaca: 'x.......x.......', guacharacaCorta: '....o.o.....o.o.', cajaQuemado: 'x...............', cajaFondo: '....x.......x...' },
      Normal: listo('sonv', false, 4),
      Parranda: listo('sonv', true, 4) }],
    ['tumbado', 'Corrido tumbado', { kit: 'soft', pasos: 12 }, {
      Suave: { cajonGrave: 'o...........', cajonSuave: '..g.x.g.x.g.' },
      Normal: { cajonGrave: 'x.........o.', cajonAgudo: '....o...o...', cajonSuave: '..g...g...g.' },
      Fuerte: listo('tumbado', true, 4) }],
    ['trap', 'Trap', { kit: 'urban' }, {
      Suave: { kick: 'X.........x.....', snare: '........X.......', hatClosed: H8 },
      Normal: { kick: 'X.....x...X.....X..x......x.....', snare: '........X...............X.......', hatClosed: 'x.o.x.o.x.o.xooox.o.xoo.x.o.xoxo', clap: '........x...............x.......' } }],
    ['afro', 'Afrobeats', { kit: 'club' }, {
      Suave: { kick: 'x.........x.....', aro: '...x..x....x..x.', shaker: 'o.g.o.g.o.g.o.g.', shekere: '......o.......o.' },
      Normal: { kick: 'X.........X...X.X.....x...X.....', aro: '...x..x....x..x.', snare: '............o...', hatClosed: 'o.g.o.x.o.g.o.x.', ...listo('afrobeats', false, 2) },
      Fuerte: { kick: 'X.....x...X...X.X.....x...X..x..', aro: 'x..x..x...x..x..', clap: '....o.......x...', hatClosed: 'xgogxgogxgogxgog', hatOpen: '..............o.', ...listo('afrobeats', true, 4) } }],
    ['afrohouse', 'Afro house', { kit: 'club' }, {
      Suave: { kick: 'x...x...x...x...', shekere: 'o.x.o.x.o.x.o.x.', kenkeni: '..oo..oo..oo..oo', yembeBajo: 'o.......o.......', yembe: '..oo......oo....', hierro: 'o..o..og..o.o..o' },
      Normal: { kick: FOUR, hatOpen: '..o...o...o...o.', ...listo('afrohouse', false, 4) },
      Fuerte: { kick: FOUR, hatOpen: '..x...x...x...x.', clap: '....o.......o...', ...listo('afrohouse', true, 4) } }],
    ['afrobeat70', 'Afrobeat (70)', { kit: 'soft' }, {
      Normal: { kick: 'X.....x.x..x....', snare: '....x..x....x..x', hatClosed: H8, hatOpen: '......x.......x.', shaker: H16, conga: '..x..xx...x..xx.' },
      Fuerte: { kick: 'X..x..x.x..x..x.', snare: '....X..x..x.X..x', hatClosed: H16, shaker: H16, conga: '..x..xx...x..xx.', tumba: 'x.......x.......', claves: 'x..x...x..x.x...' } }],
    ['highlife', 'Highlife', { kit: 'soft' }, {
      Normal: { kick: 'x.......x.......', aro: 'x..x..x...x.x...', shaker: H16, conga: '..x...xx..x...xx', cowbell: 'x.x.x.xx.x.x.x.x' },
      Fuerte: { kick: 'X.....x.X.....x.', snare: B24, shaker: H16, conga: '..x...xx..x...xx', tumba: 'x...x...x...x...', cowbell: 'X.x.x.xX.x.x.x.x' } }],
    ['soukous', 'Soukous', { kit: 'studio' }, {
      Normal: { kick: FOUR, snare: '...x..x...x.x...', hatClosed: H16, shaker: H16 },
      Fuerte: { kick: FOUR, snare: 'x..x..x...x.xx.x', hatOpen: '..x...x...x...x.', shaker: H16, conga: 'x.xxx.xxx.xxx.xx', tomHigh: '..............xx' } }],
    ['djembe', 'Yembé', { kit: 'studio', swing: 'shuffle' }, {
      Doce: { hierro: P12('X.x.xx.x.x.x'), yembeBajo: P12('X.....X.....'), yembe: P12('..xx....xx..'), yembePalmada: P12('.x...X.x...X'), sangban: P12('x..x.xx..x.x'), shekere: P12('x.ox.ox.ox.o') },
      Fiesta: { hierro: P12('X.x.xx.x.x.x'), kick: P12('X.....X..x..'), yembeBajo: P12('X..x..X..x..'), yembe: P12('.xx.x..xx.x.'), yembePalmada: P12('.....X.....X'), sangban: P12('x.xx.xx.xx.x'), shekere: P12('xoxxoxxoxxox'), clap: P12('x..x..x..x..') } }],
    ['dnb', 'Drum & bass', { kit: 'electronic' }, {
      Normal: { kick: 'X.........X.....', snare: '....X..g.g..X..g', hatClosed: H8 },
      Fuerte: { kick: 'X.X.......X.....X.X....X..X.....', snare: '....X..g.g..X..g....X..g.g..X.xg', ride: H8, hatClosed: H16 } }],
    ['metal', 'Heavy metal', { kit: 'rock' }, {
      Suave: { kick: 'X.......X.x.....', snare: B24, hatClosed: H8 },
      Normal: { kick: 'X.xxX.xxX.xxX.xx', snare: B24, hatOpen: 'x...x...x...x...' },
      Fuerte: { kick: 'XxxxXxxxXxxxXxxx', snare: '....X.......X.......X.......X.xx', ride: 'X...X...X...X...' },
      Cabalgata: { kick: 'X.xxX.xxX.xxX.xx', snare: '..x...x...x...x.', hatClosed: H4 } }],
    ['trance', 'Trance', { kit: 'club' }, {
      Suave: { kick: 'x...x...x...x...', hatOpen: '..o...o...o...o.', shaker: H16 },
      Normal: { kick: FOUR, clap: B24, hatOpen: '..X...X...X...X.', hatClosed: 'xgogxgogxgogxgog' },
      Fuerte: { kick: FOUR + FOUR + FOUR + 'X...X...X...X.x.', clap: B24, hatOpen: '..X...X...X...X.', hatClosed: H16, ride: H4, tambourine: '..o...o...o...o.' } }],
    ['eurotrance', 'Eurotrance', { kit: 'club' }, {
      Suave: { kick: 'x...x...x...x...', hatOpen: '..o...o...o...o.', clap: '....o.......o...' },
      Normal: { kick: FOUR, snare: 'g...o...g...o...', clap: B24, hatOpen: '..X...X...X...X.' },
      Fuerte: { kick: FOUR, clap: B24, snare: '....x.......x...............x..x....x.......x.......x.....x.x.xx', hatOpen: '..X...X...X...X.', hatClosed: 'x.gxx.gxx.gxx.gx', tambourine: H8 } }],
    ['electro', 'Electro', { kit: 'urban' }, {
      Suave: { kick: 'x.....x...x.....', clap: R24, hatClosed: H8 },
      Normal: { kick: 'X.....X...X.....X..X..X...X.....', snare: B24, clap: B24, hatClosed: H16, cowbell: '..............x.' },
      Fuerte: { kick: 'X..X..X...X..x..X..X..X..XX..x..', snare: '....X.......X..x....X.......X.xx', clap: B24, hatClosed: H16, hatOpen: '..x.......x.....', cowbell: 'x..x..x...x..x..', tomLow: '.............x.x' } }],
    ['deephouse', 'Deep house', { kit: 'club' }, {
      Suave: { kick: 'x...x...x...x...', shaker: H16, aro: '...o..o....o..o.' },
      Normal: { kick: 'X...X...X...X...', clap: R24, hatOpen: '..o...o...o...o.', shaker: H16, conga: '.......o......x.' },
      Fuerte: { kick: 'X...X...X...X..o', clap: B24, hatOpen: '..x...x...x...x.', shaker: H16, conga: '...o..x....o..xo', aro: '...x..x....x..x.' } }],
    ['hiphop', 'Hip hop', { kit: 'studio', swing: 'swing' }, {
      Normal: { kick: 'X......x..X.....', snare: B24, hatClosed: H8 },
      Perezoso: { kick: 'X..x......X....xX.....x...X.....', snare: B24, aro: '...............o', hatClosed: 'x.ogx.o.x.ogx.oo' },
      Duro: { kick: 'X.X....X..X..x..', snare: B24, clap: R24, hatClosed: H8, hatOpen: '..............x.' } }],
    ['disco', 'Disco (70)', { kit: 'studio' }, {
      Suave: { kick: 'x...x...x...x...', hatOpen: '..x...x...x...x.', aro: R24 },
      Normal: { kick: FOUR, snare: B24, hatClosed: 'x.gox.gox.gox.go', hatOpen: '..X...X...X...X.' },
      Fuerte: { kick: FOUR, snare: '....X.......X..x....X..x....X.xx', clap: R24, hatClosed: 'xo.oxo.oxo.oxo.o', hatOpen: '..X...X...X...X.', conga: '...x..xx...x..xx', tambourine: H8 } }],
    ['soul70', 'Soul (70)', { kit: 'soft' }, {
      Cajita: { kick: 'x.....x.x.......', aro: '....x..x..x.x...', shaker: H16, conga: '..............xx' },
      Normal: { kick: 'X..x....x.x.....', snare: '....X..g.g..X..g', hatClosed: H8, hatOpen: '..............o.' },
      Fuerte: { kick: 'X..x..x..xx....x', snare: '....X..g.g..X.g.', hatClosed: H16, tambourine: R24, conga: '...x..x....x..xx' } }],
    ['boogie', 'Boogie funk (80)', { kit: 'club' }, {
      Suave: { kick: 'X.....x...x.....', clap: B24, hatClosed: H8 },
      Normal: { kick: 'X..x..x...x..x..', snare: B24, clap: B24, hatClosed: H16, cowbell: '..x..x....x..x..' },
      Fuerte: { kick: 'X..x..x.X.x..x..', snare: B24, clap: '....X..x....X...', hatClosed: H16, hatOpen: '......x.......x.', cowbell: 'x..x..x...x.x...', tomLow: '.............x.x' } }],
    ['synthpop', 'Synthpop (80)', { kit: 'club' }, {
      Suave: { kick: 'x.......x.x.....', snare: R24, hatClosed: H8 },
      Normal: { kick: 'X.....x.X.x.....', snare: B24, clap: R24, hatClosed: H16 },
      Fuerte: { kick: 'X..x..x.X.x...x.', snare: B24, clap: B24, hatClosed: H16, hatOpen: '..............x.', tomHigh: '..........................xx....', tomLow: '............................xxxx' } }],
    ['italo', 'Italo disco (80)', { kit: 'club' }, {
      Normal: { kick: FOUR, snare: B24, hatClosed: H16, hatOpen: '..x...x...x...x.', cowbell: '..............x.' },
      Fuerte: { kick: FOUR, snare: B24, clap: '....X.......X.xx', hatClosed: H16, hatOpen: '..X...X...X...X.', cowbell: 'x..x..x...x..x..', tomLow: '..............................xx' } }],
    ['rap80', 'Rap (80)', { kit: 'urban' }, {
      Normal: { kick: 'X......X..X.....', snare: B24, clap: B24, hatClosed: H8 },
      Fuerte: { kick: 'X.X....X..XX....', snare: '....X.......X..x', clap: B24, hatClosed: H16, cowbell: 'x..x..x.x..x..x.', tomLow: '.............x..' } }],
    ['freestyle', 'Freestyle (80)', { kit: 'urban' }, {
      Normal: { kick: 'X.....X...x.....X..x..X...x.....', snare: B24, hatClosed: H16, cowbell: '..x..x..x..x..x.' },
      Fuerte: { kick: 'X..x..X...x..x..', snare: '....X..x.x..X..x', clap: B24, hatClosed: H16, hatOpen: '..x.......x.....', cowbell: 'x.xx.x.xx.xx.x.x', tomHigh: '..............x.' } }],
    ['newjack', 'New jack swing (80)', { kit: 'club', swing: 'shuffle' }, {
      Normal: { kick: 'X.....x..xx.....', snare: B24, clap: B24, hatClosed: 'x.ox.xo.x.ox.xo.' },
      Fuerte: { kick: 'X..x..x..xX..x..', snare: '....X..g.g..X..x', clap: B24, hatClosed: 'xxoxxxoxxxoxxxox', cowbell: '......x.......x.' } }],
    ['drill', 'Drill', { kit: 'urban' }, {
      Normal: { kick: 'X.....x.........X..x......x.....', snare: '........X.............X.........', clap: '........x.............x.........', hatClosed: 'x..x..x.x..x..x.', aro: '..............o.' },
      Fuerte: { kick: 'X.....x...x.....X..x......x..x..', snare: '........X.............X.......x.', clap: '........X.............X.........', hatClosed: 'x..x..x.x..xooo.x..x..xoo..x..xx', hatOpen: '..............x.', cowbell: '....o.....o.....' } }],
    ['amapiano', 'Amapiano', { kit: 'club' }, {
      Suave: { shaker: H16, aro: '...o..o....o..o.', tomLow: '......x.....x..x' },
      Normal: { kick: 'x...x...x...x...', shaker: H16, aro: '...x..x....x..x.', tomLow: '...x..X...x..X.x', clap: '............x...', hatOpen: '..o...o...o...o.' },
      Fiesta: { kick: FOUR, shaker: H16, aro: '...x..x....x..x.', tomLow: 'x..X..X.x.X..X.xx..X..XX..X..XXx', clap: R24, conga: '..x..x....x..x..', hatOpen: '..x...x...x...x.' } }],
    ['ukgarage', 'UK garage', { kit: 'club', swing: 'swing' }, {
      Normal: { kick: 'X.........x.....', snare: B24, hatClosed: 'xox.xoxoxox.xoxo', hatOpen: '..............x.' },
      Fuerte: { kick: 'X..x......x....xX.....x...x.....', snare: B24, clap: R24, hatClosed: 'xoxoxoxoxoxoxoxo', hatOpen: '..x...x...x...x.', aro: '.......x..x.....' } }],
    ['synthwave', 'Synthwave', { kit: 'club' }, {
      Suave: { kick: 'x.......x.......', snare: R24, hatClosed: H8 },
      Normal: { kick: FOUR, snare: B24, hatClosed: H16 },
      'Años 80': { kick: 'X...X..xX...X...', snare: B24, clap: R24, hatClosed: H8, hatOpen: '..x...x...x...x.', tomHigh: '........................x.x.....', tomLow: '............................x.xx' } }],
    ['hardstyle', 'Hardstyle', { kit: 'club' }, {
      Normal: { kick: FOUR, hatOpen: '..X...X...X...X.', clap: R24 },
      Fuerte: { kick: 'X..xX..xX..xX.xx', hatOpen: '..X...X...X...X.', clap: B24, hatClosed: H16, crash: 'x...............................' } }],
    ['dubstep', 'Dubstep', { kit: 'urban' }, {
      Suave: { kick: 'X...............', snare: '........x.......', hatClosed: H8 },
      Normal: { kick: 'X.....x.........X..x......x.....', snare: '........X...............X.......', clap: '........x...............x.......', hatClosed: 'x.o.x.ooo.x.o.oo' },
      Fuerte: { kick: 'X.....x...x..x..X..x..x...x..xx.', snare: '........X...............X.......', clap: '........X...............X.......', hatClosed: 'xooxoox.xoxoxooo', hatOpen: '..............x.', tomLow: '............x.x.' } }],
  ];
  // Los estilos de la canción que no tienen uno propio usan el más parecido.
  const NEAR = { afrobeats: 'afro', worship: 'ballad', latin: 'salsa' };
  const genreFor = (style) => { const id = NEAR[style] || style; return G.some((g) => g[0] === id) ? id : 'pop'; };
  const pasos = (p) => (p && p.pasos === 12 ? 12 : 16), doce = (n) => (n === 12 ? { pasos: 12 } : null);
  const blank = (more) => ({ kit: 'studio', bars: 1, swing: 'recto', hits: {}, fill: 0, crash: false, ...more });

  function preset(genre, variant) {
    const g = G.find((x) => x[0] === genre), lanes = g && g[3][variant]; if (!lanes) return null;
    const size = Math.max(...Object.entries(lanes).map(([k, s]) => (k === '_swing' ? 16 : s.length))), out = blank({ ...g[2], bars: size / pasos(g[2]), name: g[1] + ' · ' + variant });
    if (lanes._swing) out.swing = lanes._swing; Object.entries(lanes).forEach(([id, s]) => { if (id === '_swing') return; for (let i = 0; i < size; i++) { const v = V[s[i % s.length]]; if (v) (out.hits[id] = out.hits[id] || {})[i] = v; } });
    return out;
  }
  // Lo tocado por una persona trae además su demora (lag, en pasos: -1 a 1) y puede traer un remate (tail): los golpes del último o de los dos últimos compases de la parte.
  const cleanHits = (l, n, ok) => { const o = {}; IDS.forEach((id) => Object.entries(l && l[id] || {}).forEach(([s, v]) => { s = Number(s); if (Number.isInteger(s) && s >= 0 && s < n && Number.isFinite(v) && ok(v)) (o[id] = o[id] || {})[s] = v; })); return o; }, isLag = (v) => v && Math.abs(v) <= 1;
  function cleanTail(t, N = 16) { if (!t || typeof t !== 'object') return null; const bars = t.bars === 2 ? 2 : 1, hits = cleanHits(t.hits, bars * N, (v) => v > 0 && v <= 1); return Object.keys(hits).length ? { bars, from: Math.max(0, Math.min(bars * N - 1, Math.floor(Number(t.from) || 0))), hits, lag: cleanHits(t.lag, bars * N, isLag), name: String(t.name || '').slice(0, 60) } : null; }
  // Lo que llega guardado, o de otra versión, queda dentro de sus límites.
  function clean(p) {
    p = p && typeof p === 'object' ? p : {}; const bars = [1, 2, 4].includes(p.bars) ? p.bars : 1, N = pasos(p), out = blank({ bars, ...doce(N), kit: KITS.some((k) => k[0] === p.kit) ? p.kit : 'studio', swing: ['swing', 'shuffle'].includes(p.swing) ? p.swing : 'recto', fill: [1, 2].includes(p.fill) ? p.fill : 0, crash: p.crash === true });
    if (typeof p.name === 'string') out.name = p.name.slice(0, 40);
    IDS.forEach((id) => Object.entries(p.hits && p.hits[id] || {}).forEach(([s, v]) => { s = Number(s); if (Number.isInteger(s) && s >= 0 && s < bars * N && Number.isFinite(v) && v > 0) (out.hits[id] = out.hits[id] || {})[s] = Math.min(1, v); }));
    const lag = cleanHits(p.lag, bars * N, isLag), tail = cleanTail(p.tail, N); if (Object.keys(lag).length) out.lag = lag; if (tail) out.tail = tail;
    return out;
  }
  const count = (p) => Object.values(p.hits).reduce((n, l) => n + Object.keys(l).length, 0);
  // Más o menos compases: al alargar, se repite lo que había; al acortar, queda el comienzo.
  function resize(p, bars) {
    const N = pasos(p), was = p.bars * N, more = (all) => { const o = {}; Object.entries(all).forEach(([id, l]) => { const to = {}; for (let i = 0; i < bars * N; i++) if (l[i % was]) to[i] = l[i % was]; if (Object.keys(to).length) o[id] = to; }); return o; }, out = { ...p, bars, hits: more(p.hits) };
    if (p.lag) out.lag = more(p.lag); return out;
  }
  // El mismo ritmo en el compás de la canción. De cuatro a tres se queda con los tres primeros tiempos de cada compás; de tres a cuatro repite el último.
  function medida(p, n) {
    const was = pasos(p); n = n === 12 ? 12 : 16; if (was === n) return p; const from = (s) => (s < was ? s : s - 4);
    const turn = (all, bars) => { const o = {}; Object.entries(all || {}).forEach(([id, l]) => { const to = {}; for (let b = 0; b < bars; b++) for (let s = 0; s < n; s++) { const v = l[b * was + from(s)]; if (v) to[b * n + s] = v; } if (Object.keys(to).length) o[id] = to; }); return o; };
    const out = { ...p, hits: turn(p.hits, p.bars) }; if (n === 12) out.pasos = 12; else delete out.pasos; if (p.lag) out.lag = turn(p.lag, p.bars);
    if (p.tail) { const t = p.tail; out.tail = cleanTail({ ...t, from: Math.floor(t.from / was) * n + Math.min(n - 1, t.from % was), hits: turn(t.hits, t.bars), lag: turn(t.lag, t.bars) }, n); if (!out.tail) delete out.tail; }
    return out;
  }
  // Cuánto se atrasa un paso, en pasos.
  const late = (swing, s) => (swing === 'swing' ? (s % 2 ? .28 : 0) : swing === 'shuffle' ? [0, 1 / 3, 2 / 3, 1 / 3][s % 4] : 0);
  // El redoble con que se pasa a la parte que sigue: con lo que ya suena en ese ritmo.
  function fillAt(p, s) {
    if (pasos(p) === 12) { if (p.hits.tambora && !p.hits.kick) return s < (p.fill === 1 ? 8 : 4) ? null : s % 2 ? [] : [[s % 4 ? 'tamboraPalo' : 'tambora', .5 + .45 * s / 11]]; s += 4; } // en tres, el remate es el mismo: los últimos dos tiempos, o el último
    const up = (from) => .5 + .45 * (s - from) / (15 - from), has = (id) => !!p.hits[id];
    // Cada familia remata con lo suyo: el timbal en la salsa, el alegre en la cumbia.
    if (has('cajaAbierto')) return s < 10 ? null : [[s % 2 ? 'cajaQuemado' : s === 10 ? 'cajaFondo' : 'cajaAbierto', up(8)]];
    if (has('cajonGrave')) return s < 8 ? null : p.swing === 'shuffle' && s % 4 === 3 ? [] : [[s === 8 || s === 14 ? 'cajonGrave' : 'cajonAgudo', up(8)]];
    if (has('cascara') || has('campana')) return s < 10 ? null : [[s === 10 ? 'timbalBajo' : 'timbal', up(8)]];
    if (has('kenkeni')) return s < 12 ? null : [[s % 2 ? 'yembe' : s === 14 ? 'yembePalmada' : 'yembeBajo', up(8)]];
    if (has('llamador')) return s < 8 ? null : [[s % 3 === 2 ? 'alegreQuemado' : 'alegre', up(8)], ...(s % 4 === 2 ? [['llamador', .9]] : [])];
    if (!KIT.some((id) => id !== 'kick' && id !== 'aro' && has(id)) && PERC.some(has)) return s < 12 && p.fill === 1 ? null : [[s % 4 < 2 ? 'bongo' : 'conga', up(8)]].concat(s === 8 || s === 12 ? [['tumba', .8]] : []);
    if (MACHINE.includes(p.kit)) return p.fill === 2 && s < 12 && s % 2 ? [] : [['snare', up(8)]].concat(s % 4 === 0 ? [['kick', .85]] : []);
    if (p.fill === 1) return [[['snare', 'snare', 'tomHigh', 'tomLow'][s - 12], up(12)]].concat(s === 12 ? [['kick', .85]] : []);
    return [[['snare', 'snare', 'tomHigh', 'tomHigh', 'tomMid', 'tomMid', 'tomLow', 'tomLow'][s - 8], up(8)]].concat(s % 4 === 0 ? [['kick', .85]] : []);
  }
  // Lo que suena en un paso de una parte de `bars` compases: [{ id, vel, late }].
  function at(p, step, bars) {
    const N = pasos(p), s = step % N, i = step % (p.bars * N), out = [], add = (id, vel, lag) => out.push({ id, vel, late: late(p.swing, s) + (lag || 0) }), t = p.tail, k = t ? step - (bars - t.bars) * N : -1;
    if (t && k >= t.from) { IDS.forEach((id) => { const v = t.hits[id] && t.hits[id][k]; if (v) out.push({ id, vel: v, late: t.lag[id] && t.lag[id][k] || 0 }); }); return out; }
    if (!t && p.fill && Math.floor(step / N) === bars - 1 && s >= N - (p.fill === 1 ? 4 : 8)) { const f = fillAt(p, s); if (f) { f.forEach(([id, v]) => add(id, v)); return out; } }
    IDS.forEach((id) => { const v = p.hits[id] && p.hits[id][i]; if (v) add(id, v, p.lag && p.lag[id] && p.lag[id][i]); });
    if (p.crash && step === 0 && !out.some((h) => h.id === 'crash')) add('crash', .88);
    return out;
  }
  const expand = (p, bars) => { const out = []; for (let s = 0; s < bars * pasos(p); s++) at(p, s, bars).forEach((h) => out.push({ id: h.id, vel: h.vel, at: Math.max(0, s + h.late) })); return out; };
  // En qué paso cae un golpe tocado a mano, contando el vaivén del ritmo.
  function nearest(p, pos) { const N = pasos(p), n = p.bars * N; let best = 0, d = 9; for (let s = Math.floor(pos) - 1; s <= Math.floor(pos) + 2; s++) { const k = Math.abs(s + late(p.swing, ((s % N) + N) % N) - pos); if (k < d) { d = k; best = s; } } return ((best % n) + n) % n; }
  // Lo hecho con la boca en Cántalo (o tocado en un teclado) entra encima de lo que ya hay. notes: [{ beat, midi, vel }].
  const NOTE = { 35: 'kick', 36: 'kick', 37: 'aro', 38: 'snare', 39: 'clap', 40: 'snare', 41: 'tomLow', 42: 'hatClosed', 43: 'tomLow', 44: 'hatClosed', 45: 'tomMid', 46: 'hatOpen', 47: 'tomMid', 48: 'tomHigh', 49: 'crash', 50: 'tomHigh', 51: 'ride', 53: 'ride', 54: 'tambourine', 55: 'crash', 56: 'cowbell', 57: 'crash', 59: 'ride', 60: 'bongo', 61: 'bongo', 62: 'congaQuemado', 63: 'conga', 64: 'tumba', 70: 'shaker', 71: 'palmaSorda', 72: 'palmaSeca', 76: 'cajonAgudo', 77: 'cajonGrave', 78: 'cajonSuave', 67: 'agogo', 68: 'agogoBajo', 65: 'timbal', 66: 'timbalBajo', 69: 'maracon', 73: 'guiro', 74: 'guacharaca', 75: 'claves', 82: 'shaker' };
  function pour(p, notes) {
    const q = notes.map((n) => ({ s: Math.max(0, Math.round(n.beat * 4)), id: NOTE[Math.round(n.midi)], vel: Math.max(.2, Math.min(1, n.vel == null ? .8 : n.vel)) })).filter((n) => n.id), end = Math.max(0, ...q.map((n) => n.s)) + 1, N = pasos(p), need = end <= N ? 1 : end <= N * 2 ? 2 : 4;
    const out = need > p.bars ? resize(p, need) : { ...p, hits: JSON.parse(JSON.stringify(p.hits)) }; let left = 0;
    // Una idea más corta que el ritmo se repite hasta llenarlo.
    q.forEach((n) => { if (n.s >= N * 4) { left++; return; } for (let k = n.s; k < out.bars * N; k += need * N) (out.hits[n.id] = out.hits[n.id] || {})[k] = n.vel; }); return { pattern: out, added: q.length - left, left };
  }
  const API = { MANOS, manos, pasos, medida, PIECES, KIT, PERC, LATIN, CAJON, AFRICA, KITS, MACHINE, GENRES: G.map(([id, name, kit, v]) => ({ id, name, variants: Object.keys(v), ...doce(pasos(kit)) })), NOTE, blank, preset, clean, cleanTail, count, resize, at, expand, nearest, pour, genreFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Studio936Ritmos = API;
})(typeof window !== 'undefined' ? window : globalThis);
