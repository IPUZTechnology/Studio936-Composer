// node pruebas/bongos.prueba.js — el bongó como instrumento: cada nota es un golpe, el ritmo respeta el compás y los silencios, y el sonido está completo.
const assert = require('assert'), fs = require('fs'), path = require('path'), B = require('../js/bongos.js'), R = require('../js/ritmos.js'), C = require('../js/compas.js');
assert.deepEqual(B.GOLPES.map(([m]) => B.pieza(m)), B.GOLPES.map((g) => g[1])); assert.equal(B.pieza(61), 'bongoBajo', 'el Do♯ es la hembra, como en los teclados con batería'); assert.equal(B.pieza(72), 'bongo'); assert(B.es('bongos') && !B.es('bass'));
global.window = {}; require('../js/baterias/mapa.js'); const M = global.window.Studio936BateriasMapa.bongos;
R.BONGO.forEach((id) => { assert(M[id], id); assert(M[id].length >= 3, id + ': tres fuerzas o más'); M[id].forEach((l) => assert(l.length >= 3, id + ': tres tomas')); assert(R.PIECES.some((p) => p[0] === id)); assert(!R.LATIN.includes(id), 'sin repetir en los latinos'); });
['salsa', 'bolero', 'bachata', 'house', 'afrobeats', 'pop', 'dembow', 'bambuco', 'pasillo', 'pasillolento'].forEach((style) => {
  const pasos = C.de(style).pasos, n = pasos / 4; for (const key of ['verse1', 'chorus']) for (let bar = 0; bar < 8; bar++) { const l = B.compas({ style, bar, bars: 8, key, pasos }); assert(l.length > 2, style); l.forEach((g) => { assert(g.beat >= 0 && g.beat < n, style + ' se sale del compás'); assert(g.v > 0 && g.v <= 1); }); assert(l.some((g) => B.pieza(g.midi) === 'bongoBajo') , style + ': la hembra contesta'); }
  Object.values(B.libro(style, pasos === 12)).forEach((book) => Object.values(book).forEach((line) => line && assert(line.length % pasos === 0, style + ': ' + line.length)));
});
const steps = []; for (let bar = 0; bar < 2; bar++) for (let beat = 0; beat < 4; beat++) steps.push({ instance: 'verse1', section: 'verse1', bar, beat, chord: bar ? 'Am' : 'C', rhythm: bar && beat > 1 ? 'rest' : 'x' });
const r = B.ritmo(steps, 'salsa', 16).verse1; assert(r.some((g) => g.bar === 1) && !r.some((g) => g.bar === 1 && g.beat >= 2), 'donde la banda calla, calla');
assert(fs.statSync(path.join(__dirname, '../js/baterias/bongos.mp3')).size < 600000); console.log('TODO BIEN');
