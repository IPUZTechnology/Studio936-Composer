// Los nombres en el disco y qué aparatos se ofrecen. Sin pantalla.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { nombre, guardar } = require('../src/carpeta-disco.js'), { escoge } = require('../src/aparatos.js');
(async () => {
  assert.equal(nombre('Río: la 1ª / toma?'), 'Río la 1ª toma'); assert.equal(nombre('CON'), 'CON_'); assert.equal(nombre(' .. '), 'Sin título'); assert.equal(nombre('../../x'), '.. .. x');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 's936-')), b = (t) => Buffer.from(t), lee = (f) => fs.readFileSync(path.join(d, f), 'utf8'), ar = {}; const g = async (id, t, x) => { ar[id] = path.basename(await guardar(d, id, t, b(x), ar)); return ar[id]; };
  assert.equal(await g('a', 'Luna', 'uno'), 'Luna.s936'); assert.equal(await g('b', 'luna', 'otra'), 'luna (2).s936'); assert.equal(lee('Luna.s936'), 'uno'); assert.equal(await g('a', 'Luna', 'dos'), 'Luna.s936'); assert.equal(lee('Luna.s936'), 'dos'); assert.equal(lee('Versiones anteriores/Luna.s936'), 'uno');
  fs.writeFileSync(path.join(d, 'Mía.s936'), 'ajena'); assert.equal(await g('c', 'Mía', 'x'), 'Mía (2).s936'); assert.equal(lee('Mía.s936'), 'ajena'); assert(!fs.readdirSync(d).some((f) => f.endsWith('.parte'))); fs.rmSync(d, { recursive: true });
  const ap = (nombre, canales, asio) => ({ nombre, canales, asio }), n = (l) => escoge(l).map((x) => x.id);
  assert.deepEqual(n([ap('BEHRINGER USB AUDIO', 10, true), ap('Line (BEHRINGER USB AUDIO)', 2, false), ap('ASIO4ALL v2', 8, true), ap('Micrófono (Realtek)', 2, false)]), ['asio:BEHRINGER USB AUDIO']);
  assert.deepEqual(n([ap('FLOW 8', 10, false)]), ['so:FLOW 8']); assert.deepEqual(n([ap('Scarlett', 2, false), ap('Scarlett', 2, false)]), ['so:Scarlett', 'so:Scarlett#2']); console.log('BIEN  nombres, versiones anteriores y aparatos');
})().catch((e) => { console.error('FALLA', e.message); process.exit(1); });
