// node pruebas/exportar.prueba.js — los archivos que salen de Exportar (js/exportar.js) se pueden volver a leer.
const assert = require('assert'), { wav, zip, unzip, midi, fileName, owed, creditLines } = require('../js/exportar.js'), { parseMidi } = require('../js/traer.js');
(async () => {
  // WAV: 24 bits, estéreo, sin pasarse del tope.
  const w = wav([Float32Array.of(0, .5, 2), Float32Array.of(-.5, 0, -2)], 48000), v = new DataView(w.buffer), at = (i) => (v.getUint8(44 + i * 3) | v.getUint8(45 + i * 3) << 8 | v.getInt8(46 + i * 3) << 16) / 8388607;
  assert.strictEqual(w.length, 44 + 18); assert.strictEqual(v.getUint16(34, true), 24); assert.strictEqual(v.getUint32(24, true), 48000);
  assert(Math.abs(at(2) - .5) < 1e-6 && Math.abs(at(1) + .5) < 1e-6 && at(4) === 1 && at(5) < -.999);

  // ZIP: ida y vuelta, con tildes y con archivos grandes.
  const big = new Uint8Array(9e6).map((_, i) => i * 7 & 255), z = await zip([{ name: 'canción/uno.txt', data: new TextEncoder().encode('hola') }, { name: 'dos.bin', data: new Blob([big]) }]), f = await unzip(z);
  assert.strictEqual(await f.get('canción/uno.txt').text(), 'hola'); assert(Buffer.from(await f.get('dos.bin').arrayBuffer()).equals(Buffer.from(big)));
  await assert.rejects(unzip(new Blob(['no soy un zip'])), /formato/);
  require('fs').writeFileSync(require('os').tmpdir() + '/s936-prueba.zip', Buffer.from(await z.arrayBuffer()));
  try { require('child_process').execSync('unzip -tq ' + require('os').tmpdir() + '/s936-prueba.zip'); } catch (e) { if (e.status !== 127) throw e; }

  // MIDI: tempo, nombres, batería en su canal, y las notas repetidas no se quedan pegadas.
  const b = 60 / 95, bytes = midi({ title: 'Sueño', bpm: 95, marks: [{ label: 'Verso 1', at: 0 }, { label: 'Coro', at: 16 * b }], tracks: [{ name: 'Letra y melodía', program: 0, notes: [{ midi: 69, at: 0, dur: b * 3, vel: .8, word: 'Des-' }, { midi: 69, at: b, dur: b, vel: .8, word: 'per-' }] }, { name: 'Batería', drums: true, notes: [{ midi: 36, at: 2 * b, dur: .1, vel: 1 }] }, ...Array.from({ length: 11 }, (_, i) => ({ name: 'P' + i, program: i, notes: [{ midi: 60, at: 0, dur: b, vel: .5 }] }))] }), m = parseMidi(bytes.buffer);
  assert(Math.abs(m.bpm - 95) < .01); assert.strictEqual(m.tracks.length, 13); const mel = m.tracks.find((t) => t.name === 'Letra y melodía');
  assert.deepStrictEqual(mel.notes.map((n) => [n.midi, n.at, n.dur]), [[69, 0, 1], [69, 1, 1]]); assert.deepStrictEqual(m.tracks.filter((t) => t.drums).map((t) => t.name), ['Batería']); // ninguna otra pista cae en el canal 10
  assert.strictEqual(fileName(' Mi: canción / 1? '), 'Mi canción 1');
  // Los créditos que pide la licencia: solo de lo que suena.
  assert.deepStrictEqual(owed(['studio', 'soft'], [{ label: 'Saxo · 0:12' }, { label: 'Batería · 0:08 · Cántalo: Batería', drums: { kit: 'studio', name: 'Funk' } }]), []); // un saxo de verdad no debe nada
  assert.deepStrictEqual(owed(['rock'], []), ['rock']); assert.deepStrictEqual(owed([], [{ label: 'Solo', cantalo: 'Violín' }, { label: 'Batería · 0:08 · Cántalo: Batería rock' }]), ['rock', 'cantalo']);
  assert.deepStrictEqual(owed([], [{ drums: { kit: 'studio', name: 'Samba · 112 · baterista 7' } }]), ['bateristas']); assert.deepStrictEqual(owed([], [{ drums: { kit: 'soft', name: 'Pop', tail: { name: 'Funk · 90 · baterista 1' } } }]), ['bateristas']);
  assert.ok(creditLines(['cantalo', 'rock', 'rock'])[0].includes('Drum samples provided by DrumGizmo.org') && creditLines(['cantalo', 'rock', 'rock']).length === 2 && !creditLines().length);
  console.log('exportar: todo bien');
})().catch((e) => { console.error(e); process.exit(1); });
