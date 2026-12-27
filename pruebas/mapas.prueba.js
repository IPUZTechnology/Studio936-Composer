// node pruebas/mapas.prueba.js — cada mapa calculado tiene las notas de su acorde y cabe en una mano.
const { parse } = require('../js/acordes-guia.js'), { find } = require('../js/mapas-acordes.js'); let bad = 0;
const ok = (n, c, x) => { console.log((c ? 'BIEN  ' : 'FALLA ') + n + (x ? '  ' + x : '')); if (!c) bad++; };
const R = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], Q = ['', 'm', '7', 'm7', 'maj7', 'm7b5', 'dim', 'dim7', 'aug', 'sus4', 'sus2', '9', 'm9', 'maj9', '11', 'm11', '13', 'add9', '6', 'm6', '6/9', '7b9', '7#9', 'mMaj7', '7sus4', 'maj7#11', '7b5', '7#5'];
const OPEN = { guitar: [64, 59, 55, 50, 45, 40], ukulele: [69, 64, 60, 67] }, tab = (f) => [...f].reverse().join(' ');
for (const inst of ['guitar', 'ukulele']) {
  const none = [], wrong = [], wide = [], root = [], t = Date.now(); let n = 0;
  R.forEach((r) => Q.forEach((q) => { const l = find(r + q, inst, parse), c = parse(r + q); if (!l.length) none.push(r + q); l.forEach((v) => {
    n++; const m = v.frets.map((f, i) => (f === 'X' ? null : OPEN[inst][i] + f)).filter((x) => x != null), p = new Set(m.map((x) => x % 12)), d = v.frets.filter((f) => f > 0);
    const third = [3, 4].map((i) => (c.root + i) % 12).find((x) => c.tones.has(x)), seven = [9, 10, 11].map((i) => (c.root + i) % 12).filter((x) => c.tones.has(x));
    if ([...p].some((x) => !c.tones.has(x)) || (third != null && !p.has(third) && !/11/.test(q)) || seven.some((x) => !p.has(x))) wrong.push(r + q + ' ' + tab(v.frets));
    if (d.length && Math.max(...d) - Math.min(...d) > (inst === 'guitar' ? 3 : 4)) wide.push(r + q); if (inst === 'guitar' && Math.min(...m) % 12 !== c.root) root.push(r + q);
  }); }));
  ok(inst + ': todos los acordes tienen mapa', !none.length, none.slice(0, 12).join(' ')); ok(inst + ': ' + n + ' mapas, todos con sus notas', !wrong.length, wrong.slice(0, 5).join(' | ')); ok(inst + ': caben en una mano', !wide.length); if (inst === 'guitar') ok('la raíz va en el bajo', !root.length); console.log('      ' + (Date.now() - t) + ' ms en total');
}
console.log(['Cmaj9', 'Dm9', 'Cm9', 'C6', 'Am6', 'Cadd9', 'Gsus2', 'Asus2', 'Bdim', 'Eaug', 'G7b9', 'C6/9', 'Em9', 'Fmaj9', 'Em7b5', 'Edim7'].map((n) => n + ': ' + find(n, 'guitar', parse).map((v) => tab(v.frets)).join('  |  ')).join('\n'));
console.log('ukelele ' + ['Am', 'Em', 'Dm', 'Cm', 'Cmaj7', 'Am7'].map((n) => n + ': ' + (find(n, 'ukulele', parse)[0] || { frets: [] }).frets.slice().reverse().join(' ')).join(' | '));
process.exit(bad);
