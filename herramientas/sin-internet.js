// node herramientas/sin-internet.js — arma sonidos.json: lo que la aplicación instalada guarda para sonar sin internet.
// Se corre cada vez que se agrega o se cambia un sonido o una imagen; pruebas/sin-internet.prueba.js avisa si falta.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const list = (dir, ext) => fs.readdirSync(path.join(root, dir)).filter((f) => ext.test(f)).sort().map((f) => [dir + '/' + f, fs.statSync(path.join(root, dir, f)).size]);
const make = () => [...['js/guitarras', 'js/baterias', 'cantalo/sonidos'].flatMap((d) => list(d, /\.mp3$/)), ...list('js/baterias', /\.json$/), ...list('cantalo', /\.png$|worklet\.js$/)];
if (require.main === module) { const l = make(); fs.writeFileSync(path.join(root, 'sonidos.json'), JSON.stringify(l) + '\n'); console.log(l.length + ' archivos, ' + (l.reduce((a, x) => a + x[1], 0) / 1e6).toFixed(1) + ' MB'); } else module.exports = { make };
