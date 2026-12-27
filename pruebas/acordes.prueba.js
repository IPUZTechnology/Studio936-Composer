// node pruebas/acordes.prueba.js — la melodía contra los acordes, sin pantalla.
const A = require('../js/acordes-guia.js'); let bad = 0;
const ok = (n, c, x) => { console.log((c ? 'BIEN  ' : 'FALLA ') + n + (x ? '  ' + x : '')); if (!c) bad++; };
const N = { C: 60, D: 62, Eb: 63, E: 64, F: 65, 'F#': 66, G: 67, Ab: 68, A: 69, Bb: 70, B: 71 }, mel = (s) => { let b = 0; return s.split(' ').map((t) => { const [n, d] = t.split(':'), q = { beat: b, duration: +d || 1, midi: N[n] }; b += +d || 1; return q; }); };
const song = (...l) => A.analyze(l.map(([chord, m]) => ({ chord, notes: m ? mel(m) : [] })));
const tones = (n) => [...A.parse(n).tones].sort((a, b) => a - b).join();
ok('lee acordes de jazz', tones('Dm7') === '0,2,5,9' && tones('Cmaj9') === '0,2,4,7,11' && tones('Bm7b5') === '2,5,9,11' && tones('G7b9') === '2,5,7,8,11' && tones('Bb13') === '2,5,7,8,10' && tones('F#dim7') === '0,3,6,9' && tones('Gsus4') === '0,2,7' && tones('Am7/G') === '0,4,7,9', ['Bb13', 'G7b9', 'Bm7b5'].map(tones).join(' | '));
const j = song(['Dm9', 'E:2 F A'], ['G13', 'E:2 D B'], ['Cmaj9', 'D:2 B:2'], ['A7b9', 'Bb:2 G E'], ['Dm7', 'G:2 F D'], ['Db7', 'G:2 F B'], ['Cmaj7', 'E:4']);
ok('una progresión de jazz con tensiones no se marca', j.items.every((i) => i.state === 'bien'), j.items.map((i) => i.chord + ' ' + i.fit.toFixed(2)).join(', '));
ok('reconoce Do mayor', j.key.name === 'Do mayor', j.key.name);
const c = song(['C', 'C E G E'], ['C', 'F A F D'], ['G', 'G B D:2'], ['C', 'C:4']);
ok('marca solo el compás que choca', c.items.map((i) => i.state).join() === 'bien,choca,bien,bien', c.items.map((i) => i.state).join());
ok('y propone Re menor o Fa', /^(Dm|F)/.test(c.items[1].options[0].name), c.items[1].options.map((o) => o.name + ' (' + o.why + ')').join(' | '));
const e = song(['', 'A C E:2'], ['', 'D F A:2'], ['', 'B D:2 Ab'], ['', 'A:4']);
ok('canción sin acordes: propone en todos', e.items.every((i) => i.state === 'vacio' && i.options.length), e.key.name + ' → ' + e.items.map((i) => i.options[0].name).join(' '));
ok('solo propone calidades que tienen mapa', [...j.items, ...c.items, ...e.items].every((i) => i.options.every((o) => /^[A-G]#?(|m|maj7|7|m7|m7b5|dim7)$/.test(o.name))));
ok('nota de paso corta no lo marca', song(['C', 'C:1.5 D:.5 E F:.5 E:.5']).items[0].state === 'bien');
ok('compás sin melodía se deja quieto', song(['F#7', null]).items[0].state === 'sin');
console.log(bad ? 'FALLAS ' + bad : 'TODO BIEN'); process.exit(bad);
