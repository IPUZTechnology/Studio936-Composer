// node pruebas/bienvenida.prueba.js — cuándo sale la entrada y cuánto pesan sus archivos.
const assert = require('assert'), fs = require('fs'), { clean, kind, DAY } = require('../js/bienvenida.js'), p = (o) => clean(o), hoy = DAY(new Date(2026, 11, 30));
assert.strictEqual(hoy, '2026-12-30'); assert.strictEqual(kind(p(), false, false, hoy), 'completa'); assert.strictEqual(kind(p({ day: hoy }), false, false, hoy), 'corta'); assert.strictEqual(kind(p({ day: '2026-12-29' }), false, false, hoy), 'completa');
assert.strictEqual(kind(p(), true, false, hoy), 'nada'); assert.strictEqual(kind(p({ off: true }), false, false, hoy), 'nada'); assert.strictEqual(kind(p(), false, true, hoy), 'quieto');
assert.deepStrictEqual(clean({ sound: '<x>', from: 'a', off: 1 }), { sound: 'no', from: 0, name: '', off: false, day: '' }); assert.deepStrictEqual(clean(null).sound, 'no');
for (const f of ['entrada', 'celular']) for (const e of ['mp4', 'webm']) assert(fs.statSync(__dirname + '/../img/entrada/' + f + '.' + e).size < 4e6, f + '.' + e + ' pesa mucho');
assert(!/^s936_/.test(fs.readFileSync(__dirname + '/../js/bienvenida.js', 'utf8').match(/KEY = '([^']+)'/)[1]), '«Canción nueva» borraría el ajuste'); console.log('TODO BIEN');
