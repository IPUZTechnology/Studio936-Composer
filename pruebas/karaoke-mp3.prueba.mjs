// node pruebas/karaoke-mp3.prueba.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { deflateRawSync } from 'node:zlib';
import * as L from '../karaoke/src/letra.mjs';
import * as F from '../karaoke/src/archivos.mjs';
const t = (n, f) => Promise.resolve().then(f).then(() => console.log('BIEN ', n), (e) => { console.log('FALLA', n, e.message); process.exitCode = 1; });
const say = (text, a = 0, each = .4) => text.split(' ').map((w, i) => ({ t: w, a: +(a + i * each).toFixed(2), b: +(a + i * each + each * .8).toFixed(2) }));

await t('los pedazos cubren todo lo cantado, sin pasar de 28 segundos y sin mandar silencios', () => {
  const hop = .05, e = Array.from({ length: 200 / hop }, (_, i) => { const s = i * hop; return s < 40 || (s > 90 && s < 120) ? 0 : (s % 4 < 3.4 ? .3 : .001); }), p = L.pieces(e, hop, true);
  assert.ok(p.every((x) => x.to - x.from <= 28.6)); assert.ok(p[0].from > 39 && p[0].from <= 40.1); e.forEach((v, i) => { if (v > .1) assert.ok(p.some((x) => x.from <= i * hop && x.to >= i * hop), 'falta ' + i * hop); }); assert.ok(!p.some((x) => x.from > 92 && x.to < 119));
  p.slice(1).forEach((x, i) => { assert.ok(x.from >= p[i].to - .01); }); const cut = p.find((x, i) => i && p[i - 1].to === x.from); if (cut) assert.ok(cut.from % 4 >= 3.2 || cut.from % 4 < .2, 'corta donde calla ' + cut.from);
  assert.deepEqual(L.pieces(new Array(500).fill(0), hop, true), []); assert.ok(L.pieces(new Array(1200).fill(.2), hop, false).length >= 2);
});
await t('junta los pedazos, y quita lo que la IA inventa donde nadie canta', () => {
  const e = new Array(1200).fill(0); for (let i = 200; i < 400; i++) e[i] = .3; const w = L.gather([{ from: 9, words: [['Luna', 1.5, 2], ['llena', 2, 2.6], ['.', 2.6, 2.7]] }, { from: 40, words: [['fantasma', 1, 2]] }, { from: 11, words: [['Subtítulos', 0, 1], ['por', 1, 1.2], ['nadie', 1.2, 2]] }], e, .05, true);
  assert.deepEqual(w, [{ t: 'Luna', a: 10.5, b: 11 }, { t: 'llena.', a: 11, b: 11.6 }]);
});
await t('las frases se cortan en las pausas y se leen de un golpe', () => {
  const w = [...say('Camino solo por la calle vieja', 1), ...say('Buscando el nombre que dejaste ayer', 5), ...say('y la ciudad se apaga mientras tanto cae la lluvia sobre el tejado viejo', 9, .3)], p = L.phrases(w).map(L.textOf);
  assert.equal(p[0], 'Camino solo por la calle vieja'); assert.ok(p.every((x) => x.length <= 36), p.join('|')); assert.equal(p.join(' ').split(' ').length, w.length); assert.ok(p.every((x) => x[0] === x[0].toUpperCase())); assert.ok(L.phrases(w).every((l) => l.words.length > 1));
});
await t('la letra pegada toma los tiempos aunque la IA haya oído mal o le falten palabras', () => {
  const heard = [...say('camino sola por la caye vieja', 10), ...say('buscando nombre que dejaste ayer', 14)], r = L.align('[Verso 1]\nAm7   D7\nCamino solo por la calle vieja\n\nCoro:\nBuscando el nombre que dejaste ayer', heard);
  assert.equal(r.lines.length, 2); assert.deepEqual(r.lines.map(L.textOf), ['Camino solo por la calle vieja', 'Buscando el nombre que dejaste ayer']); assert.equal(r.lines[0].words[4].a, 11.6); assert.equal(r.lines[1].words[0].a, 14); assert.ok(r.lines[1].words[1].a >= 14.3 && r.lines[1].words[1].a <= 14.4); assert.equal(r.lines[1].words[2].a, 14.4); assert.ok(r.sure > .9);
});
await t('un coro que la IA no oyó queda en su hueco, en orden', () => {
  const r = L.align('uno dos tres cuatro\nperdido entre la niebla fría\ncinco seis siete ocho', [...say('uno dos tres cuatro', 1), ...say('cinco seis siete ocho', 12)]); const w = r.lines.flatMap((l) => l.words); w.slice(1).forEach((x, i) => assert.ok(x.a >= w[i].a && w[i].b <= x.a + .001)); assert.ok(r.lines[1].words[0].a > 2.5 && r.lines[1].words[4].b <= 12);
});
await t('la misma frase repetida no se enreda', () => { const c = 'vuelve a mi lado'; const r = L.align([c, c, 'nunca más te vayas', c].join('\n'), [...say(c, 1), ...say(c, 5), ...say('nunca más te vayas', 9), ...say(c, 13)]); assert.deepEqual(r.lines.map((l) => l.words[0].a), [1, 5, 9, 13]); });
await t('una canción larga se acomoda rápido', () => { const w = say(Array.from({ length: 900 }, (_, i) => 'pal' + (i * 7 % 311)).join(' ')); const a = Date.now(); L.align(w.map((x) => x.t).join(' ').replace(/((\S+ ){6})/g, '$1\n'), w); assert.ok(Date.now() - a < 4000, Date.now() - a + ' ms'); });
await t('corregir: cambiar palabras, correr, partir', () => {
  const l = { words: say('la caye vieja', 3) }; assert.deepEqual(L.retext(l, 'la calle vieja').words[1], { t: 'calle', a: 3.4, b: 3.72 }); const m = L.retext(l, 'por la calle tan vieja'); assert.equal(m.words.length, 5); assert.ok(m.words[0].a >= 3 && m.words[4].b <= 4.2); assert.equal(L.retext(l, '  '), null);
  assert.equal(L.move(l, -9).words[0].a, 0); assert.equal(L.breakAt(l, 1).length, 2); assert.equal(L.breakAt(l, 0).length, 1); const k = L.tapped(['luz', 'de', 'enero'], 5, 6); assert.equal(k.words[0].a, 5); assert.ok(k.words[2].b <= 6);
});
await t('quita acordes y títulos de lo pegado, no la letra', () => { assert.deepEqual(L.sheet('Intro\nG  D/F#  Em7\n(Coro)\nSolo tú\nA mi lado [Am]siempre').map((x) => x.join(' ')), ['Solo tú', 'A mi lado siempre']); });
await t('para la pantalla y para guardar en .lrc', () => { const l = [{ words: say('hola luna', 2) }]; assert.deepEqual(L.forStage(l)[0].words[0], { at: 4, end: 4.64, text: 'hola' }); assert.match(L.lrc(l, 'x'), /\[00:02\.00\]<00:02\.00>hola/); });

await t('reconoce los canales de Moises y de otros', () => {
  const R = (n) => F.roleOf(n); assert.deepEqual(['Tema_-Vocals-E_minor-143bpm-441hz.mp3', 'x-Drums-E_minor.mp3', 'x-Bass.mp3', 'x-Guitars-E.mp3', 'x-Other-E.mp3', 'x-Keys-1.mp3', 'x-Strings.wav', 'x-Lead Guitar.mp3', 'x-Rhythm_Guitars.mp3', 'x-Acoustic Guitar.mp3', 'x-Background Vocals.mp3', 'no_vocals.wav', 'x-Brass.mp3', 'x-Winds.mp3', 'x-Cello.mp3', 'x-Rhodes.mp3', 'Bajo.wav', 'mi-tema-hq-audio.mp3'].map(R),
    ['voz', 'bateria', 'bajo', 'guitarra', 'otros', 'teclas', 'cuerdas', 'lider', 'ritmica', 'acustica', 'coros', 'musica', 'metales', 'vientos', 'chelo', 'teclas', 'bajo', 'mezcla']); assert.equal(R('Piano Man-Vocals-C_major-90bpm.mp3'), 'voz'); assert.equal(R('Metallica.mp3'), 'mezcla');
  Object.entries(F.ROLES).forEach(([k, r]) => assert.equal(r.length, 3, k));
});
await t('nombre, tono y velocidad salen del archivo', () => {
  assert.deepEqual(F.infoOf('Mi_tema__HQ_Audio_-Bass-E_minor-143bpm-441hz.mp3'), { title: 'Mi tema HQ Audio', bpm: 143, key: { pc: 16, minor: true } }); assert.equal(F.infoOf('01 - Luna llena.mp3').title, 'Luna llena'); assert.equal(F.keyName({ pc: 16, minor: true }, -2), 'Re menor'); assert.equal(F.keyName({ pc: 12, minor: false }, -1), 'Si mayor'); assert.equal(F.infoOf('x-Drums-Bb_major-90bpm.mp3').key.pc, 22);
});
await t('qué archivos se usan', () => { assert.deepEqual(F.plan(['mezcla']), { use: [0], rest: -1 }); assert.deepEqual(F.plan(['voz', 'mezcla', 'otros']), { use: [0, 2], rest: -1 }); assert.deepEqual(F.plan(['voz', 'mezcla']), { use: [0], rest: 1 }); assert.deepEqual(F.plan(['voz']), { use: [0], rest: -1 }); });
await t('abre un .zip', async () => {
  const list = [['a/Voz.mp3', Buffer.from('hola hola hola hola'), 8], ['Bajo.wav', Buffer.from('bajo'), 0], ['leeme.txt', Buffer.from('x'), 0], ['__MACOSX/._Voz.mp3', Buffer.from('x'), 0]], parts = [], dir = []; let at = 0;
  list.forEach(([n, d, how]) => { const z = how ? deflateRawSync(d) : d, h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(how, 8); h.writeUInt16LE(n.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(how, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42); parts.push(h, Buffer.from(n), z); dir.push(c, Buffer.from(n)); at += 30 + n.length + z.length; });
  const D = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 10); e.writeUInt32LE(at, 16); const out = await F.unzip(new Blob([...parts, D, e])); assert.deepEqual(out.map((f) => f.name), ['Voz.mp3', 'Bajo.wav']); assert.equal(await out[0].text(), 'hola hola hola hola'); await assert.rejects(F.unzip(new Blob(['x'.repeat(50)])));
});

const box = {}; vm.runInNewContext(readFileSync(new URL('../karaoke/motor-worklet.js', import.meta.url), 'utf8') + ';out.P=S936Player', { out: box, Math, Float32Array, Int16Array, console });
const SR = 44100, tone = (f, sec, a = .4) => Int16Array.from({ length: SR * sec }, (_, i) => Math.sin(2 * Math.PI * f * i / SR) * a * 32767), run = (p, sec) => { const o = new Float32Array(Math.floor(SR * sec / 128) * 128), L2 = new Float32Array(128), R2 = new Float32Array(128); let end = -1; for (let i = 0; i < o.length; i += 128) { if (p.fill(L2, R2) && end < 0) end = i; o.set(L2, i); } return { o, end }; };
const freq = (o) => { let z = 0; const s = o.subarray(8820, o.length - 4410); for (let i = 1; i < s.length; i++) if (s[i - 1] < 0 && s[i] >= 0) z++; return z / (s.length / SR); }, level = (o, a, b) => { let s = 0; for (let i = a; i < b; i++) s += o[i] * o[i]; return Math.sqrt(s / (b - a)); };
await t('a su velocidad y tono, el sonido sale intacto', () => { const p = new box.P(), x = tone(330, 2); p.add([x]); const { o } = run(p, 1); for (let i = 1000; i < 40000; i += 37) assert.ok(Math.abs(o[i] - x[i] / 32768) < 1e-4); });
await t('más despacio conserva el tono; otro tono conserva la velocidad', () => {
  for (const [sp, st] of [[.5, 0], [.75, 0], [1, 3], [1, -4], [.8, 2]]) { const p = new box.P(), k = 2 ** (st / 12); p.add([tone(330, 8)]); p.set(sp, k); const { o } = run(p, 3); assert.ok(Math.abs(freq(o) - 330 * k) < 3, sp + ' ' + st + ' da ' + freq(o)); assert.ok(Math.abs(p.where() / SR - 3 * sp) < .06, 'va en ' + p.where() / SR); assert.ok(Math.abs(level(o, 20000, 100000) - .283) < .03, 'nivel ' + level(o, 20000, 100000)); }
});
await t('apagar un canal, repetir un pedazo y terminar', () => {
  const p = new box.P(); p.add([tone(330, 2)]); p.add([tone(880, 2)]); p.stems[0].to = 0; const { o } = run(p, .5); assert.ok(Math.abs(freq(o) - 880) < 6); p.loop = [SR * .5, SR * 1]; run(p, 3); assert.ok(p.where() >= SR * .5 && p.where() <= SR * 1.01); p.loop = null; p.seek(SR * 1.5); assert.ok(Math.abs(run(p, 1).end / SR - .5) < .02);
});
await t('cambiar la velocidad en plena canción no salta', () => { const p = new box.P(); p.add([tone(220, 6)]); run(p, 1); p.set(.7, 1); assert.ok(Math.abs(p.where() / SR - 1) < .01); run(p, 1); const w = p.where(); p.set(1, 1); assert.ok(Math.abs(p.where() - w) < 2); });
await t('lee el nombre, el artista y la portada que trae el MP3', async () => {
  const frame = (id, body) => { const h = Buffer.alloc(10); h.write(id); h.writeUInt32BE(body.length, 4); return Buffer.concat([h, body]); }, pic = Buffer.alloc(300, 7), all = Buffer.concat([frame('TIT2', Buffer.concat([Buffer.from([1, 0xff, 0xfe]), Buffer.from('Canción', 'utf16le')])), frame('TPE1', Buffer.concat([Buffer.from([0]), Buffer.from('Ana', 'latin1')])), frame('APIC', Buffer.concat([Buffer.from([0]), Buffer.from('image/png\0'), Buffer.from([3]), Buffer.from('x\0'), pic]))]);
  const head = Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, all.length >> 7, all.length & 127]), r = await F.tags(new Blob([head, all, Buffer.alloc(50)])); assert.equal(r.title, 'Canción'); assert.equal(r.artist, 'Ana'); assert.equal(r.cover.size, 300); assert.equal(r.cover.type, 'image/png');
  assert.deepEqual(await F.tags(new Blob(['no es un mp3'])), {}); assert.deepEqual(await F.tags(new Blob([])), {});
});
