// node pruebas/hoja.prueba.js — la hoja para imprimir (js/hoja.js) y la elección de entrada (js/entrada.js).
const assert = require('assert'), { over, bars } = require('../js/hoja.js'), { about, choices, find } = require('../js/entrada.js');
const w = (at, text, join) => ({ at, text, join });
assert.deepStrictEqual(over([w(4, 'Des', true), w(5, 'pierto'), w(8, 'hoy')], [{ name: 'C', at: 0, end: 6 }, { name: 'G7', at: 6, end: 8 }, { name: 'Am', at: 8, end: 12 }], 12).map((x) => x.chords), [['C'], ['G7'], ['Am']]);
assert.deepStrictEqual(over([w(0, 'Una línea sin tiempos')], ['F', 'G', 'C', 'Am', 'F'].map((name, i) => ({ name, at: i * 4, end: i * 4 + 4 })), 16)[0].chords, ['F', 'G', 'C', 'Am']); // todos, y nada de la línea que sigue
const beat = (bar, b, chord) => ({ bar, beat: b, chord });
assert.deepStrictEqual(bars([beat(0, 0, 'Dm7'), beat(0, 2, 'Dm7'), beat(1, 0, 'G7'), beat(1, 2, 'C'), beat(2, 0, 'C'), beat(3, 0, '')]), ['Dm7', 'G7 · C', 'C', '']);
assert.strictEqual(about('Line (FLOW 8) (1397:050b)').name, 'Flow 8'); assert(/Bluetooth/.test(about('Headset (AirPods Hands-Free)').text)); assert(/no tu voz/.test(about('Stereo Mix (Realtek)').text));
const d = (deviceId, label, kind = 'audioinput') => ({ deviceId, label, kind }), l = choices([d('default', 'Default - Mic'), d('communications', 'Communications - Mic'), d('m', 'Microphone Array (Realtek)'), d('f', 'Line (FLOW 8)'), d('s', 'Speakers', 'audiooutput')]);
assert.deepStrictEqual(l.map((x) => x.id), ['f', 'm']); assert.strictEqual(find(l, { id: 'otro', label: 'Line (FLOW 8)' }).id, 'f'); assert.strictEqual(find(l, { id: 'x', label: 'x' }), null); assert.strictEqual(find(l, null), null);
assert.deepStrictEqual(choices([d('default', 'Micrófono')]).map((x) => x.id), ['default']); // Android: solo hay la predeterminada
console.log('hoja y entrada: todo bien');
