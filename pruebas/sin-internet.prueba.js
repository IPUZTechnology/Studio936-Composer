// node pruebas/sin-internet.prueba.js — las listas de lo que se guarda están al día y no se les escapa nada de lo que pide el estudio.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), { make, app } = require('../herramientas/sin-internet.js'); let bad = 0; const ok = (t, v, x) => { if (!v) { bad++; console.log('FALLA', t, x || ''); } };
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), json = (f) => JSON.parse(read(f));
ok('sonidos.json está viejo: corre node herramientas/sin-internet.js', JSON.stringify(make()) === JSON.stringify(json('sonidos.json')));
ok('aplicacion.json está viejo: corre node herramientas/sin-internet.js', JSON.stringify(app()) === JSON.stringify(json('aplicacion.json')));
ok('falta un ícono', json('manifest.webmanifest').icons.every((i) => fs.existsSync(path.join(root, i.src.split('?')[0]))));
// Todo archivo que el código nombra (trabajadores, módulos, dibujos) tiene que estar guardado. Los videos de la entrada no: sin internet el estudio abre directo.
const has = new Set([...app(), ...make().map((x) => x[0]), 'sw.js', 'sonidos.json', 'aplicacion.json', 'manifest.webmanifest', 'cantalo/index.html', 'karaoke/index.html']), miss = new Set();
for (const m of read('index.html').matchAll(/(?:src|href)="((?!https?:|data:|#|mailto:)[^"]+\.\w+)(?:\?[^"]*)?"/g)) has.add(m[1]);
for (const f of app().filter((f) => /\.(m?js|css)$/.test(f) && !f.startsWith('vendor/'))) for (const m of read(f).matchAll(/["'`(]((?:\.{1,2}\/)*(?:[\w-]+\/)*[\w.-]+\.(?:m?js|css|json|png|webp|jpg|svg|woff2|onnx|wasm))(?:\?[^"'`)]*)?["'`)]/g)) {
  const at = [path.normalize(m[1]), path.normalize(path.join(path.dirname(f), m[1]))].filter((x) => fs.existsSync(path.join(root, x)) && !/^(pruebas|maquetas|herramientas|escenario)\//.test(x)); if (at.length && !at.some((x) => has.has(x))) miss.add(at[0] + ' (lo pide ' + f + ')');
}
ok('sin guardar:', !miss.size, [...miss].join(', ')); console.log(bad ? 'FALLAS' : 'TODO BIEN'); process.exit(bad ? 1 : 0);
