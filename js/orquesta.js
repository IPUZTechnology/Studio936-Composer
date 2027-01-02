// La orquesta del Chart: una banda para cada ritmo, que sigue los acordes y los mapas de la canción.
// Primero lo musical (events: qué toca cada músico en cada semicorchea; se prueba en pruebas/orquesta.prueba.js) y después el sonido y el panel.
(function (root) {
  'use strict';
  const mod = (n, m = 12) => ((n % m) + m) % m, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ROLES = [['tu', 'Tu instrumento'], ['bajo', 'Bajo'], ['acomp', 'Acompañante'], ['adorno', 'Adornos'], ['colchon', 'Fondo'], ['perc', 'Percusión'], ['raspa', 'Raspa'], ['loops', 'Loops'], ['loopsRitmo', 'Loops de ritmo'], ['efectos', 'Subidas y golpes'], ['drums', 'Batería']];
  const KEYS = [['piano', '🎹', 'Piano'], ['rhodes', '🎹', 'Rhodes'], ['organo', '🎛️', 'Órgano'], ['acordeon', '🪗', 'Acordeón vallenato'], ['tres', '🎸', 'Tres cubano'], ['tiple', '🎸', 'Tiple, golpe'], ['tipleSolo', '🎸', 'Tiple, solista'], ['guitar', '🎸', 'Guitarra española'], ['guitarSteel', '🎸', 'Guitarra acústica'], ['guitarElectric', '🎸', 'Guitarra eléctrica'], ['ukulele', '🎸', 'Ukelele'], ['cuerdas', '🎻', 'Cuerdas'], ['trombones', '🎺', 'Trombones y trompetas'], ['trumpet', '🎺', 'Trompeta de jazz'], ['sordina', '🎺', 'Trompeta mute (sordina)'], ['sordinaRecta', '🎺', 'Trompeta mute años 20'], ['sax', '🎷', 'Saxo tenor'], ['violin', '🎻', 'Violín'], ['metales', '🎺', 'Metales de sintetizador'], ['gaita', '🪈', 'Gaita hembra'], ['gaitaMacho', '🪈', 'Gaita macho'], ['millo', '🪈', 'Flauta de millo'], ['sinteAncho', '🎚️', 'Sintetizador ancho'], ['stab', '🎚️', 'Golpe electrónico'], ['pluck', '✨', 'Notas con eco'], ['colchon', '🌫️', 'Colchón'], ['rhodes70', '🎹', 'Rhodes de los 70 (trémolo)'], ['rhodesFase', '🎹', 'Rhodes con phaser'], ['clavi', '🎹', 'Clavinete funk (70)'], ['cuerdas70', '🎻', 'Cuerdas de máquina (70)'], ['metales80', '🎚️', 'Metales de sinte (80)'], ['cristal80', '🎹', 'Piano de cristal (80)'], ['campanas80', '✨', 'Campanas digitales (80)'], ['colchon80', '🌫️', 'Colchón analógico (80)'], ['lider80', '🎚️', 'Sinte líder (80)']];
  const BASSES = [['bass', '🎸', 'Bajo eléctrico'], ['contrabajo', '🎻', 'Contrabajo'], ['tuba', '🎺', 'Tuba'], ['bajoSub', '🔊', 'Bajo profundo'], ['bajoAcido', '🔊', 'Bajo ácido'], ['bajoReese', '🔊', 'Bajo rugoso'], ['bajoWobble', '🔊', 'Bajo ondulante'], ['bajo70', '🔊', 'Bajo redondo (70)'], ['bajo80', '🔊', 'Bajo digital (80)']];
  const LEVEL = { tu: .9, bajo: .95, acomp: .62, adorno: .5, colchon: .42, perc: .6, raspa: .6, efectos: .8, loops: .8, loopsRitmo: .75, drums: 1 }, PAN = { acomp: -.35, adorno: .35, perc: .28, raspa: .28 }, RASPA = new Set(['guacharaca', 'guacharacaCorta']);
  const GUITARS = { guitar: 1, guitarSteel: 1, guitarElectric: 1 }, same = (a, b) => a === b || (GUITARS[a] && GUITARS[b]) || (a === 'epiano' && b === 'rhodes') || (a === 'organ' && b === 'organo') || (a === 'synth' && b === 'sinteAncho');

  // Lo que tocan las manos en salsa, cumbia y bolero está escrito una sola vez, en js/ritmos.js: es lo mismo que sale en el panel de batería.
  const RIT = typeof module !== 'undefined' && module.exports ? require('./ritmos.js') : root.Studio936Ritmos, MANOS = RIT.MANOS, TIPLE = typeof module !== 'undefined' && module.exports ? require('./tiple.js') : root.Studio936Tiple, SIN = typeof module !== 'undefined' && module.exports ? require('./sintetizador.js') : root.Studio936Sintetizador;
  // Cada ritmo. Los pasos son semicorcheas (0 a 15).
  // bajo: [paso, nota, duración, fuerza]; notas: R raíz, 8 octava, 3, 5, 7 del acorde, A nota de paso hacia el acorde que viene, N el acorde que viene.
  // corto: qué tanto se corta cada acorde (1 = ligado) y max su duración máxima. sw: atraso de los contratiempos (sw8 corcheas, sw16 semicorcheas).
  const four = (v) => [[0, v], [4, v], [8, v], [12, v]], every = (n, a, b) => Array.from({ length: 16 / n }, (_, i) => [i * n, i % 2 ? b : a]);
  const B = {
    // Funk: el bajo camina con el bombo (el uno manda), la guitarra rasca semicorcheas con acordes cortos de tres notas y los metales contestan.
    funk: { sw16: .14, color: 'funk', tu: [.55, 2], bajo: ['bass', [[0, 'R', 2.2, 1], [3, 'R', .7, .75], [6, '8', .5, .5], [7, '7', .7, .62], [10, 'R', 1.4, .9], [12, '5', .6, .5], [13, '7', .8, .8], [15, 'A', .7, .6]], [[0, 'R', 3, 1], [6, '5', .7, .6], [7, '7', .6, .62], [8, '8', .8, .78], [10, '7', .7, .7], [11, '5', .6, .58], [13, 'R', .8, .82], [14, 'A', 1.4, .7]]], acomp: [['guitarElectric', 'rhodes'], 'toque', 'funk', 67], adorno: ['trombones', 'mona', 'funk'], fondo: ['rhodes', 'organo'], perc: { tambourine: [[4, .5], [12, .55]] } },
    // Rock: guitarra con el amplificador apretado; en el verso va apagada con la palma y en el coro deja sonar todo.
    rock: { sucio: { acomp: .34 }, tu: [.8, 2], bajo: ['bass', [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 'R', 1.75, s % 8 ? (s % 4 ? .7 : .84) : .95]), [[0, 'R', 1.8, .95], [2, 'R', 1.75, .7], [4, 'R', 1.75, .84], [6, 'R', 1.75, .72], [8, 'R', 1.8, .92], [10, 'R', 1.75, .7], [12, '5', 1.75, .85], [14, 'A', 1.75, .8]]], acomp: [['guitarElectric', 'organo'], 'toque', 'rock', 62], adorno: [['guitarElectric', 'piano'], 'arpegio', [0, 2, 4, 6, 8, 10, 12, 14], 1, .9, 1.7], fondo: 'organo' },
    // El metal: la guitarra pasa por el distorsionador (sucio) y galopa apagada sobre la cuerda grave; en el verso deja sonar los acordes.
    metal: { sucio: { acomp: 1, adorno: 1 }, tu: [.7, 2], bajo: ['bass', [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].map((s) => [s, 'R', s % 4 ? .9 : 1.7, s % 4 ? .72 : .95])], acomp: [['guitarElectric', 'organo'], 'galope', 1, 4], adorno: [['guitarElectric', 'organo'], 'frase', 'metal', 64], fondo: null },
    ballad: { tu: [1, 8], bajo: ['bass', [[0, 'R', 7.6, .8], [8, '5', 5.6, .6], [14, 'A', 1.9, .5]]], acomp: [['guitarSteel', 'piano'], 'arpegio', 1.6, 4], adorno: ['pluck', 'arpegio', [4, 7, 10, 12], 2, 2], fondo: 'cuerdas' },
    bossa: { tu: [.92, 4], bajo: ['bass', [[0, 'R', 5.4, .8], [6, '5', 1.8, .55], [8, '5', 5.4, .7], [14, 'A', 1.8, .55]]], acomp: [['guitar', 'piano'], [0, 3, 6, 10, 12], .9, 4], adorno: ['rhodes', 'acorde', [[3, 5], [10, 2]], 1], fondo: 'cuerdas', perc: { shaker: every(2, .5, .32) } },
    // Jazz: contrabajo caminando, piano con séptimas y novenas que nunca acompaña dos compases igual, y trompeta con sordina.
    jazz: { sw8: .62, color: 'jazz', tu: [.7, 4], bajo: ['contrabajo', 'caminante'], acomp: [['piano', 'guitarElectric'], 'toque', 'jazz', 61], adorno: [['sordina', 'trombones'], 'frase', 'jazz', 64], fondo: null },
    blues: { sw8: .64, tu: [.7, 4], bajo: ['bass', [[0, 'R', 3.6, .9], [4, '3', 3.4, .75], [8, '5', 3.6, .85], [12, '6', 2.4, .75], [14, 'A', 1.6, .65]]], acomp: [['organo', 'guitarElectric'], [0, 6], 1, 6], adorno: ['trombones', 'golpe', [[6, 1.4], [8, 4]], 2], fondo: null },
    pop: { tu: [.9, 4], bajo: ['bass', [[0, 'R', 6.4, .9], [7, 'R', .9, .62], [8, 'R', 3.6, .85], [12, '5', 1.7, .6], [14, 'A', 1.8, .68]], [[0, 'R', 5.4, .9], [6, '5', .9, .55], [7, 'R', .9, .62], [8, 'R', 5.6, .85], [14, 'A', 1.8, .7]]], acomp: [['guitarSteel', 'piano'], 'toque', 'pop', 63], adorno: [['piano', 'pluck'], 'arpegio', [0, 3, 6, 8, 11, 14], 1, 2.4, 1.3], fondo: 'colchon', perc: { shaker: every(2, .34, .24) } },
    bolero: { sinKit: 1, percVol: 1.7, tu: [.9, 4], bajo: ['contrabajo', [[0, 'R', 7, .8], [8, '5', 3.6, .65], [12, 'A', 3.6, .65]]], acomp: [['guitar', 'piano'], 'arpegio', 1.4, 3], adorno: [['sordina', 'piano'], 'frase', 'bolero', 64], fondo: 'cuerdas', perc: MANOS.bolero },
    // La clave 2-3 manda: el piano, el bajo, la cáscara y la moña caen con ella. Un compás de aquí son los dos de la clave.
    salsa: { sinKit: 1, percVol: 1.45, tu: [.6, 2], bajo: ['bass', [[3, '5', 2.7, .85], [6, 'R', 4.6, .85], [11, '5', 2.7, .85], [14, 'N', 2, .9]]], acomp: [['piano', 'tres'], 'montuno', .9, 2], adorno: [['trombones'], 'mona'], fondo: null, perc: MANOS.salsa },
    // Cumbia de gaitas: el llamador siempre a contratiempo, la tambora contesta al final y el alegre revuela cada cuatro compases.
    // mano: cuánto se adelanta o se atrasa cada tambor, en segundos. Nadie toca clavado en la raya.
    cumbia: { sinKit: 1, percVol: 1.4, sw16: .12, mano: { llamador: -.003, alegre: .004, alegreQuemado: .003, alegreTapado: .005, alegreBajo: .004, tambora: .006, tamboraPalo: .002 }, tu: [.55, 2], bajo: ['bass', [[0, 'R', 5.4, .9], [8, '3', 3, .75], [12, '5', 3, .75]]], acomp: [['gaitaMacho', 'acordeon'], [2, 6, 10, 14], .75, 2], adorno: [['gaita', 'millo'], 'frase', 'cumbia', 67], turno: 'millo', fondo: null, perc: MANOS.cumbia },
    reggae: { sw8: .1, tu: [.4, 1.4], bajo: ['bass', [[0, 'R', 3.2, .95], [6, 'R', 1.6, .75], [8, '5', 2.8, .85], [11, '3', 1.4, .7], [14, 'A', 1.6, .7]], [[3, 'R', 2, .8], [6, '3', 1.6, .75], [8, '5', 3, .9], [14, 'A', 1.6, .7]]], acomp: [['organo', 'guitarElectric'], [2, 4, 6, 10, 12, 14], .45, 1], adorno: ['guitarElectric', 'golpe', [[4, .7], [12, .7]], 1], fondo: null },
    trance: { e: 1, tu: [.7, 2], bajo: ['bajoAcido', [2, 3, 6, 7, 10, 11, 14, 15].map((s) => [s, 'R', .8, s % 4 === 2 ? .9 : .65])], acomp: [['sinteAncho', 'stab'], [0, 3, 6, 8, 11, 14], .7, 2], adorno: ['pluck', 'arpegio', Array.from({ length: 16 }, (_, i) => i), 1, .5], fondo: 'colchon' },
    eurotrance: { e: 1, tu: [.7, 2], bajo: ['bajoAcido', [2, 6, 10, 14].map((s) => [s, 'R', 1.6, .95])], acomp: [['sinteAncho', 'stab'], [0, 3, 6, 9, 12, 14], .8, 3], adorno: ['pluck', 'arpegio', [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], 1, .6], fondo: 'colchon' },
    electro: { e: 1, sw16: .16, tu: [.5, 2], bajo: ['bajoReese', [[0, 'R', 2.6, .95], [3, 'R', .8, .7], [6, '8', 1.2, .75], [10, 'R', 1.6, .85], [14, 'A', 1.6, .75]]], acomp: [['stab', 'rhodes'], [4, 7, 12], .5, 1.4], adorno: ['pluck', 'arpegio', [2, 5, 10, 13], 1, .7], fondo: 'colchon' },
    house: { e: 1, sw16: .12, percVol: 3.2, tu: [.5, 2], bajo: ['bajoSub', [[2, 'R', 1.5, .9], [6, 'R', 1.5, .85], [7, '8', .8, .6], [10, 'R', 1.5, .9], [14, '5', 1.5, .8]]], acomp: [['stab', 'piano'], [0, 3, 6, 11, 14], .5, 1.6], adorno: ['pluck', 'arpegio', [2, 5, 7, 10, 13], 1, .7], fondo: 'colchon', perc: { shaker: every(1, .3, .18) } },
    techno: { e: 1, tu: [.4, 1.4], bajo: ['bajoAcido', [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15].map((s) => [s, s === 7 || s === 14 ? '8' : 'R', .7, s % 4 === 2 ? .85 : .6])], acomp: [['stab', 'pluck'], [3, 11], .4, 1], adorno: ['pluck', 'arpegio', [0, 3, 6, 9, 12, 14], 2, .5], fondo: null },
    dnb: { e: 1, tu: [.9, 6], bajo: ['bajoReese', [[0, 'R', 6, .95], [10, 'R', 2.6, .85], [13, '5', 2.6, .75]]], acomp: [['rhodes', 'stab'], [0, 6], .9, 6], adorno: ['pluck', 'arpegio', [2, 5, 8, 11, 14], 1, .8], fondo: 'colchon' },
    dubstep: { e: 1, tu: [.9, 8], bajo: ['bajoWobble', [[0, 'R', 5.6, .95], [6, 'R', 3.6, .85], [10, '8', 1.6, .75], [12, 'R', 3.6, .9]]], acomp: [['stab', 'rhodes'], [0, 11], .6, 3], adorno: ['pluck', 'arpegio', [4, 7, 12, 14], 2, .8], fondo: 'colchon' },
    deephouse: { e: 1, sw16: .16, tu: [.8, 4], bajo: ['bajoSub', [[0, 'R', 2.4, .9], [3, 'R', .9, .6], [6, '5', 1.6, .75], [10, 'R', 2.6, .85], [14, 'A', 1.5, .7]]], acomp: [['rhodes', 'stab'], [0, 3, 10], .9, 5], adorno: ['pluck', 'arpegio', [6, 9, 14], 2, .9], fondo: 'colchon', perc: { shaker: every(1, .3, .18), conga: [[7, .3], [14, .36]] } },
    // Los tambores mandan: el bajo esquiva el bombo y el acorde cae dos veces por compás.
    afrohouse: { e: 1, sw16: .1, percVol: 1.6, mano: { yembe: .003, yembePalmada: .002, kenkeni: -.002, sangban: .004, dundun: .002, hierro: -.002, shekere: .003, hablador: .006 }, tu: [.7, 3], bajo: ['bajoSub', [[3, 'R', 1.6, .85], [6, 'R', 1.8, .8], [10, '5', 1.6, .75], [14, 'A', 1.5, .7]], [[3, 'R', 1.6, .85], [6, '8', 1.2, .65], [11, 'R', 1.5, .8], [14, 'A', 1.5, .7]]], acomp: [['rhodes', 'stab'], [3, 10], .8, 4], adorno: ['pluck', 'arpegio', [0, 3, 6, 9, 12], 1, .8], fondo: 'colchon', perc: MANOS.afrohouse },
    afrobeats: { e: 1, sw16: .1, percVol: 2.1, tu: [.7, 3], bajo: ['bajoSub', [[0, 'R', 2.4, .78], [3, 'R', 1.8, .6], [6, '5', 2.2, .66], [10, '8', 1.5, .58], [12, 'R', 2.4, .7]]], acomp: [['guitar', 'pluck'], 'arpegio', 1.2, 2], adorno: ['rhodes', 'acorde', [[2, 3], [9, 4]], 1], fondo: 'colchon', perc: MANOS.afrobeats },
    dembow: { e: 1, tu: [.6, 3], bajo: ['bajoSub', [[0, 'R', 2.4, .66], [3, 'R', 2.2, .5], [6, '5', 1.5, .52], [8, 'R', 2.4, .64], [11, 'R', 2.2, .5], [14, 'A', 1.5, .52]]], acomp: [['pluck', 'guitar'], [0, 3, 6, 8, 11, 14], .5, 1.4], adorno: ['stab', 'golpe', [[3, 1], [11, 1]], 2], fondo: 'colchon' },
    // nivel: cuánto se sube a un músico para que se oiga parejo con los demás.
    // Norteña: contrabajo de raíz y quinta en cada tiempo, bajo sexto en medio y el acordeón que contesta al final de cada frase.
    nortena: { nivel: { acomp: 1.7, adorno: 1.45 }, tu: [.5, 1.4], bajo: ['contrabajo', [[0, 'R', 2.6, .95], [4, '5', 2.4, .8], [8, 'R', 2.6, .9], [12, '5', 2.4, .8]], [[0, 'R', 2.6, .95], [4, '5', 2.4, .8], [8, 'R', 2.6, .9], [12, '5', 1.6, .78], [14, 'A', 1.6, .74]]], acomp: [['guitarSteel', 'guitar'], [2, 6, 10, 14], .5, 1.1], adorno: [['acordeon', 'guitar'], 'frase', 'nortena', 62], fondo: null },
    // Despecho: la guitarra lleva el compás, el requinto contesta a dos voces y en el coro le responden las trompetas.
    despecho: { nivel: { acomp: 1.4, adorno: 1.15 }, dos: 1, coro: 'trumpet', tu: [.7, 3], bajo: ['bass', [[0, 'R', 6, .92], [8, '5', 5.4, .8]], [[0, 'R', 6, .92], [8, '5', 3.6, .8], [12, 'A', 3.4, .7]]], acomp: [['guitarSteel', 'piano'], [4, 6, 12, 14], .8, 1.8], adorno: [['guitar', 'acordeon'], 'frase', 'despecho', 62], fondo: 'cuerdas' },
    // Vallenato: el bajo del paseo cae en el uno, el dos y el cuatro, y calla en el tres; el acordeón contesta a dos voces. El son va más lento, con el bajo que se adelanta al tres.
    vallenato: { sinKit: 1, descarga: [{ snare: '........rrrrrrX.', tomLow: '..............X.' }, { kick: '........X.xxX.xX', tomLow: '..........x...x.', snare: '....rrX.........' }], percVol: 2.4, vol: { adorno: 1.7, bajo: 1.3, acomp: .7, tu: 1.3 }, mano: { guacharaca: .002, guacharacaCorta: .003, cajaAbierto: .003, cajaCanto: .004, cajaFondo: .003, conga: .005, congaTapada: .005 }, nivel: { acomp: 1, adorno: 1.95 }, pitos: 1, zurda: [[[0, 'R', 1.7], [4, '8', 1.1], [12, '5', 1.6]], [[0, 'R', 1.7], [6, '8', 1.5], [12, '5', 1.6]]], tono: { tu: -4, acomp: -4 }, tu: [.55, 2], bajo: ['bass', [[0, 'R', 3.3, .95], [4, '3', 1.5, .78], [6, '5', 3.2, .84], [10, '5', 1.5, .66], [12, '3', 3.2, .84]], [[0, 'R', 3.3, .95], [4, 'R', 1.5, .72], [6, '8', 3.2, .86], [10, '8', 1.5, .66], [12, '5', 1.7, .8], [14, 'A', 1.6, .74]], [[0, 'R', 3.3, .95], [4, '3', 1.5, .78], [6, '5', 3.2, .84], [10, '5', 1.5, .66], [12, 'R', 3.2, .84]], [[0, 'R', 1.6, .95], [2, '5', 1.6, .74], [4, '8', 1.5, .8], [6, '3a', 3.2, .88], [10, '8', 1.5, .7], [12, '5', 1.7, .8], [14, 'A', 1.6, .74]]], bajoCoro: [[[0, 'R', 1.6, .95], [2, '5', 1.6, .74], [4, '3a', 1.5, .8], [6, '3a', 3.2, .86], [10, '3a', 1.5, .7], [12, '5a', 3.2, .84]], [[0, 'R', 3.3, .95], [4, '8', 1.5, .78], [6, '8', 3.2, .86], [10, '8', 1.5, .68], [12, '5', 1.7, .8], [14, 'A', 1.6, .76]], [[0, 'R', 1.6, .95], [2, '5', 1.6, .74], [4, '3a', 1.5, .8], [6, '3a', 3.2, .86], [10, '5', 1.5, .7], [12, '8', 3.2, .84]], [[0, 'R', 1.6, .95], [2, '8', .8, .7], [3, '8', .8, .66], [4, '3a', 1.5, .82], [6, '8', 1.6, .78], [8, '5', 1.6, .8], [10, '3', 1.6, .76], [12, '5', 1.7, .8], [14, 'A', 1.6, .78]]], acomp: [['guitar', 'guitarSteel'], 'golpe'], golpe: [[0, 5.4, .95, 0, 0, 'R'], [6, 2.2, .68, 0, 0, '5'], [8, 2.2, .72, 0, 0, '3'], [10, 2, .66, 1], [12, .4, .3, 1], [14, 1.9, .56, 0, 0, '5']], golpeCoro: [[0, 3.4, .78, 0, 0, 1], [4, 1.5, .8, 0, 1], [6, 1.8, .5, 1], [8, 3.4, .68, 0, 0, 2], [12, 1.5, .84, 0, 1], [14, 1.8, .52, 1]], adorno: [['acordeon', 'guitar'], 'frase', 'vallenato', 65], fondo: null, perc: MANOS.vallenato },
    sonv: { sinKit: 1, descarga: [{ snare: '..........rrrrX.', tomLow: '..............X.' }, { kick: '........X.xxX.xX', tomLow: '..........x...x.', snare: '......rrX.......' }], percVol: 2.4, vol: { adorno: 1.7, bajo: 1.3, acomp: .75, tu: .85 }, mano: { guacharaca: .002, guacharacaCorta: .003, cajaAbierto: .003, cajaCanto: .004, cajaFondo: .003, conga: .005 }, nivel: { acomp: 1, adorno: 1.95 }, tu: [.6, 3], bajo: ['bass', [[0, 'R', 5.4, .95], [6, '5', 1.7, .68], [8, 'R', 3.5, .88], [12, '5', 3.4, .82]], [[0, 'R', 5.4, .95], [6, '5', 1.7, .68], [8, '3', 3.5, .86], [12, 'A', 3.4, .78]]], pitos: 1, zurda: [[[0, 'R', 3.6], [6, '8', 1.6], [12, '5', 2.8]], [[0, 'R', 3.6], [8, '5', 3.4]]], acomp: [['guitar', 'guitarSteel'], 'golpe'], golpe: [[0, 3.6, .8, 0, 0, 1], [4, 1.8, .74], [6, 1.8, .48, 1], [8, 3.6, .7, 0, 0, 2], [12, 1.8, .78], [14, 1.8, .5, 1]], adorno: [['acordeon', 'guitar'], 'frase', 'sonv', 65], fondo: null, perc: MANOS.sonv },
    // Bachata: el requinto no para, ocho corcheas por compás, también debajo de la voz (sigue). La segunda rasguea los contratiempos y el dos; el bajo cae en el uno, el «y» del dos, el tres y el cuatro.
    bachata: { sinKit: 1, percVol: 1.5, sigue: 1, suena: 3.4, mano: { bongo: .003, bongoTapado: .004, bongoBajo: .003, guacharaca: 0, guacharacaCorta: .002 }, nivel: { tu: .75, acomp: .9, adorno: 2.3 }, tu: [.6, 2], bajo: ['bass', [[0, 'R', 5, .95], [6, '5', 1.7, .7], [8, '5', 3.5, .86], [12, '8', 3, .84]], [[0, 'R', 5, .95], [6, '5', 1.7, .7], [8, '3', 3.5, .84], [12, '5', 1.7, .82], [14, 'A', 1.7, .7]]], acomp: [['guitar', 'guitarElectric'], [2, 4, 6, 10, 14], .75, 1.5], adorno: [['guitarSteel', 'guitarElectric'], 'frase', 'bachata', 60], fondo: null, perc: MANOS.bachata },
    // De a tres: doce semicorcheas. golpe: cómo rasguea el tiple, [paso, duración, fuerza, 1 si la mano sube, 1 si es apagado]. marca: cómo acompaña la guitarra, [paso, duración, fuerza].
    // Bambuco, en 6/8: el bajo calla en el uno y entra en la tercera y la quinta corchea; la guitarra contesta en la segunda, la cuarta y la sexta. El tiple pega en las dos mitades, y la segunda va apagada.
    bambuco: { pasos: 12, sinKit: 1, percVol: 1, dos: 1, nivel: { acomp: 1.5, adorno: 1.35, colchon: 1.25 }, tu: [.8, 3], bajo: ['contrabajo', [[4, 'R', 3.6, .9], [8, '5', 3.4, .82]], [[4, 'R', 3.6, .9], [8, '3', 1.8, .76], [10, 'A', 1.8, .7]]], acomp: [['tiple', 'guitarSteel'], 'golpe'], golpe: [[0, 3.8, .9], [4, 2.1, .6], [6, 2.1, .82, 0, 1], [8, 2.1, .5, 1], [10, 1.9, .6]], adorno: [['tipleSolo', 'guitar'], 'frase', 'bambuco', 62], fondo: ['guitar', 'guitarSteel'], marca: [[2, 1.6, .5], [6, 1.6, .62], [10, 1.6, .5]], perc: MANOS.bambuco },
    // Pasillo fiestero, en 3/4: el bajo cae en el uno; la guitarra contesta en el «y» del dos y en el tres. El tiple baja y sube parejo, fuerte en el uno y en el tres.
    pasillo: { pasos: 12, sinKit: 1, percVol: 1, dos: 1, nivel: { acomp: 1.5, adorno: 1.35, colchon: 1.25 }, tu: [.8, 3], bajo: ['contrabajo', [[0, 'R', 10.5, .95]], [[0, '5', 7.2, .88], [8, 'A', 3.4, .74]]], acomp: [['tiple', 'guitarSteel'], 'golpe'], golpe: [[0, 2.1, .95], [2, 2.1, .5, 1], [4, 2.1, .62], [6, 2.1, .5, 1], [8, 3.6, .88]], adorno: [['tipleSolo', 'guitar'], 'frase', 'pasillo', 62], fondo: ['guitar', 'guitarSteel'], marca: [[6, 1.7, .52], [8, 3.2, .66]], perc: MANOS.pasillo },
    // Pasillo lento, el que se canta: el bajo en el uno, y el tiple y la guitarra responden largos en el dos y en el tres, cerca del vals. Un solo golpe que sube, en el «y» del dos.
    pasillolento: { pasos: 12, sinKit: 1, percVol: 1.7, dos: 1, nivel: { bajo: 1.1, acomp: 1.6, adorno: 1.5, colchon: 1.3 }, tu: [.9, 4], bajo: ['contrabajo', [[0, 'R', 7.6, .88], [8, '5', 3.5, .6]], [[0, 'R', 7.6, .88], [8, 'A', 3.5, .62]]], acomp: [['tiple', 'guitarSteel'], 'golpe'], golpe: [[0, 3.9, .8], [4, 2.1, .5], [6, 2.1, .36, 1], [8, 3.9, .62]], adorno: [['tipleSolo', 'guitar'], 'frase', 'pasillolento', 62], fondo: ['guitar', 'guitarSteel'], marca: [[4, 3.6, .5], [8, 3.6, .56]], perc: MANOS.pasillolento },
    // Merengue vallenato, en 6/8: el bajo toca las tres primeras corcheas y la quinta; la guitarra contesta entre medio.
    merenguev: { pasos: 12, sinKit: 1, descarga: [{ snare: '....rrrrrrX.', tomLow: '..........X.' }, { kick: '....X.xxX.xX', tomLow: '......x...x.', snare: '..rrX.......' }], percVol: 2.1, vol: { adorno: 1.7, bajo: 1.3, acomp: .75, tu: .85 }, mano: { guacharaca: .002, guacharacaCorta: .003, cajaAbierto: .003, cajaCanto: .004, conga: .005 }, nivel: { acomp: 1, adorno: 1.95 }, tu: [.6, 2], bajo: ['bass', [[0, 'R', 1.7, .95], [2, '3', 1.7, .74], [4, '5', 3.2, .84], [8, 'R', 3, .86]], [[0, 'R', 1.7, .95], [2, '3', 1.7, .74], [4, '5', 3.2, .84], [8, 'A', 3, .8]]], pitos: 1, zurda: [[[0, 'R', 1.8], [4, '8', 1.6], [8, '5', 2.4]], [[0, 'R', 1.8], [6, '5', 2.4]]], acomp: [['guitar', 'guitarSteel'], 'golpe'], golpe: [[0, 1.8, .78, 0, 0, 1], [2, 1.6, .5], [4, 1.8, .78], [6, 1.8, .68, 0, 0, 2], [8, 1.6, .8], [10, 1.6, .5, 1]], adorno: [['acordeon', 'guitar'], 'frase', 'merenguev', 65], fondo: null, perc: MANOS.merenguev },
    // Corrido tumbado, en 3/4: el tololoche en el uno, la guitarra en el dos y el tres, el requinto de acero a dos voces y, en el coro, los trombones.
    tumbado: { pasos: 12, sinKit: 1, percVol: 2.1, dos: 1, coro: 'tuba', nivel: { bajo: 1.1, acomp: 1.3, adorno: 1.65 }, tu: [.6, 2], bajo: ['contrabajo', [[0, 'R', 7, .95]], [[0, '5', 6.6, .88], [8, 'A', 3, .7]]], acomp: [['guitar', 'guitarElectric'], 'golpe'], golpe: [[4, 2.6, .85], [8, 1.7, .8], [10, 1.5, .45, 1]], adorno: [['guitarSteel', 'guitarElectric'], 'frase', 'tumbado', 62], fondo: ['trombones', 'metales'], marca: [[[4, 1.3, .86], [8, 1.3, .86]], [[4, 1.1, .84], [6, 1.1, .8], [8, 1.1, .86], [10, 1.1, .8]]], marcaVerso: [[], [], [], [[6, 1.1, .8], [8, 1.1, .82], [10, 1.1, .8]]], perc: MANOS.tumbado }
  };
  // Melodías de los vientos, cuatro compases: [paso, escalón, duración]. Los escalones suben por el acorde que suene, así siempre quedan en tono.
  const FRASES = {
    // Pregunta y respuesta: los escalones se cuentan desde la raíz con que empieza la frase, y van en la escala de cinco notas.
    cumbia: [[[[0, 5, 3], [3, 4, 1], [4, 5, 2], [6, 6, 2], [8, 5, 3], [11, 4, 1], [12, 3, 4]], [[2, 4, 2], [4, 5, 2], [6, 4, 2], [8, 3, 2], [10, 2, 2], [12, 3, 4]], [[0, 3, 2], [2, 4, 2], [4, 5, 3], [7, 4, 1], [8, 3, 2], [10, 2, 2], [12, 1, 2], [14, 2, 2]], [[0, 3, 2], [2, 2, 2], [4, 1, 2], [6, 2, 2], [8, 0, 7]]],
      [[[0, 3, 2], [2, 5, 2], [4, 6, 3], [7, 5.5, 1], [8, 5, 2], [10, 6, 2], [12, 5, 4]], [[0, 4, 1], [1, 5, 1], [2, 4, 2], [4, 3, 4], [8, 4, 1], [9, 5, 1], [10, 4, 2], [12, 3, 4]], [[2, 5, 2], [4, 4, 2], [6, 3, 2], [8, 4, 2], [10, 3, 2], [12, 2, 2], [14, 1, 2]], [[0, 2, 2], [2, 3, 2], [4, 2, 1], [5, 1, 1], [6, .5, 2], [8, 0, 7]]]],
    bolero: [[[[2, 3, 2], [4, 4, 2], [6, 5, 2], [8, 6, 7.6]], [[0, 5, 9], [12, 3, 2], [14, 4, 2]], [[0, 4, 5], [6, 4, 2], [8, 5, 4], [12, 2, 4]], [[0, 3, 11]]], [[[0, 5, 6], [6, 4, 2], [8, 3, 7]], [[2, 2, 2], [4, 3, 2], [6, 4, 2], [8, 5, 7]], [[0, 6, 5], [6, 5, 2], [8, 4, 4], [12, 3, 4]], [[0, 1, 11]]]],
    metal: [[[[0, 3, 2], [2, 4, 2], [4, 5, 4], [8, 4, 2], [10, 3, 2], [12, 2, 4]], [[0, 3, 6], [6, 4, 2], [8, 5, 8]], [[0, 6, 2], [2, 5, 2], [4, 6, 2], [6, 5, 2], [8, 4, 2], [10, 5, 2], [12, 4, 4]], [[0, 3, 12]]], [[[0, 5, 1], [1, 4, 1], [2, 3, 2], [4, 5, 1], [5, 4, 1], [6, 3, 2], [8, 6, 8]], [[0, 5, 4], [4, 4, 4], [8, 3, 8]], [[0, 2, 2], [2, 3, 2], [4, 4, 2], [6, 5, 2], [8, 6, 2], [10, 7, 2], [12, 6, 4]], [[0, 5, 12]]]],
    nortena: [[[[0, 3, 1], [1, 4, 1], [2, 5, 2], [4, 5, 2], [6, 4, 2], [8, 3, 2], [10, 4, 2], [12, 5, 3]], [[0, 4, 1], [1, 5, 1], [2, 6, 2], [4, 5, 2], [6, 4, 2], [8, 3, 2], [10, 2, 2], [12, 3, 3]], [[2, 2, 2], [4, 3, 2], [6, 4, 2], [8, 5, 1], [9, 4, 1], [10, 3, 1], [11, 2, 1], [12, 3, 3]], [[0, 5, 1], [1, 4, 1], [2, 3, 1], [3, 4, 1], [4, 5, 2], [6, 3, 2], [8, 2, 2], [10, 1, 2], [12, 0, 3]]],
      [[[0, 5, 2], [2, 5, 1], [3, 6, 1], [4, 5, 2], [6, 3, 2], [8, 5, 2], [10, 5, 1], [11, 6, 1], [12, 5, 3]], [[0, 4, 2], [2, 4, 1], [3, 5, 1], [4, 4, 2], [6, 2, 2], [8, 4, 4]], [[0, 3, 1], [1, 4, 1], [2, 5, 1], [3, 6, 1], [4, 5, 2], [6, 4, 2], [8, 3, 2], [10, 4, 2], [12, 2, 3]], [[2, 1, 1], [3, 2, 1], [4, 3, 1], [5, 4, 1], [6, 5, 2], [8, 4, 2], [10, 2, 2], [12, 3, 3]]]],
    despecho: [[[[2, 3, 2], [4, 4, 2], [6, 5, 2], [8, 6, 6]], [[0, 5, 2], [2, 4, 2], [4, 3, 2], [6, 4, 2], [8, 5, 6]], [[2, 2, 2], [4, 3, 2], [6, 4, 2], [8, 5, 4], [12, 4, 3]], [[0, 5, 2], [2, 4, 2], [4, 3, 2], [6, 2, 2], [8, 1, 2], [10, 2, 2], [12, 3, 3]]],
      [[[0, 6, 6], [6, 5, 2], [8, 4, 6]], [[2, 3, 2], [4, 4, 2], [6, 3, 2], [8, 2, 6]], [[0, 5, 4], [4, 6, 2], [6, 5, 2], [8, 4, 2], [10, 5, 2], [12, 3, 3]], [[2, 4, 2], [4, 3, 2], [6, 2, 2], [8, 3, 7]]]],
    // Bambuco: la melodía entra después del silencio y cruza la mitad del compás. Pasillo: corre en corcheas y descansa en el tres.
    bambuco: [[[[2, 3, 2], [4, 4, 2], [6, 5, 4], [10, 4, 2]], [[0, 3, 4], [4, 4, 2], [6, 3, 5]], [[2, 2, 2], [4, 3, 2], [6, 4, 2], [8, 5, 2], [10, 4, 2]], [[0, 3, 2], [2, 2, 2], [4, 1, 2], [6, 3, 5]]],
      [[[2, 5, 2], [4, 6, 2], [6, 5, 2], [8, 4, 2], [10, 5, 2]], [[0, 4, 6], [6, 3, 2], [8, 4, 2], [10, 3, 2]], [[2, 4, 2], [4, 3, 2], [6, 2, 4], [10, 3, 2]], [[0, 4, 2], [2, 3, 2], [4, 2, 2], [6, 0, 5]]]],
    // El lento canta: pocas notas y largas.
    pasillolento: [[[[0, 5, 6], [6, 4, 2], [8, 3, 4]], [[0, 4, 7], [8, 3, 4]], [[0, 2, 4], [4, 3, 2], [6, 4, 2], [8, 5, 4]], [[0, 4, 4], [4, 3, 7]]],
      [[[0, 3, 4], [4, 4, 4], [8, 5, 4]], [[0, 6, 6], [6, 5, 2], [8, 4, 4]], [[0, 5, 4], [4, 4, 2], [6, 3, 2], [8, 2, 4]], [[0, 1, 4], [4, 0, 7]]]],
    pasillo: [[[[0, 5, 4], [4, 4, 2], [6, 5, 2], [8, 6, 4]], [[0, 5, 2], [2, 4, 2], [4, 3, 2], [6, 4, 2], [8, 3, 4]], [[0, 2, 2], [2, 3, 2], [4, 4, 2], [6, 5, 2], [8, 4, 4]], [[0, 3, 2], [2, 4, 2], [4, 3, 2], [6, 2, 2], [8, 3, 4]]],
      [[[2, 3, 2], [4, 4, 2], [6, 5, 2], [8, 6, 2], [10, 5, 2]], [[0, 4, 6], [6, 5, 2], [8, 4, 4]], [[2, 6, 2], [4, 5, 2], [6, 4, 2], [8, 3, 2], [10, 4, 2]], [[0, 5, 2], [2, 3, 2], [4, 2, 2], [6, 1, 2], [8, 0, 4]]]],
    // El acordeón del paseo corre en semicorcheas, un pito a la vez, y vuelve siempre a una nota de apoyo; el del merengue, en grupos de tres.
    vallenato: [[[[0, 5, 1], [1, 5, 1], [2, 3, 1], [3, 5, 1], [4, 6, 1], [5, 3, 1], [6, 5, 1], [7, 3, 1], [8, 7, 1], [9, 5, 1], [10, 6, 1], [11, 5, 1], [12, 4, 1], [13, 5, 1], [14, 4, 1], [15, 3, 1]], [[0, 4, 2], [2, 2, 1], [3, 3, 1], [4, 4, 1], [5, 2, 1], [6, 3, 2], [8, 2, 1], [9, 3, 1], [10, 4, 4]], [[2, 4, 1], [3, 4, 1], [4, 2, 1], [5, 4, 1], [6, 5, 1], [7, 2, 1], [8, 4, 1], [9, 5, 1], [10, 6, 1], [11, 4, 1], [12, 5, 1], [13, 4, 1], [14, 3, 1], [15, 2, 1]], [[0, 4, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 3, 1], [5, 1, 1], [6, 2, 1], [7, 3, 1], [8, 2, 1], [9, 1, 1], [10, 2, 5]]],
      [[[0, 7, 2], [2, 6, 1], [3, 5, 1], [4, 6, 2], [6, 5, 1], [7, 4, 1], [8, 5, 2], [10, 4, 1], [11, 3, 1], [12, 4, 3]], [[0, 2, 1], [1, 3, 1], [2, 4, 1], [3, 2, 1], [4, 3, 1], [5, 4, 1], [6, 5, 2], [8, 3, 1], [9, 4, 1], [10, 5, 1], [11, 3, 1], [12, 4, 3]], [[0, 5, 1], [1, 5, 1], [2, 5, 1], [3, 3, 1], [4, 4, 1], [5, 4, 1], [6, 4, 1], [7, 2, 1], [8, 3, 1], [9, 3, 1], [10, 3, 1], [11, 1, 1], [12, 2, 3]], [[0, 0, 1], [1, 2, 1], [2, 3, 1], [3, 2, 1], [4, 3, 1], [5, 4, 1], [6, 5, 1], [7, 3, 1], [8, 4, 1], [9, 3, 1], [10, 2, 5]]]],
    sonv: [[[[0, 5, 6], [6, 4, 2], [8, 5, 4], [12, 3, 3]], [[2, 3, 2], [4, 4, 2], [6, 5, 2], [8, 4, 6]], [[0, 4, 6], [6, 3, 2], [8, 4, 4], [12, 2, 3]], [[2, 2, 2], [4, 3, 2], [6, 4, 1], [7, 3, 1], [8, 2, 2], [10, 1, 2], [12, 0, 3]]],
      [[[2, 3, 2], [4, 5, 4], [8, 6, 4], [12, 5, 3]], [[0, 4, 2], [2, 5, 2], [4, 4, 2], [6, 3, 2], [8, 3, 6]], [[2, 2, 2], [4, 4, 4], [8, 5, 4], [12, 4, 3]], [[0, 5, 2], [2, 4, 2], [4, 3, 2], [6, 2, 2], [8, 3, 7]]]],
    merenguev: [[[[0, 3, 2], [2, 4, 2], [4, 5, 2], [6, 6, 4], [10, 5, 2]], [[0, 4, 2], [2, 5, 2], [4, 4, 2], [6, 3, 5]], [[0, 2, 2], [2, 3, 2], [4, 4, 2], [6, 5, 4], [10, 4, 2]], [[0, 5, 2], [2, 4, 2], [4, 3, 2], [6, 2, 2], [8, 1, 2], [10, 0, 2]]],
      [[[2, 5, 2], [4, 6, 2], [6, 5, 2], [8, 4, 2], [10, 5, 2]], [[0, 3, 4], [4, 4, 2], [6, 3, 5]], [[2, 4, 2], [4, 5, 2], [6, 4, 2], [8, 3, 2], [10, 4, 2]], [[0, 5, 1], [1, 4, 1], [2, 3, 2], [4, 2, 2], [6, 3, 5]]]],
    // El requinto de la bachata: arpegio que sube y baja, y una vuelta al final de la frase. En el corrido tumbado, carreras de corcheas que caen en el uno.
    bachata: [[[[0, 0, 2], [2, 2, 2], [4, 3, 2], [6, 5, 2], [8, 6, 2], [10, 5, 2], [12, 3, 2], [14, 2, 2]], [[0, 0, 2], [2, 2, 2], [4, 3, 2], [6, 5, 2], [8, 6, 2], [10, 5, 2], [12, 3, 2], [14, 5, 2]], [[0, 1, 2], [2, 2, 2], [4, 4, 2], [6, 5, 2], [8, 7, 2], [10, 5, 2], [12, 4, 2], [14, 2, 2]], [[0, 6, 2], [2, 5, 1], [3, 6, 1], [4, 5, 2], [6, 4, 2], [8, 3, 2], [10, 4, 1], [11, 3, 1], [12, 2, 2], [14, 3, 2]]],
      [[[0, 5, 2], [2, 3, 2], [4, 5, 2], [6, 6, 2], [8, 5, 2], [10, 3, 2], [12, 2, 2], [14, 3, 2]], [[0, 5, 2], [2, 3, 2], [4, 5, 2], [6, 7, 2], [8, 6, 2], [10, 5, 2], [12, 3, 2], [14, 2, 2]], [[0, 4, 2], [2, 2, 2], [4, 4, 2], [6, 5, 2], [8, 4, 2], [10, 2, 2], [12, 1, 2], [14, 2, 2]], [[0, 3, 1], [1, 4, 1], [2, 5, 2], [4, 6, 2], [6, 5, 2], [8, 4, 2], [10, 3, 2], [12, 2, 2], [14, 1, 2]]]],
    tumbado: [[[[2, 2, 2], [4, 3, 2], [6, 4, 2], [8, 5, 2], [10, 6, 2]], [[0, 5, 4], [4, 4, 2], [6, 5, 2], [8, 3, 4]], [[2, 3, 2], [4, 4, 2], [6, 5, 2], [8, 4, 2], [10, 3, 2]], [[0, 4, 2], [2, 3, 2], [4, 2, 2], [6, 1, 2], [8, 2, 2], [10, 3, 2]]],
      [[[0, 6, 4], [4, 5, 2], [6, 6, 2], [8, 5, 2], [10, 4, 2]], [[0, 3, 6], [6, 4, 2], [8, 5, 4]], [[0, 5, 4], [4, 4, 2], [6, 5, 2], [8, 4, 2], [10, 3, 2]], [[0, 2, 2], [2, 3, 2], [4, 4, 2], [6, 3, 2], [8, 2, 4]]]],
    // Un escalón y medio (3.5) es la nota medio tono antes del que sigue: así se entra en el jazz.
    jazz: [[[[2, 3, 2], [4, 4, 2], [6, 4.5, 2], [8, 5, 4], [14, 4, 2]], [[0, 3, 4], [6, 2.5, 2], [8, 3, 2], [10, 4, 2], [12, 5, 3]], [[2, 6, 2], [4, 5, 2], [6, 4, 2], [8, 3, 4], [14, 3.5, 2]], [[6, 3.5, 2], [8, 4, 2], [10, 5, 2], [12, 4, 3]]],
      [[[4, 5, 2], [6, 6, 2], [8, 5, 2], [10, 4, 2], [12, 3, 4]], [[6, 3.5, 2], [8, 4, 6]], [[0, 5, 2], [2, 4, 2], [4, 3, 2], [6, 2.5, 2], [8, 3, 4]], [[6, 3, 2], [8, 2, 7]]]]
  };
  // La moña de los metales: [paso, escalón de la voz de arriba, duración], en dos compases.
  const MONA = [[[2, 2, 1.2], [4, 2, 1.2], [7, 3, 2.6], [11, 3, 1.1], [12, 2, 1.1], [14, 1, 2]], [[2, 1, 1.2], [4, 0, 1.2], [7, 0, 2.6], [11, 0, 1.1], [12, 1, 1.1], [14, 2, 2]]];
  const MONAS = { salsa: MONA, funk: [[[3, 2, .8], [6, 2, 1.2], [14, 1, .7], [15, 2, .8]], [[0, 2, 3], [10, 3, .7], [12, 2, .7], [13, 1, 1.6]]] };
  // Cómo acompaña cada uno: tranquilo en el verso y completo en el coro. Jazz: [paso, duración, fuerza, 1 si se adelanta al acorde que viene].
  // Los demás, un golpe por semicorchea: X fuerte, x normal, m apagado con la palma, g rasguño sin nota.
  const TOQUES = {
    jazz: [[[[0, 2.8, .9], [6, 1, .72]], [[6, 6, .82]], [[2, 1, .62], [6, 3, .82]], [[14, 1.6, .8, 1]], [[4, 1, .62], [10, 3, .8]], [[0, 5, .8]], [[6, 1, .72], [10, 1, .6], [14, 1.6, .82, 1]], [[4, 5, .72]]],
      [[[0, 1, .95], [6, 4, .9]], [[2, 1, .7], [6, 1, .9], [14, 1.6, .92, 1]], [[6, 3, .88], [10, 1, .66]], [[0, 1, .9], [4, 1, .66], [6, 4, .9]], [[2, 1, .7], [6, 5, .92]], [[0, 3, .9], [6, 1, .76], [10, 1, .68], [14, 1.6, .92, 1]], [[4, 1, .7], [6, 3, .9], [12, 1, .66]], [[2, 1, .7], [6, 1, .84], [8, 1, .7], [14, 1.6, .95, 1]]]],
    funk: [['g.g.X.gXg.g.X.g.', 'g.gXg.X.g.gXX.g.'], ['X.gXg.gXg.XgX.gX', 'gXg.X.gXg.XgXgX.']],
    rock: [['X.m.m.X.m.m.m.m.', 'X.m.m.X.X.m.m.X.'], ['X...x.X...x.X.x.', 'X...x.X.X...X.X.']],
    pop: [['X...x.x...x.x.x.', 'X...x.x...x.x...'], ['X..gx.x.g.x.X.xg', 'X..gx.x.g.x.X.x.']]
  };
  const ladder = (pcs, from) => { const out = []; for (let m = from; m < from + 30 && out.length < 8; m++) if (pcs.has(mod(m))) out.push(m); return out; };
  // Con un acorde mayor, menor o de séptima, la frase usa además las notas de paso que siempre le quedan bien.
  const has3 = (c) => c.tones.includes(mod(c.r + 3)) && !c.tones.includes(mod(c.r + 4));
  const steps5 = (c) => { const has = (i) => c.tones.includes(mod(c.r + i)), more = has(3) && has(7) ? [5, 10].filter((i) => i === 5 || !(has(11) || has(9))) : has(4) && has(7) && !has(10) ? [2, 9] : []; return new Set([...c.tones, ...more.map((i) => mod(c.r + i))]); };
  // Quien raspa es otro músico: así se baja la guacharaca sin tocar los tambores.
  const quien = (lane) => (RASPA.has(lane) ? 'raspa' : 'perc'), raspan = (style) => { const P = (B[style] || {}).perc; return !!P && [P, P.siempre, P.verso, P.coro, P.remate].some((x) => x && Object.keys(x).some((l) => RASPA.has(l))); };
  // La percusión de un compás: lo de siempre, lo del verso o el coro, y el remate cada cuatro compases.
  function percAt(style, section, bar, s) {
    const P = (B[style] || {}).perc, out = []; if (!P) return out; if (!P.siempre) { Object.entries(P).forEach(([lane, hits]) => { const h = hits.find((x) => x[0] === s); if (h) out.push([lane, h[1]]); }); return out; }
    return RIT.manos(style, energy(section) >= 1, bar, s);
  }
  const ARP = [0, 2, 3, 1, 2, 4, 3, 1], MONTUNO = [0, 2, 3, 5, 7, 9, 11, 13, 15];
  const ENERGY = { intro: .74, outro: .7, prechorus: .94, chorus: 1.06, bridge: .88, interlude: .9, solo: 1 };

  const energy = (section) => ENERGY[section] || (/^chorus/.test(section || '') ? 1.06 : .86);

  let parse = null, mapas = null;
  const info = {}, chordOf = (name) => {
    if (info[name] !== undefined) return info[name]; const c = parse(name); if (!c) return (info[name] = null);
    const r = c.root, t = [...c.tones], has = (...i) => i.find((x) => t.includes(mod(r + x))), slash = String(name).match(/\/([A-G][#b]?)$/), low = slash && parse(slash[1]);
    return (info[name] = { r, low: low ? low.root : r, tones: t, third: has(4, 3, 5, 2) || 4, fifth: has(7, 6, 8) || 7, seventh: has(10, 11, 9) || (c.kind === 'minor' || c.kind === 'dom' ? 10 : 12) });
  };
  const bassNote = (pc) => 28 + mod(pc - 4);

  // Acorde de teclado: sin la raíz si ya la lleva el bajo, y en la inversión más cercana a la anterior.
  function keysVoice(c, center, prev) {
    let pcs = [...c.tones]; if (pcs.length > 3) pcs = pcs.filter((p) => p !== c.r); if (pcs.length > 4) pcs = pcs.filter((p) => p !== mod(c.r + c.fifth)); pcs = pcs.slice(0, 5);
    const up = pcs.slice().sort((a, b) => a - b); let best = null;
    for (let i = 0; i < up.length; i++) for (let o = 3; o < 7; o++) { const v = up.map((_, k) => up[(i + k) % up.length] + 12 * (o + (i + k >= up.length ? 1 : 0))), mid = v.reduce((a, b) => a + b, 0) / v.length, move = prev ? v.reduce((s, m) => s + Math.min(...prev.map((p) => Math.abs(p - m))), 0) / v.length : 0, cost = Math.abs(mid - center) * (prev ? .7 : 1) + move; if (!best || cost < best.cost) best = { v, cost }; }
    return best.v;
  }
  // El color del género: al acorde sencillo se le suman la séptima, la novena o la trecena que caben en la canción (se mira qué notas trae).
  function colored(c, kind, mem, next) {
    const has = (i) => c.tones.includes(mod(c.r + i)), pcs = new Set((mem.heard || []).flatMap((n) => chordOf(n).tones)), sung = (i) => pcs.has(mod(c.r + i)), more = [], nine = () => { if (sung(2) || !sung(1)) more.push(2); };
    if (c.tones.length > 4 || !has(7) || has(3) === has(4)) return c;
    if (has(3)) { if (!has(10) && !has(11) && !has(9)) more.push(10); nine(); }
    else if (has(10)) { if (kind === 'jazz' && next && next.r === mod(c.r + 5) && next.tones.includes(mod(next.r + 3))) more.push(1); else { nine(); if (kind === 'jazz') more.push(9); } }
    else if (has(11)) nine();
    else if (sung(10) && !sung(11)) more.push(10, 2); else if (kind === 'jazz' && sung(11) && !sung(10)) more.push(11, 2); else more.push(9, 2);
    return { ...c, tones: [...new Set([...c.tones, ...more.map((i) => mod(c.r + i))])] };
  }
  // El tiple no toca el acorde del piano: lo arma en sus cuatro órdenes.
  const voiceFor = (name, inst, center, prev, rich) => (TIPLE.is(inst) ? TIPLE.chord(inst, (rich || chordOf(name)).tones.map((t, i) => t + (t === (rich || chordOf(name)).r ? 48 : 60))) : otherVoice(name, inst, center, prev, rich));
  function otherVoice(name, inst, center, prev, rich) {
    if (rich) return keysVoice(rich, center, prev); const c = chordOf(name), kind = GUITARS[inst] ? 'guitar' : inst === 'ukulele' ? 'ukulele' : null, plain = String(name).split('/')[0], maps = kind && mapas ? mapas(plain, kind) : [];
    if (maps.length) { const open = kind === 'guitar' ? [64, 59, 55, 50, 45, 40] : [69, 64, 60, 67], all = maps.map((m) => m.frets.map((f, i) => (f === 'X' || f == null ? null : open[i] + Number(f))).filter((x) => x != null).reverse()), at = (v) => v.reduce((a, b) => a + b, 0) / v.length; return prev ? all.reduce((a, b) => (Math.abs(at(b) - at(prev)) + 2 < Math.abs(at(a) - at(prev)) ? b : a)) : all[0]; }
    return keysVoice(c, center, prev);
  }

  // Qué suena en esta semicorchea. o: style, step, bar, section, chord, next, left (semicorcheas hasta el cambio), since (desde que empezó el acorde),
  // mine (instrumento elegido), notes (sus notas, con el mapa del Chart), steps y ghost (golpes del ritmo), cast (instrumento por músico), mem (memoria entre pasos).
  function events(o) {
    const S = B[o.style] || B.pop, c = chordOf(o.chord), out = [], s = o.step, N16 = S.pasos || 16; // semicorcheas del compás
    const manos = (en) => { descarga(); if (S.perc) percAt(o.style, o.section, o.bar || 0, s).filter(([lane]) => (o.cast || {})[quien(lane)]).forEach(([lane, v]) => out.push({ role: quien(lane), lane, vel: clamp(v * (.8 + en * .2) * (S.mano ? 1 + .07 * Math.sin((o.bar || 0) * 7.3 + s * 2.1 + lane.length) : 1), .05, 1), off: S.mano ? Math.max(0, .007 + (S.mano[lane] || 0) + .004 * Math.sin((o.bar || 0) * 5.1 + s * 3.7 + lane.length)) : 0 })); };
    // La batería entra solo entre partes: un redoble («trrr», r son dos golpes por semicorchea) o una descarga de bajos seguidos, por turnos.
    function descarga() {
      const bar = o.bar || 0; if (!S.descarga || !(o.cast || {}).perc || o.section === 'outro' || !(bar % 8 === 7 || o.section === 'intro' && bar % 4 === 3)) return; const V = { o: .25, x: .36, X: .46, r: .26, R: .35 }, half = 7.5 / (o.bpm || 95);
      Object.entries(S.descarga[o.section === 'intro' || energy(o.section) < 1 ? 0 : 1]).forEach(([lane, l]) => { const k = l[s], v = V[k]; if (!v) return; const sube = 1 + .5 * s / N16; out.push({ role: 'perc', lane, vel: v * sube, off: .004 }); if (k === 'r' || k === 'R') out.push({ role: 'perc', lane, vel: v * sube * .82, off: .004 + half }); });
    }
    if (!c) { if (o.ritmo) manos(energy(o.section)); return out; } // «Solo el ritmo»: sin acorde, las manos siguen
    const mem = o.mem || {}, next = o.next && chordOf(o.next), en = energy(o.section), cast = o.cast || {}, left = Math.max(1, o.left || N16 - s), odd = (o.bar || 0) % 2;
    if (mem.chord !== o.chord) { mem.chord = o.chord; mem.v = mem.v || {}; mem.fresh = {}; mem.heard = [o.chord, ...(mem.heard || []).filter((n) => n !== o.chord)].slice(0, 8); }
    const rich = S.color ? colored(c, S.color, mem, next) : null;
    const voice = (role, inst, center) => { if (!mem.fresh[role]) { mem.v[role] = voiceFor(o.chord, inst, center, mem.v[role], rich); mem.fresh[role] = 1; } return mem.v[role]; };
    const put = (role, inst, midi, dur, vel, off) => out.push({ role, inst, midi, dur: Math.max(.2, Math.min(dur, left - .06)), vel: clamp(vel * en * (S.nivel?.[role] || 1), .06, 1), off: off || 0 });
    // El acordeón de botones no aprieta acordes como un piano: pica los pitos de a dos, en terceras y sextas, repica y adorna.
    const pitos = (role, v, dur, vel) => {
      const six = 15 / (o.bpm || 95), pc = [...new Set(v.map((m) => mod(m)))], up = []; for (let m = 65; m <= 86; m++) if (pc.includes(mod(m))) up.push(m);
      const k = (s / 2 + (o.bar || 0) * 3) % 4 | 0, i = Math.min(up.length - 2, 2 + [0, 1, 2, 1][k]), pair = [up[i], up[i + 1]], long = dur > 3; pair.forEach((m) => put(role, 'acordeon', m, long ? dur : Math.min(dur, .8), vel * 1.05));
      if (long) { put(role, 'acordeon', pair[1] + 2, .3, vel * .8); return; } if (s % 4 === 2) pair.forEach((m) => put(role, 'acordeon', m, .7, vel * .8, six)); else if (s % 8 === 4) put(role, 'acordeon', up[i + 2] || pair[1], .7, vel * .8, six);
    };
    // El tiple acompaña con su propia mano (js/tiple.js, hand), no con el patrón de la guitarra o el piano. Un estilo que traiga su `golpe` manda sobre ella.
    const tiple = (role, inst, notes) => TIPLE.hand(inst, o.style, s, notes, !o.since, o.bar || 0).forEach((n) => put(role, inst, n.midi, n.dur, n.vel, n.off)), suyo = (inst) => TIPLE.is(inst) && !S.golpe;
    const strum = (role, inst, v, dur, vel, up) => { if (TIPLE.is(inst)) { if (v.length > 2 && !S.golpe) dur = Math.max(dur, 8); } if (inst === 'acordeon' && v.length > 2) return pitos(role, v, dur, vel); if (inst === 'pluck' || inst === 'stab') vel *= .72; const g = GUITARS[inst] || inst === 'ukulele' || inst === 'banjo' || TIPLE.is(inst), list = g && up ? v.slice(-4).reverse() : v; list.forEach((m, i) => put(role, inst, m, dur, vel * (g && up ? .85 : 1) * (role !== 'tu' && !g && i === list.length - 1 ? 1.1 : 1), i * (g ? .011 : .003))); };
    const until = (steps) => { const n = steps.find((x) => x > s); return (n == null ? N16 + steps[0] : n) - s; };
    // Un golpe con cuerda puntea en vez de rasguear: 1 es la más gruesa; 'R', la raíz con su octava; '5', la quinta; '3', la tercera en sus dos cuerdas.
    // El golpe del tiple, con su mano y su apagado. Una guitarra que lo lleve hace lo mismo.
    const pulsa = (notas, q) => { const v = [...notas].sort((a, b) => a - b); if (typeof q === 'number') return [v[Math.min(q, v.length) - 1]]; const de = (i) => v.filter((m) => mod(m) === mod(c.r + i)), root = de(0)[0] ?? v[0]; return q === 'R' ? [root, ...de(0).slice(1, 2)] : q === '3' ? (de(c.third).length ? de(c.third).slice(0, 2) : v.slice(-1)) : [de(c.fifth).find((m) => m > root) ?? v[Math.min(2, v.length - 1)]]; }, golpe = (role, inst, v, k, toca = S.golpe) => { const h = toca.find((x) => x[0] === s); if (!h) return; const [, dur, f, up, mute, cuerda] = h; if (S.golpeCoro && inst === 'guitarElectric' && !cuerda) { if (!mute) v.slice(-2).forEach((m, i) => put(role, inst, m, dur, f * k, i * .006)); return; } // la eléctrica lleva los mismos tiempos, sin rasgar
      if (cuerda) { pulsa(v, cuerda).forEach((m, i) => put(role, inst, m, dur, f * k * (i ? .8 : 1.15), i * .006)); return; } strum(role, inst, v, dur, f * k, !!up); if (mute) v.forEach((m, i) => put(role, inst, m, .26, .8 * k, i * .0095)); }, rasguea = (inst) => inst === 'tiple' || !!GUITARS[inst];

    if (suyo(cast.tu) && o.notes && o.notes.length > 2) tiple('tu', cast.tu, o.notes);
    else if (TIPLE.is(cast.tu) && o.notes) o = { ...o, notes: TIPLE.chord(cast.tu, o.notes) };
    // En la cumbia, quien toca gaita o millo no rasguea acordes: lleva la melodía (abajo, por turnos) o marca con la macho.
    const canta = S.turno && [].concat(S.adorno[0]).includes(cast.tu), marca = S.turno && cast.tu === 'gaitaMacho';
    if (cast.tu && !canta && !marca && !(suyo(cast.tu) && o.notes && o.notes.length > 2) && o.notes && o.notes.length) {
      if (S.golpe && rasguea(cast.tu)) golpe('tu', cast.tu, S.golpeCoro ? [...o.notes].sort((a, b) => a - b) : o.notes, .54);
      else if ((o.steps || []).includes(s)) strum('tu', cast.tu, o.notes, Math.min(until(o.steps) * S.tu[0], S.tu[1]), s % (N16 === 12 ? 6 : 8) === 0 ? .5 : .43, s % 4 === 2);
      else if ((o.ghost || []).includes(s)) strum('tu', cast.tu, o.notes.length > 2 ? [o.notes[0], o.notes[o.notes.length - 1]] : o.notes, .5, .2);
      // El acorde nuevo siempre se oye, aunque el ritmo no tenga golpe ahí.
      else if (!o.since && !(o.steps || []).some((x) => x > s && x <= s + 2)) strum('tu', cast.tu, o.notes, Math.min(3, left), .38);
    }

    if (cast.bajo) {
      const R = bassNote(c.low), root = bassNote(c.r), N = next ? bassNote(next.low) : R, tone = { R, 8: R + 12, 3: root + c.third, 5: root + c.fifth, 6: root + 9, 7: root + c.seventh, N }, alta = { '3a': 12 + c.third, '5a': 12 + c.fifth }, lineas = S.bajoCoro && en >= 1 ? S.bajoCoro : S.bajo.slice(1), near = (m) => { while (m > 45) m -= 12; while (m < 28) m += 12; return m; };
      const step = (toward) => { const t = N; return toward === t ? near(root + c.fifth) : near(toward < t ? t - 1 : t + 1); };
      const hit = S.bajo[1] === 'caminante' ? null : lineas[(o.bar || 0) % lineas.length].find((b) => b[0] === s);
      if (S.bajo[1] === 'caminante') {
        // Camina: raíz, dos notas que cambian de compás en compás y, antes del cambio, medio tono hacia el acorde que viene. Siempre a la octava más cercana.
        if (s % 4 === 0) {
          const beat = Math.round((o.since || 0) / 4), last = left <= 4, sv = c.seventh === 12 ? 9 : c.seventh, way = [[c.third, c.fifth, sv], [c.fifth, sv, c.fifth], [c.third, c.fifth, 12], [sv, c.fifth, c.third]][((o.bar || 0) * 3 + c.r) % 4], close = (m) => { const l = left <= 8 ? ((mem.low || 36) + 2 * N) / 3 : mem.low || 36; return [m - 12, m, m + 12].filter((x) => x >= 28 && x <= 48).reduce((a, b) => (Math.abs(b - l) < Math.abs(a - l) && b !== l ? b : a)); };
          const m = beat === 0 ? R : last ? step(mem.low || R) : close(near(root + way[(beat - 1) % 3])); mem.low = m; put('bajo', cast.bajo, m, 3.8, beat % 2 ? .82 : .76);
        } else if (s === 6 && (o.bar || 0) % 8 === 5 && mem.low && o.since > 4) put('bajo', cast.bajo, mem.low, .8, .42);
      } else if (hit) {
        const changes = left <= N16 - s, k = hit[1]; let m = k === 'A' ? (changes ? step(R) : near(root + c.fifth)) : k === 'N' ? (changes ? N : R) : k === '8' ? R + 12 : alta[k] ? root + alta[k] - (root + alta[k] > 55 ? 12 : 0) : near(tone[k]); if (!o.since && k !== 'N' && s !== 14) m = R;
        put('bajo', cast.bajo, m, k === 'N' ? Math.max(hit[2], left) : hit[2], hit[3] * .86); if (k === 'N' && changes) out[out.length - 1].dur = hit[2] + 1.2;
      } else if (!o.since && !(S.bajo[0] === 'bass' && o.style === 'salsa') && s % N16) put('bajo', cast.bajo, R, 2, .7);
      else if (!o.since && !o.bar && o.first && N16 === 16) put('bajo', cast.bajo, R, 2.6, .8);
    }

    const macho = (role) => { const i = [0, 3, 4, 6, 8, 11, 12, 14].indexOf(s), L = ladder(new Set([c.r, mod(c.r + c.fifth)]), odd ? 62 : 64); if (i >= 0) put(role, 'gaitaMacho', L[i % 4 === 2 ? 0 : 1], s % 4 === 3 ? .9 : 1.8, .5); };
    if (marca) macho('tu');
    const arp = (role, inst, v, len, vel, octave) => { const all = [...v, ...v.slice(0, 2).map((m) => m + 12)], i = mem['i' + role] = o.since ? (mem['i' + role] || 0) + 1 : 0; put(role, inst, all[ARP[i % 8] % all.length] + octave, len, vel); };
    if (cast.acomp && S.acomp) {
      const [, steps, cut, max, alt] = S.acomp, inst = cast.acomp, v = voice('acomp', inst, 63), list = odd && alt ? alt : steps;
      if (suyo(inst)) tiple('acomp', inst, c.tones.map((t) => t + (t === c.r ? 48 : 60)));
      else if (inst === 'gaitaMacho') macho('acomp');
      else if (steps === 'golpe') { if (!S.golpeCoro || !rasguea(cast.tu)) golpe('acomp', inst, v, .52); else if (en >= 1) golpe('acomp', inst, v, .52, S.golpeCoro); } // con golpeCoro, la segunda guitarra espera al coro
      else if (steps === 'galope') {
        const R = 40 + mod(c.r - 4), v = [R, R + c.fifth, R + 12], ring = en >= 1 ? (odd ? [0, 6, 12] : [0]) : [0, 6, 8];
        if (!o.since || ring.includes(s)) v.forEach((m, i) => put('acomp', inst, m, en >= 1 ? 1.9 : (ring.find((x) => x > s) || 16) - s, .62, i * .004)); else if (en >= 1 && [2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].includes(s)) [R, R + c.fifth].forEach((m) => put('acomp', inst, m, .62, s % 4 ? .34 : .44));
      }
      else if (steps === 'toque') {
        const T = TOQUES[cut][en >= 1 ? 1 : 0], line = T[(o.bar || 0) % T.length];
        if (cut === 'jazz') {
          const h = line.find((x) => x[0] === s), late = !o.since && s && !line.some((x) => x[0] >= s && x[0] < s + 3);
          if (h && h[3] && next && left <= 2) keysVoice(colored(next, S.color, mem), max, v).forEach((m, i) => put('acomp', inst, m, h[1], h[2] * .56, i * .004)); else if (h || late) strum('acomp', inst, voice('acomp', inst, max), h ? h[1] : 3, (h ? h[2] : .8) * .56);
        } else {
          let k = line[s]; if (!o.since && k !== 'X') k = 'X'; const long = () => { let n = 1; while (s + n < 16 && line[s + n] === '.') n++; return n; }, hard = k === 'X' ? 1 : .8;
          if (cut === 'rock' && GUITARS[inst]) { const R = 40 + mod(c.r - 4), P = [R, R + c.fifth, R + 12]; if (k === 'm') P.slice(0, 2).forEach((m) => put('acomp', inst, m, .7, s % 4 ? .34 : .42)); else if (k !== '.') (en >= 1 ? [...P, R + 12 + c.third] : P).forEach((m, i) => put('acomp', inst, m, long() * .95, .6 * hard, i * .006)); }
          else if (cut === 'funk') { const w = voice('acomp', inst, max).slice(-3); if (k === 'g') { if (GUITARS[inst]) w.forEach((m, i) => put('acomp', inst, m, .2, .13, i * .003)); } else if (k !== '.') strum('acomp', inst, w, .75, s % 8 === 4 ? .56 : .48, s % 2 === 1); }
          else if (k === 'g') { if (GUITARS[inst]) strum('acomp', inst, v.slice(-3), .3, .16, true); } else if (k !== '.' && k !== 'm') strum('acomp', inst, v, Math.min(4, long() + .6), .52 * hard, s % 4 === 2);
        }
      }
      else if (steps === 'arpegio') { if (s % 2 === 0) arp('acomp', inst, v, cut * 2.4, s % 8 ? .42 : .55, 0); }
      else if (steps === 'montuno') {
        if (MONTUNO.includes(s)) {
          const k = MONTUNO.indexOf(s), L = ladder(new Set(c.tones.length > 4 ? [c.r, mod(c.r + c.third), mod(c.r + c.fifth)] : c.tones), 55), strong = [0, 3, 7, 11, 15].includes(s);
          // El piano: octavas en los golpes de la clave y terceras entre medio. El tres (y los demás), su guajeo de una sola voz.
          if (inst === 'piano') { if (strong) [0, 12, 24].forEach((d) => put('acomp', inst, L[0] + d, 1.2, d ? .5 : .4)); else [L[1], L[2]].forEach((m) => [0, 12].forEach((d) => put('acomp', inst, m + d, .95, .34))); }
          else put('acomp', inst, L[[0, 1, 2, 1, 0, 1, 2, 3, 2][k]] + (inst === 'tres' ? 12 : 0), 1.5, strong ? .6 : .48);
        }
      } else if (list.includes(s)) strum('acomp', inst, v, Math.min(until(list) * cut, max), s % 8 ? .4 : .48, s % 4 === 2);
    }
    // Los adornos esperan: en los versos entran de a poco y en el coro van completos.
    if (S.turno && (cast.adorno || canta)) {
      // Cumbia: la gaita hembra canta cuatro compases y la flauta de millo le contesta. En el verso, cada una toca la segunda mitad, para no pisar a quien canta. Si alguna es la tuya, empiezas tú y la otra contesta.
      const bar = o.bar || 0; if (!s && bar % 4 === 0) { mem.turno = (mem.turno == null ? -1 : mem.turno) + 1; mem.raiz = null; } const turn = mem.turno == null ? Math.floor(bar / 4) : mem.turno, mine = canta && turn % 2 === 0, free = mine || en >= 1 || ['intro', 'interlude', 'outro'].includes(o.section);
      if (!mem.raiz) mem.raiz = { r: 62 + mod(c.r - 2), five: has3(c) ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9] };
      const n = (free || bar % 4 > 1) && FRASES[S.adorno[2]][Math.floor(turn / 2) % 2][bar % 4].find((x) => x[0] === s);
      if (n) {
        const k = Math.ceil(n[1]), home = (m) => c.tones.includes(mod(m)), near = (m) => [m, m - 1, m + 1, m - 2, m + 2, m - 3, m + 3].find(home); let m = mem.raiz.r + mem.raiz.five[k % 5] + 12 * Math.floor(k / 5) - (n[1] % 1 ? 1 : 0);
        // En el pulso y en las largas, nota del acorde. De paso, cualquiera de la escala que no choque.
        if (!home(m) && ((s % 4 === 0 && n[2] > 1) || n[2] > 3 || (!(n[1] % 1) && (home(m - 1) || home(m + 1))))) m = near(m) ?? m;
        const who = mine ? cast.tu : !canta && cast.turno && turn % 2 ? cast.turno : cast.adorno;
        if (who) put(mine ? 'tu' : 'adorno', who, m, n[2] * .95, (n[2] > 3 ? .9 : .82) * (mine ? .55 : 1));
      }
    } else if (cast.adorno && S.adorno && S.adorno[1] === 'frase') {
      // En el verso solo contesta en el último compás de cada cuatro (el acordeón vallenato, también al final del segundo), para no pisar a quien canta.
      // Con «coro», en el coro otro instrumento contesta la segunda mitad.
      const bar = o.bar || 0, inst = S.coro && cast.turno && en > 1 && bar % 4 > 1 ? cast.turno : cast.adorno, free = S.sigue || en >= 1 || ['intro', 'interlude', 'outro'].includes(o.section), n = (free || bar % 4 === 3 || S.pitos && bar % 4 === 1 && s >= N16 / 2) && FRASES[S.adorno[2]][Math.floor(bar / 4) % 2][bar % 4].find((x) => x[0] === s);
      if (n) { const L = ladder(steps5(c), S.adorno[3]), home = (m) => c.tones.includes(mod(m)); let m = L[Math.min(Math.ceil(n[1]), L.length - 1)] - (n[1] % 1 ? 1 : 0); if ((s % 4 === 0 || n[2] > 3) && !home(m)) m = L.filter(home).reduce((p, q) => (Math.abs(q - m) < Math.abs(p - m) ? q : p)); const low = inst === 'tuba' ? 24 : 0; put('adorno', inst, m - low, S.suena && inst === cast.adorno && home(m) ? Math.max(S.suena, n[2] * .95) : n[2] * .95, n[2] > 3 ? .56 : .5); if (!low && (inst === 'acordeon' && !(S.pitos && n[2] < 3) || S.dos)) { const up = L.concat(L.map((x) => x + 12)).find((x) => x > m + 2 && x < 89 && home(x)); if (up) put('adorno', inst, up, n[2] * .95, .4); } }
      // La mano izquierda del acordeón de botones: pitos de bajo con su octava, muy suaves, solo mientras la derecha frasea.
      const zurda = S.zurda && inst === 'acordeon' && (free || bar % 4 === 3 || bar % 4 === 1 && s >= N16 / 2) && S.zurda[bar % S.zurda.length].find((x) => x[0] === s);
      if (zurda) { const raiz = 45 + mod(c.r - 9), m = zurda[1] === '5' ? raiz + c.fifth - (raiz + c.fifth > 57 ? 12 : 0) : raiz + (zurda[1] === '8' ? 12 : 0); put('adorno', inst, m, zurda[2], .2); if (m < 49) put('adorno', inst, m + 12, zurda[2], .12); }
    } else if (cast.adorno && S.adorno && S.adorno[1] === 'mona') {
      const bar = o.bar || 0, inst = cast.adorno, h = MONAS[S.adorno[2] || 'salsa'][bar % 2].find((x) => x[0] === s && (en >= 1 || (bar % 4 === 3 && s > 8)));
      // La fuerza escoge la grabación: golpe corto o nota larga. A los cuatro compases del coro entran las trompetas encima.
      if (h) { const L = ladder(new Set((rich || c).tones), 53), v = [h[1] + 2, h[1] + 1, h[1]].map((i) => L[i]).filter(Boolean); if (en >= 1 && bar % 8 > 3) v.push(...v.slice(0, 2).map((m) => m + 12)); v.forEach((m, i) => put('adorno', inst, m, h[2] * .92, h[2] > 2 ? .42 : i > 2 ? .54 : .6, i * .004)); }
    } else if (cast.adorno && S.adorno) {
      const [, kind, steps, every, len, up = 1] = S.adorno, inst = cast.adorno, big = en >= 1, turn = kind === 'arpegio' && every === 1 ? (big || (o.bar || 0) % 4 > 1) : (o.bar || 0) % (big ? Math.max(1, every / 2) : every) === (big ? 0 : every - 1), v = turn && voice('adorno', inst, kind === 'arpegio' ? 69 : inst === 'metales' || inst === 'trombones' ? 67 : 65);
      if (turn && kind === 'arpegio' && steps.includes(s)) arp('adorno', inst, v, len || 1, (s % 4 ? .36 : .46) * up, GUITARS[inst] ? 0 : 0);
      else if (turn && kind !== 'arpegio') { const h = steps.find((x) => x[0] === s); if (h) strum('adorno', inst, v, h[1], kind === 'golpe' ? .5 : .36); }
    }
    if (cast.colchon && S.marca) {
      // marca: un compás, o varios que se turnan. Los metales de la banda solo contestan en el verso (marcaVerso).
      const suelto = en >= 1 || ['intro', 'interlude', 'outro'].includes(o.section), M = S.marcaVerso && !suelto ? S.marcaVerso : S.marca, h = (Array.isArray(M[0]?.[0]) || !M[0]?.length ? M[(o.bar || 0) % M.length] : M).find((x) => x[0] === s); if (h) strum('colchon', cast.colchon, voice('colchon', cast.colchon, S.marcaVerso ? 62 : 57).slice(-4), h[1], h[2], false);
    }
    else if (cast.colchon && (s === 0 || !o.since)) { const v = voice('colchon', cast.colchon, 65); v.forEach((m) => put('colchon', cast.colchon, m, left, .4)); }
    manos(en);
    return out;
  }
  // Los músicos que llevan arpegiador dejan lo que tocan siempre y recorren el acorde (js/sintetizador.js). own: lo que la persona cambió, por músico.
  const ARPEGIAN = { tu: 62, bajo: 40, acomp: 60, adorno: 67, colchon: 62 };
  function arps(o, cast, own) {
    const c = chordOf(o.chord), out = []; if (!c) return out; const mem = o.mem || {}, left = Math.max(1, o.left || 16 - o.step), six = 15 / (o.bpm || 95), en = energy(o.section); if (mem.arpOf !== o.chord) { mem.arpOf = o.chord; mem.arp = {}; }
    for (const [role, at] of Object.entries(ARPEGIAN)) {
      const a = cast[role] && own[role]?.arp; if (!a) continue; const R = bassNote(c.low), v = mem.arp[role] || (mem.arp[role] = role === 'bajo' ? [R, R + c.fifth, R + 12] : keysVoice({ ...c, tones: c.tones.slice(0, 4) }, at));
      SIN.arpegio(a, v, (o.bar || 0) * (o.pasos || 16) + o.step, o.since || 0).forEach((n) => out.push({ role, inst: cast[role], midi: n.midi, dur: Math.max(.12, Math.min(n.dur, left - n.at - .06)), vel: clamp(n.vel * en, .06, 1), off: n.at * six }));
    }
    return out;
  }
  const swing = (style, s, bpm) => { const S = B[style] || {}, six = 15 / (bpm || 95); return (S.sw8 && s % 4 === 2 ? S.sw8 : S.sw8 && s % 2 ? S.sw8 / 2 : S.sw16 && s % 2 ? S.sw16 : 0) * six; };
  // La banda se arma alrededor del instrumento de quien toca: nunca pone dos iguales.
  function castFor(style, mine, own) {
    const S = B[style] || B.pop, o = own || {}, first = (l) => l.find((x) => !same(x, mine)) || l[0], pick = (r, d) => { const i = o[r] && o[r].inst; return i && (!SIN?.esMio(i) || !SIN.has || SIN.has(i)) ? i : d; }; // un sonido propio que ya no está: vuelve el del estilo
    const out = { tu: SIN?.esMio(o.tu?.inst) ? pick('tu', mine) : mine === 'drums' || BASSES.some((b) => b[0] === mine) ? null : mine, bajo: pick('bajo', BASSES.some((b) => b[0] === mine) ? mine : S.bajo[0]), acomp: S.acomp ? pick('acomp', S.solo && (mine === 'drums' || S.acomp[0].includes(mine) || S.adorno[0].includes(mine) || BASSES.some((b) => b[0] === mine)) && !same(S.solo, mine) ? S.solo : first(S.acomp[0])) : null, adorno: S.adorno ? pick('adorno', first([].concat(S.adorno[0]))) : null, colchon: pick('colchon', S.fondo ? first([].concat(S.fondo)) : null), perc: S.perc ? 1 : null, raspa: raspan(style) ? 1 : null };
    // El que se turna con el de los adornos, si nadie los cambió y no es el que toca quien practica.
    if (S.turno && !S.adorno[0].includes(mine) && out.adorno === [].concat(S.adorno[0])[0] && !same(S.turno, mine)) out.turno = S.turno; if (S.coro && S.coro !== mine && !(o.adorno && o.adorno.inst)) out.turno = S.coro; return out;
  }
  // Los músicos que se pueden invitar en la cabina: los que tiene ese estilo. De a tres, solo los que saben llevar ese compás.
  // Aquí tampoco hay dos invitados con el mismo instrumento.
  const hire = (style, mine) => { const S = B[style] || B.pop, c = castFor(style, mine || '', {}); if (c.adorno && c.adorno === c.acomp) { const l = [].concat(S.adorno[0]).filter((x) => x !== c.acomp); c.adorno = l.find((x) => !same(x, mine)) || l[0] || 'violin'; } if (c.colchon && (c.colchon === c.acomp || c.colchon === c.adorno)) c.colchon = [].concat(S.fondo || [], 'cuerdas').find((x) => x !== c.acomp && x !== c.adorno); return c; };
  const SEATS = ['drums', 'perc', 'raspa', 'bajo', 'acomp', 'adorno', 'colchon'], roster = (style, mine, meter = 4) => { const S = B[style] || B.pop, c = hire(style, mine); return SEATS.filter((r) => (r === 'drums' ? !S.sinKit || meter === 3 && !S.pasos : c[r]) && (meter !== 3 || S.pasos || !['perc', 'raspa', 'adorno'].includes(r))).map((r) => ({ role: r, inst: ['drums', 'perc', 'raspa'].includes(r) ? '' : c[r], turno: r === 'adorno' && c.turno || '' })); };
  // El distorsionador de las guitarras de metal: todas las cuerdas entran juntas y la caja recorta el filo.
  // force: 1 es metal; un tercio, un amplificador de rock apretado.
  function dirty(c, to, force = 1) {
    const i = c.createGain(), hp = c.createBiquadFilter(), sh = c.createWaveShaper(), mid = c.createBiquadFilter(), cab = c.createBiquadFilter(), cab2 = c.createBiquadFilter(), o = c.createGain(), w = new Float32Array(2049); for (let k = 0; k < w.length; k++) { const x = k / 1024 - 1; w[k] = Math.tanh(x * 3.2 + .12) - Math.tanh(.12); }
    i.gain.value = 9 * force; hp.type = 'highpass'; hp.frequency.value = 95; sh.curve = w; sh.oversample = '4x'; mid.type = 'peaking'; mid.frequency.value = 850; mid.gain.value = 3; mid.Q.value = .7; cab.type = cab2.type = 'lowpass'; cab.frequency.value = 4600; cab2.frequency.value = 5400; o.gain.value = .2; [i, hp, sh, mid, cab, cab2, o, to].reduce((a, b) => (a.connect(b), b)); return i;
  }
  // Qué piezas toca la percusión de un estilo, con la raspa incluida.
  const manosDe = (style) => { const P = B[style]?.perc || {}; return [...(P.siempre ? Object.values(P).flatMap((x) => Object.keys(x)) : Object.keys(P)), ...(B[style]?.descarga || []).flatMap((x) => Object.keys(x))]; };
  const API = { manosDe, raspan, quien, voicing: (name, inst, center, prev) => (chordOf(name) ? voiceFor(name, inst, center, prev) : []), chord: (n) => chordOf(n), arps, ARPEGIAN, energy, pcs: (n) => { try { return chordOf(n).tones; } catch (_) { return []; } }, colored: (n, kind, mem, next) => colored(chordOf(n), kind, mem, next && chordOf(next)), LEVEL, PAN, events, percAt, dirty, castFor, hire, roster, swing, BANDS: B, KEYS, BASSES, ROLES, use(p, m) { parse = p; mapas = m; } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // ── Sonido ──
  const KEY = 's936_orquesta_v1', $ = (q) => document.querySelector(q);
  API.use((n) => root.Studio936Acordes.parse(n), (n, i) => (root.Studio936Mapas ? root.Studio936Mapas.find(n, i) : []));
  let tanteo = null; // el sonido que se está probando dentro de la canción: { role, inst }
  let state = null, strips = {}, pump = null, mem = {}, solo = null, panel = null;
  function load() { try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { state = {}; } if (state.loops) state.loops = Lp()?.clean(state.loops); enlista(); return state; }
  const st = () => state || load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st())); } catch (_) {} };
  const bridge = () => root.Studio936AppBridge, ctx = () => root.__studio936AudioCtx, on = () => (full || st().off !== true) && !!(bridge() && bridge().connectOut && ctx());
  const own = (style) => (st().styles || {})[style] || {}, part = (style, role) => own(style)[role] || role === 'raspa' && own(style).perc || {}; // una canción de antes, con la percusión bajada, trae también la raspa bajada
  function setPart(style, role, patch) { const all = st().styles || (state.styles = {}), s = all[style] || (all[style] = {}); if (role === 'perc' && !s.raspa && raspan(style)) s.raspa = { ...s.perc }; s[role] = Object.assign({}, s[role] || (role === 'raspa' ? s.perc : null), patch); save(); level(style); }
  const mine = () => { const s = document.getElementById('instrumentSelect'); return (s && s.value) || 'piano'; };
  const styleNow = () => { const s = document.getElementById('styleSelect'), v = s && s.value; return B[v] ? v : 'pop'; };
  // El mezclador de siempre también manda: su bajo, sus acordes y su batería.
  const channel = { bajo: 'bass', perc: 'drums', raspa: 'drums', drums: 'drums' };
  // Practicar: qué se calla sin tocar la mezcla de la canción.
  // La energía de la canción (js/energia.js): bombeo, subidas y cambios dibujados. Los invitados de la cabina no la usan.
  let plain = false, here = null; // plain: oírla como estaba antes; here: dónde va este paso
  const Lp = () => root.Studio936Loops, En = () => root.Studio936Energia, mov = () => { const m = st().energia; return m && !full && !plain && En()?.alive(m) ? m : null; }, drops = () => !!Object.keys(mov()?.golpes || {}).length, airs = new WeakMap(), rides = new WeakMap(), lined = (m, role, q) => Object.values(m.lineas || {}).some((l) => l[role + ':' + q]?.length);
  let quiet = {}; const who = (role) => role === 'tu' ? 'tu' : role === 'drums' || role === 'perc' || role === 'raspa' || role === 'loopsRitmo' ? 'bateria' : 'banda', hushed = (role) => !!quiet[who(role)];
  const propio = (style, role) => { const S = B[style] || {}; return (role === 'perc' || role === 'raspa') && S.percVol || S.vol?.[role] || 1; }; // cuánto va cada músico en la mezcla de ese estilo
  function gainOf(style, role, mix) { if (full) return solo && solo !== role ? 0 : LEVEL[role] * propio(style, role); if (hushed(role)) return 0; const p = part(style, role), m = mix[channel[role] || 'chord'] || {}; return p.mute || m.mute || (solo && solo !== role) ? 0 : (quiet.vol?.[who(role)] ?? 1) * LEVEL[role] * propio(style, role) * (p.vol == null ? 1 : p.vol) * (m.vol == null ? 1 : m.vol); }
  // El aire: los ecos y la sala de todos los músicos, cuando la canción lleva energía.
  function air(bpm) { let a = airs.get(strips); if (!a) { a = En().aire(ctx(), bpm || 120); a.duck.connect(pump || (pump = joined(ctx().createGain()))); airs.set(strips, a); } return a; }
  const joined = (n) => { bridge().connectOut(n, 'music'); return n; };
  // Con energía, cada músico pasa además por su filtro, su volumen dibujado y su bombeo.
  function rich(style, role) {
    const old = strips[role]; if (old?.move) return old.in; const c = ctx(), dirt = (B[style] || {}).sucio?.[role] || 0, tono = (B[style] || {}).tono?.[role] || 0, n = En().cadena(c), g = c.createGain(), p = c.createStereoPanner(), a = air(); p.pan.value = flat ? 0 : PAN[role] || 0; g.gain.value = role === 'drums' ? 1 : gainOf(style, role, bridge().getChannelMix());
    n.vol.connect(g); g.connect(n.duck); n.duck.connect(p); if (role === 'drums') bridge().connectOut(p, 'drums'); else joined(p); n.eco = c.createGain(); n.sala = c.createGain(); n.eco.gain.value = n.sala.gain.value = 0; g.connect(n.eco); g.connect(n.sala); n.eco.connect(a.eco); n.sala.connect(a.sala);
    strips[role] = { g, p, dirt, move: n, in: dirt ? dirty(c, n.lp, dirt) : suave(c, n.lp, tono) }; if (old) setTimeout(() => { try { old.p.disconnect(); } catch (_) {} }, 4000); return strips[role].in;
  }
  // tono: cuántos decibeles se le quitan al brillo de un músico en ese estilo.
  const suave = (c, to, db) => { if (!db) return to; const f = c.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 2200; f.gain.value = db; f.connect(to); return f; };
  function strip(style, role) {
    if (mov()) return rich(style, role);
    const dirt = (B[style] || {}).sucio?.[role] || 0, tono = (B[style] || {}).tono?.[role] || 0; if (strips[role] && strips[role].dirt === dirt && strips[role].tono === tono && !strips[role].move) return strips[role].in; const c = ctx(), g = c.createGain(), p = c.createStereoPanner(); p.pan.value = flat ? 0 : PAN[role] || 0; g.gain.value = gainOf(style, role, bridge().getChannelMix()); g.connect(p);
    if (!pump) { pump = c.createGain(); bridge().connectOut(pump, 'music'); } if (role === 'perc' || role === 'raspa' || role === 'bajo' || role === 'loopsRitmo') bridge().connectOut(p, 'music'); else p.connect(pump);
    const fin = suave(c, g, tono); strips[role] = { g, p, dirt, tono, in: dirt ? dirty(c, fin, dirt) : fin }; return strips[role].in;
  }
  function level(style) { const c = ctx(); if (!c) return; const mix = bridge().getChannelMix(); Object.entries(strips).forEach(([r, s]) => r !== 'drums' && s.g.gain.setTargetAtTime(gainOf(style, r, mix), c.currentTime, .02)); }
  function stop() { const old = Object.values(strips), p = pump, c = ctx(), ride = rides.get(strips), a = airs.get(strips); here = null; if (c && ride) ride.stop(c.currentTime); if (a) { a.duck.gain.cancelScheduledValues(c.currentTime); a.duck.gain.setTargetAtTime(0, c.currentTime, .12); } strips = {}; pump = null; mem = {}; if (!c) return; old.forEach((s) => s.g.gain.setTargetAtTime(0, c.currentTime, .05)); setTimeout(() => { old.forEach((s) => { try { s.p.disconnect(); s.g.disconnect(); } catch (_) {} }); try { if (p) p.disconnect(); } catch (_) {} }, 500); }
  // Exportar: una banda aparte, con sus propias salidas. bag: { solo, note(músico, sonido, nota, dur, fuerza, cuándo), drum(pieza, fuerza, cuándo) }.
  let paper = null, flat = false, full = false, hired = null; // flat: todos al centro, para que la sala de producción ponga a cada uno en su lado; full: todos prendidos, aunque estén apagados en la banda; hired: los invitados, con su instrumento
  function aside(bag, fn) {
    const was = [strips, pump, mem, solo, quiet, paper, flat, full, hired, here, plain, aparte, sinBateria]; aparte = true; plain = !!bag.plain; flat = !!bag.flat; full = !!bag.open; hired = bag.cast || null; strips = bag.strips = bag.strips || {}; pump = bag.pump || null; mem = bag.mem = bag.mem || {}; solo = bag.solo || null; quiet = {}; paper = bag.note ? bag : null;
    try { return fn(); } finally { bag.pump = pump; [strips, pump, mem, solo, quiet, paper, flat, full, hired, here, plain, aparte, sinBateria] = was; }
  }
  function note(e, when, sixteenth, style, groove, bpm) {
    if (paper) { if (e.lane) paper.drum(e.lane, e.vel, when + e.off); else paper.note(e.role, e.inst, e.midi, e.dur * sixteenth, e.vel, when + e.off); return; }
    const c = ctx(), dest = strip(style, e.role), m = mov(), own = m && ['filtro', 'volumen'].some((q) => lined(m, e.role, q)), out = own ? strips[e.role].in : m ? air().lp : root.__studio936MasterBus || c.destination; // el eco propio de cada sonido también se filtra y bombea
    if (e.lane) { root.Studio936Bateria && root.Studio936Bateria.hit(c, dest, e.lane, { vel: e.vel, when: when + e.off, volume: groove, roomOut: out }); return; }
    const human = B[style] && B[style].e ? 0 : Math.random() * .007, at = when + e.off + human, dur = e.dur * sixteenth, v = clamp(e.vel * (.94 + Math.random() * .12), .05, 1), S = root.Studio936Sintes, E = root.Studio936SampleEngine;
    if (S && S.has(e.inst) && !(e.inst === 'cuerdas' && E && E.hasSample('cuerdas'))) S.play(c, dest, e.inst, { midi: e.midi, dur, vel: v, volume: v * groove, when: at, roomOut: out, bpm });
    else if (E && E.hasSample(e.inst)) E.playSampledNote(c, dest, e.inst, e.midi, dur, v * groove, at); else bridge().playNoteTo(dest, e.inst, e.midi, dur, at, v * groove * .4);
  }
  // En qué lugar de qué parte va este paso. El Chart manda la parte (o.parte), la vuelta y su lista de pasos (o.ruta).
  function place(o, m) {
    const pasos = root.Studio936Compas?.de?.(o.style)?.pasos || 16, p = o.parte || { key: o.section, turn: 1, turns: 1, at: (o.bar || 0) * pasos + o.step };
    return En().lugar(m, (root.Studio936Pentagram?.parts() || []).map((x) => ({ key: x.key, bars: x.bars })), p, pasos);
  }
  // Lo que se mueve en este paso: los filtros y volúmenes de cada músico, el bombeo, y las subidas y los golpes.
  function move(o, m, style, cast, six, bpm, late, groove) {
    const E = En(), L = here, t = o.when;
    if (paper) { E.redoble(L, L.x).forEach(([at, v]) => cast.efectos && paper.drum('snare', v, t + at * six)); return; }
    const c = ctx(), A = air(bpm), roles = Object.keys(cast).filter((r) => cast[r] && r !== 'turno'); if (!solo || solo === 'drums') roles.push('drums');
    E.mueve(A, E.estado(m, L, 'aire', L.x), E.estado(m, L, 'aire', L.x + .999), t, six);
    roles.forEach((r) => { strip(style, r); E.mueve(strips[r].move, E.estado(m, L, r, L.x), E.estado(m, L, r, L.x + .999), t, six, true); });
    if (m.bombeo) {
      const b = m.bombeo, beat = L.pasos === 12 ? 6 : 4, kick = (k) => { const s = o.step + k; if (E.calla(L, 'kick', L.x + k)) return false; return b.sigue === 'tiempos' || !bridge().drumsAt ? s % beat === 0 : bridge().drumsAt(o.section, s % L.pasos, (o.bar || 0) + Math.floor(s / L.pasos)).includes('kick'); };
      if (b.f && kick(0)) { let gap = 1; while (gap < beat * 2 && !kick(gap)) gap++; const at = t + late, d = Math.min(gap, beat) * six; E.bombea(A, b, .85, at, d); roles.forEach((r) => b.quien[r] && E.bombea(strips[r].move, b, r === 'efectos' ? .6 : 1, at, d)); }
    }
    // Las subidas suenan como una sola nota larga: si se arranca a la mitad o se salta de lugar, se vuelve a empezar desde ahí.
    const S = L.sube, ride = rides.get(strips); if (ride && !(S && S.drop === ride.drop && Math.abs(L.x - ride.x - 1) < .01)) { if (!S || S.drop !== ride.drop || L.x < S.end) ride.stop(t); rides.delete(strips); } else if (ride) ride.x = L.x;
    if (!cast.efectos) return; const to = strips.efectos.in, vel = groove;
    if (S && L.x < S.end && !rides.get(strips)) { const next = (o.ruta || []).find((s) => s.instance === S.drop && s.chord) || { chord: o.chord }, k = E.sube(c, to, S.g, { when: t, dur: (S.end - S.from) * six, from: (L.x - S.from) / (S.end - S.from), bpm, root: next.chord ? chordOf(next.chord)?.r ?? 9 : 9 }), w = c.createGain(); w.gain.value = .17; k.send.connect(w); w.connect(A.sala); rides.set(strips, { ...k, drop: S.drop, x: L.x }); }
    E.redoble(L, L.x).forEach(([at, v]) => E.caja(c, to, v * vel, t + at * six));
    if (L.cae && L.x === 0) { E.golpe(c, to, L.cae.g, { when: t, bpm, room: A.sala }); if (L.cae.g.golpe && root.Studio936Bateria) root.Studio936Bateria.hit(c, to, 'crash', { vel: .9, volume: L.cae.g.golpe, when: t, kit: 'club' }); }
  }
  // Los loops que suenan en esta parte (js/loops.js), y el que se está probando en la pantalla. El estudio cuenta de a cuatro: en otro compás no entran.
  let sinBateria = false, aparte = false, prueba = null; const loopMem = new WeakMap(), looping = (o) => { if (full || hired || !Lp() || (root.Studio936Compas?.de?.(o.style)?.pasos || 16) !== 16) return []; const l = Lp().enParte(st().loops, o.parte ? o.parte.key : o.section); return prueba && !aparte ? [...l.filter((x) => x.id !== prueba.id), prueba] : l; };
  // Un paso del ritmo (lo llaman el Chart y «Canción completa»). Devuelve cuánto se atrasa el contratiempo, para que la batería vaya igual.
  function step(o) {
    const style = B[o.style] ? o.style : 'pop', bpm = o.bpm || 95, six = 15 / bpm, late = swing(style, o.step, bpm), rhythm = (root.Studio936Rhythms || {})[style] || {}, cast = hired ? { ...hired } : castFor(style, mine(), full ? {} : own(style)), m = mov(), groove = bridge().getGrooveVol ? bridge().getGrooveVol() / 7 : 1;
    if (tanteo && !aparte && !hired) { cast[tanteo.role] = tanteo.inst; if (tanteo.role === 'adorno') cast.turno = null; }
    here = m ? place(o, m) : null; if (drops()) cast.efectos = 1; const giran = looping(o); giran.forEach((l) => { cast[Lp().papel(l)] = 1; }); Object.keys(cast).forEach((r) => { if (cast[r] && gainOf(style, r, o.mix || (o.mix = bridge().getChannelMix())) === 0) cast[r] = null; }); if (o.step % 4 === 0) level(style);
    // Mientras suena un loop que reemplaza a un músico, ese músico descansa. Si se oye solo a alguien, no.
    sinBateria = false; if (!solo || aparte) giran.forEach((l) => { const p = Lp().papel(l); if (!l.calla || part(style, p).mute) return; if (l.calla === 'drums') sinBateria = true; else cast[l.calla] = null; });
    if (m) move(o, m, style, cast, six, bpm, late, groove);
    const own1 = hired || full ? {} : own(style), play = { ...cast }, arp = Object.keys(ARPEGIAN).filter((r) => cast[r] && own1[r]?.arp); arp.forEach((r) => { play[r] = null; });
    if (arp.length) arps({ ...o, bpm, mem, pasos: root.Studio936Compas?.de?.(style)?.pasos || 16 }, cast, own1).forEach((e) => note(e, o.when + late, six, style, groove, bpm));
    events({ ...o, style, cast: play, mem, steps: rhythm.chord, ghost: rhythm.ghost }).forEach((e) => { if (!(m && e.lane && En().calla(here, e.lane, here.x))) note(e, o.when + late, six, style, groove, bpm); });
    if (giran.length) { const bar = o.parte ? o.parte.at : (o.bar || 0) * 16 + o.step, M = loopMem.get(strips) || loopMem.set(strips, {}).get(strips), c = chordOf(o.chord); giran.forEach((l) => { const r = Lp().papel(l); if (!cast[r]) return; if (paper) { if (!l.audio) Lp().notas(Lp().PROPIOS[l.loop], { at: bar, c, left: o.left, since: o.since }).forEach((e) => { const at = o.when + late + (e.off || 0) * six; if (e.lane) paper.drum(e.lane, e.vel * l.vol, at); else paper.note('loop:' + l.id, Lp().nombre(l), e.midi, e.dur * six, Math.min(1, e.vel * l.vol), at); }); return; } Lp().paso(l, { c: ctx(), dest: strip(style, r), room: m ? air().lp : root.__studio936MasterBus || ctx().destination, at: bar, step: o.step, when: o.when, six, bpm, chord: c, left: o.left, since: o.since, late, groove, mem: M, calla: m ? (lane) => En().calla(here, lane, here.x) : null }); }); }
    // En lo electrónico, el bombo empuja a los demás: ese «respirar» del género.
    if (!m?.bombeo && B[style].e && o.step % 4 === 0 && pump && !(m && En().calla(here, 'kick', here.x)) && !['dnb', 'dubstep', 'afrobeats', 'dembow'].includes(style) && !(o.mix.drums && o.mix.drums.mute)) { const g = pump.gain; g.setValueAtTime(.4, o.when); g.linearRampToValueAtTime(1, o.when + six * 3.3); }
    return late;
  }
  function warm() { const c = ctx(), E = root.Studio936SampleEngine, cast = castFor(styleNow(), mine(), own(styleNow())); if (!c || !on()) return; Object.values(cast).forEach((i) => { if (typeof i === 'string' && (i === 'cuerdas' || !(root.Studio936Sintes && root.Studio936Sintes.has(i))) && E) E.warmUp(c, i); }); if (mov() && root.Studio936Bateria) root.Studio936Bateria.loadKit(c, 'club').catch(() => {}); if (cast.perc && root.Studio936Bateria) { root.Studio936Bateria.loadKit(c, 'electronic').catch(() => {}); root.Studio936Bateria.trae(c, manosDe(styleNow())).catch(() => {}); } loops.listos(); }

  // ── Panel ──
  // La ventana está en escoger/src/banda.jsx: sale del botón que la abre. Aquí, lo que muestra (ver) y lo que hace cada botón.
  const PIEZA = { yembeBajo: 'Yembé', yembe: 'Yembé', yembePalmada: 'Yembé', dundun: 'Dundunes', sangban: 'Dundunes', kenkeni: 'Dundunes', hierro: 'Campana de hierro', shekere: 'Shékere', agogo: 'Agogó', agogoBajo: 'Agogó', hablador: 'Tambor que habla', shaker: 'Maracas', conga: 'Congas', congaQuemado: 'Congas', congaTapada: 'Congas', tumba: 'Congas', bongo: 'Bongó', bongoBajo: 'Bongó', bongoTapado: 'Bongó', claves: 'Clave', cowbell: 'Campana', campana: 'Campana', guiro: 'Güiro', tambourine: 'Pandereta', cascara: 'Timbal', timbal: 'Timbal', timbalBajo: 'Timbal', llamador: 'Llamador', alegre: 'Alegre', alegreQuemado: 'Alegre', alegreTapado: 'Alegre', alegreBajo: 'Alegre', tambora: 'Tambora', tamboraPalo: 'Tambora', guacharaca: 'Guacharaca', guacharacaCorta: 'Guacharaca', maracon: 'Maracón', cajaAbierto: 'Caja vallenata', cajaQuemado: 'Caja vallenata', cajaFondo: 'Caja vallenata', cajaCanto: 'Caja vallenata', cajonGrave: 'Cajón', cajonAgudo: 'Cajón', cajonSuave: 'Cajón' };
  const rec = () => root.Studio936TrackRecorder, suena = () => !!(root.Studio936SuiteProChart?.mandos?.playing?.() || bridge()?.isMainPlaying?.());
  const musicos = {
    ver() {
      const style = styleNow(), cast = castNow(), live = on(), mix = bridge()?.getChannelMix?.() || {}, name = (id) => [...KEYS, ...BASSES].find((k) => k[0] === id)?.[2], sel = document.getElementById('instrumentSelect');
      const filas = !live ? [] : ROLES.filter(([role]) => (role === 'drums' ? !B[style].sinKit : role === 'colchon' || cast[role])).map(([role, title]) => {
        const p = part(style, role), id = cast[role], drum = role === 'drums';
        const nombre = role === 'tu' ? (SIN.esMio(id) ? name(id) : sel?.selectedOptions[0]?.textContent.trim() || id) : role === 'perc' || role === 'raspa' ? [...new Set(manosDe(style).filter((l) => quien(l) === role).map((l) => PIEZA[l]).filter(Boolean))].join(', ') : drum ? 'La del ritmo' : role === 'efectos' ? 'De «Energía»' : /^loops/.test(role) ? (st().loops || []).filter((l) => Lp().papel(l) === role).map(Lp().nombre).join(', ') : name(id) || 'Ninguno';
        return { role, title, id: id || '', nombre, cambia: ['bajo', 'acomp', 'adorno', 'colchon'].includes(role), ninguno: role === 'colchon' && !B[style].fondo, mute: drum ? !!mix.drums?.mute : !!p.mute, solo: solo === role, vol: Math.round((drum ? mix.drums?.vol ?? 1 : p.vol == null ? 1 : p.vol) * 100), max: drum ? 100 : 150 };
      });
      return { banda: ((root.Studio936Rhythms || {})[style] || {}).label || style, live, callada: rec()?.bandQuiet?.() || '', cambiada: !!Object.keys(own(style)).length, filas };
    },
    // Con qué puede sonar un músico, y los que creó la persona.
    sonidos: (role) => (role === 'bajo' ? BASSES : KEYS).map(([id, , n]) => ({ id, nombre: n, mio: SIN.esMio(id) })),
    modo(off) { st().off = off; save(); stop(); draw(); warm(); }, oir: () => rec()?.hearBand(), crear(role) { close(); SIN.open(role); },
    calla(role) { const mix = bridge()?.getChannelMix?.() || {}; if (role === 'drums') bridge()?.setChannelMute?.('drums', !mix.drums?.mute); else setPart(styleNow(), role, { mute: !part(styleNow(), role).mute }); draw(); },
    solo(role) { solo = solo === role ? null : role; level(styleNow()); draw(); },
    volumen(role, v) { if (role === 'drums') bridge()?.setChannelVolume?.('drums', v / 100); else setPart(styleNow(), role, { vol: v / 100 }); draw(); },
    pon(role, inst) { tanteo = null; setPart(styleNow(), role, { inst: inst || undefined }); mem = {}; draw(); warm(); },
    vuelve() { delete st().styles[styleNow()]; save(); mem = {}; level(styleNow()); draw(); warm(); },
    // Con la canción sonando, un sonido se oye dentro de ella sin escogerlo. Falso si no se puede: no está sonando, o a ese músico no se le oye.
    async tantea(role, inst) { if (!suena() || !musicos.sePrueba(role)) return false; const E = root.Studio936SampleEngine, S = root.Studio936Sintes; if (E && !(S && S.has(inst))) await E.load(ctx(), inst).catch(() => {}); if (!suena()) return false; tanteo = { role, inst }; mem = {}; return true; },
    sePrueba: (role) => suena() && on() && !rec()?.isRecordingActive?.() && !rec()?.bandQuiet?.() && gainOf(styleNow(), role, bridge().getChannelMix()) > 0, suelta() { if (tanteo) { tanteo = null; mem = {}; } }, suena
  };
  const draw = () => panel?.pinta();
  function close() { const p = panel; panel = null; tanteo = null; solo = null; p?.cierra(); level(styleNow()); }
  // from: el botón que la abre. Otro toque en el mismo la cierra; sin él, sale del violín del Chart.
  function open(from) {
    if (panel) { if (from && from === panel.from) close(); return; }
    const E = root.Studio936Escoger; if (!E?.banda) return rec()?.say?.('No pude abrir esta parte. Revisa el internet y prueba otra vez.');
    const again = document.querySelectorAll.bind(document), at = () => (from?.isConnected && from.offsetWidth ? from : [...again(`[aria-label="${from?.getAttribute('aria-label') || 'Orquesta: los músicos que acompañan'}"]`)].find((b) => b.offsetWidth) || null); // los canales se vuelven a dibujar: el botón puede ser otro
    panel = { from, ...E.banda(at, musicos, close) }; warm();
  }
  document.addEventListener('change', (e) => { if (e.target && (e.target.id === 'styleSelect' || e.target.id === 'instrumentSelect')) { mem = {}; if (e.target.id === 'instrumentSelect') Object.values(st().styles || {}).forEach((s) => { if (s?.tu?.inst) { delete s.tu.inst; save(); } }); if (panel) draw(); } });
  // Los sonidos que la persona creó para esta canción: entran a las listas de instrumentos como uno más.
  function enlista() {
    const l = st().sonidos = SIN.cleanAll(st().sonidos); [KEYS, BASSES].forEach((list) => { for (let i = list.length - 1; i >= 0; i--) if (SIN.esMio(list[i][0])) list.splice(i, 1); Object.entries(l).forEach(([id, x]) => list.push([id, '🎛️', x.nombre])); }); SIN.pon(l);
    Object.values(st().styles || {}).forEach((s) => Object.values(s || {}).forEach((p) => { if (p?.arp) { const a = SIN.cleanArp(p.arp); if (a) p.arp = a; else delete p.arp; } }));
  }
  const vivos = () => { const used = new Set(Object.values(st().styles || {}).flatMap((s) => Object.values(s || {}).map((p) => p?.inst))); return Object.fromEntries(Object.entries(st().sonidos || {}).filter(([id]) => used.has(id))); };
  const sintes = {
    lista: () => JSON.parse(JSON.stringify(st().sonidos || {})), de: (role) => JSON.parse(JSON.stringify(part(styleNow(), role))),
    // Cambia un sonido o lo crea. role: quién lo toca desde ya.
    pon(id, x, role) { (st().sonidos || (state.sonidos = {}))[id] = x; if (role) { setPart(styleNow(), role, { inst: id }); state.sonidos = vivos(); } enlista(); save(); if (panel) draw(); },
    solo(role) { solo = role || null; level(styleNow()); },
    arp(role, a) { setPart(styleNow(), role, { arp: SIN.cleanArp(a) || undefined }); mem = {}; if (panel) draw(); },
    foto: () => JSON.stringify([st().styles || {}, st().sonidos || {}]), vuelve(f) { const [styles, sonidos] = JSON.parse(f); st().styles = styles; state.sonidos = sonidos; enlista(); save(); mem = {}; warm(); if (panel) draw(); },
    usa(role, inst) { setPart(styleNow(), role, { inst: inst || undefined }); mem = {}; warm(); if (panel) draw(); }
  };
  // Viaja con la canción (js/song-voz.js).
  const dump = () => { const s = st(), styles = {}; Object.entries(s.styles || {}).forEach(([k, v]) => { if (Object.keys(v).length) styles[k] = v; }); const son = vivos(); return { ...(s.loops?.length ? { loops: s.loops } : {}), ...(Object.keys(son).length ? { sonidos: son } : {}), ...(s.off ? { off: true } : {}), ...(s.ritmo ? { ritmo: true } : {}), ...(En()?.alive(s.energia) ? { energia: s.energia } : {}), ...(Object.keys(styles).length ? { styles } : {}) }; };
  const castNow = () => ({ ...castFor(styleNow(), mine(), own(styleNow())), ...(drops() ? { efectos: 1 } : {}), ...Object.fromEntries((Lp() ? st().loops || [] : []).filter((l) => !l.mute && l.vol > 0 && Object.keys(l.partes).length).map((l) => [Lp().papel(l), 1])) });
  // Lo que usa la pantalla de Energía y la batería de la canción.
  const energia = { get: () => JSON.parse(JSON.stringify(st().energia || {})), set(v) { const m = En().clean(v); if (En().alive(m)) st().energia = m; else delete st().energia; save(); warm(); if (panel) draw(); }, antes(v) { if (v !== undefined && v !== plain) { plain = !!v; stop(); } return plain; }, calla: (lane) => !!(here && mov() && En().calla(here, lane, here.x)), kit: () => (mov()?.club ? 'club' : ''), drums: () => (here && mov() ? strip(styleNow(), 'drums') : null) };
  const loops = {
    lista: () => JSON.parse(JSON.stringify(st().loops || [])), pon(v) { const l = Lp().clean(v); if (l.length) st().loops = l; else delete st().loops; save(); loops.listos(); level(styleNow()); if (panel) draw(); },
    prueba(l) { prueba = l ? Lp().clean([l])[0] || null : null; }, probando: () => prueba,
    acordes() { let s = []; try { s = root.Studio936SuiteProChart.songExport.steps(); } catch (_) {} return [...new Set(s.map((x) => x.chord).filter(Boolean))]; },
    // Deja hechas las versiones que pide la canción, para que nada entre tarde.
    listos() { const l = st().loops || []; if (!l.length || !ctx()) return Promise.resolve(0); return Lp().lista(l, (bridge().getBpm?.() || 95) * (root.Studio936SuiteProChart?.practice?.rate?.() || 1), loops.acordes()); }
  };
  root.Studio936Orquesta = Object.assign(API, { energia, sintes, loops, side: (role) => PAN[role] || 0, on, ritmo: () => st().ritmo === true, aside, tocar: note, castNow, heard: (role) => gainOf(styleNow(), role, bridge().getChannelMix()) > 0, step, stop, warm, open, close, repaint: () => { if (panel) draw(); }, dump, put(v) { state = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : {}; plain = false; if (state.energia) state.energia = En()?.clean(state.energia); if (state.loops) state.loops = Lp()?.clean(state.loops); prueba = null; enlista(); save(); stop(); draw(); }, hush(v) { quiet = v || {}; level(styleNow()); }, silent: (role) => !!(solo && solo !== role) || (role === 'drums' && sinBateria) });
})(typeof window !== 'undefined' ? window : globalThis);
