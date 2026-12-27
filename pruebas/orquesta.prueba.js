// node pruebas/orquesta.prueba.js — cada banda toca notas del acorde, en su altura, y cambia con la armonía.
const O = require('../js/orquesta.js'), A = require('../js/acordes-guia.js'), M = require('../js/mapas-acordes.js'); O.use(A.parse, (n, i) => M.find(n, i, A.parse));
global.window = {}; require('../js/rhythm-engine.js'); const RH = window.Studio936Rhythms; let bad = 0; const ok = (n, c, x) => { console.log((c ? 'BIEN  ' : 'FALLA ') + n + (x ? '  ' + x : '')); if (!c) bad++; };
const prog = ['Dm9', 'G13', 'Cmaj9', 'A7b9', 'Bm7b5', 'E7', 'Am', 'C/E', 'F', 'Gsus4', 'Cdim7', 'Eb6'], styles = Object.keys(RH), t0 = Date.now(), wrong = [], low = [], high = [], mudos = [], cruce = [], raiz = [], dos = [], count = {};
styles.forEach((style) => ['piano', 'guitarElectric', 'bass'].forEach((mine) => {
  const cast = O.castFor(style, mine), mem = {}; if (cast.acomp === mine) dos.push(style + mine); const roles = {};
  prog.forEach((chord, bar) => { let first = null; for (let step = 0; step < 16; step++) {
    const ev = O.events({ style, step, bar, section: bar > 5 ? 'chorus' : 'verse', chord, next: prog[(bar + 1) % prog.length], left: 16 - step, since: step, mine, notes: [60, 64, 67], steps: RH[style].chord, ghost: RH[style].ghost, cast, mem, first: bar === 0 });
    const c = A.parse(chord), n = A.parse(prog[(bar + 1) % prog.length]), slash = chord === 'C/E' ? 4 : c.root;
    ev.forEach((e) => { roles[e.role] = (roles[e.role] || 0) + 1; count[style] = (count[style] || 0) + 1; if (e.lane) return; const pc = e.midi % 12;
      if (e.role === 'bajo') { if (first == null) first = [step, pc]; if (e.midi < 28 || e.midi > 51) low.push(style + e.midi); if (!c.tones.has(pc) && step < 12 && pc !== (c.root + 9) % 12 && !(/^(minor|dom)$/.test(c.kind) && pc === (c.root + 10) % 12)) wrong.push(style + ' bajo ' + chord + step + ':' + e.midi); }
      else if (e.role !== 'tu') { if (!c.tones.has(pc)) wrong.push(style + ' ' + e.role + ' ' + chord + ':' + e.midi); if (e.midi < 40 || e.midi > 90) high.push(style + e.role + e.midi); }
      if (e.role !== 'bajo' && step + e.dur > 16.01) cruce.push(style + e.role); if (!(e.dur > 0) || !(e.vel > 0)) wrong.push('NaN ' + style + e.role); }); }
    if (first && first[0] === 0 && first[1] !== (chord === 'C/E' ? 4 : A.parse(chord).root)) raiz.push(style + chord); });
  Object.keys(cast).filter((r) => cast[r] && !roles[r]).forEach((r) => mudos.push(style + ':' + r + ':' + mine));
}));
ok('hay banda para los ' + styles.length + ' ritmos', styles.every((s) => O.BANDS[s])); ok('todos tocan notas del acorde', !wrong.length, wrong.slice(0, 6).join(' | ')); ok('el bajo, en su altura', !low.length, low.slice(0, 5).join()); ok('los demás, en la suya', !high.length, high.slice(0, 5).join()); ok('nadie pisa el acorde que viene', !cruce.length, [...new Set(cruce)].join()); ok('el bajo entra con la raíz', !raiz.length, raiz.slice(0, 6).join()); ok('ningún músico contratado se queda callado', !mudos.length, mudos.join()); ok('no repite tu instrumento', !dos.length, dos.join());
const jz = [], mem = {}; ['Dm7', 'G7', 'Cmaj7'].forEach((chord, bar, l) => { for (let step = 0; step < 16; step++) O.events({ style: 'jazz', step, bar, chord, next: l[(bar + 1) % 3], left: 16 - step, since: step, cast: { bajo: 'bass' }, mem }).forEach((e) => jz.push(e.midi)); }); ok('el bajo de jazz llega al acorde por medio tono', Math.abs(jz[3] - jz[4]) === 1 && Math.abs(jz[7] - jz[8]) === 1, jz.join(' '));
console.log('notas por compás', styles.map((s) => s + ' ' + Math.round(count[s] / 36)).join(', '), (Date.now() - t0) + ' ms'); console.log(bad ? 'FALLAS ' + bad : 'TODO BIEN'); process.exit(bad ? 1 : 0);
