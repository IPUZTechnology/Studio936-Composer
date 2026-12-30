// node herramientas/bateristas.js <carpeta groove> — arma js/baterias/bateristas.json: los ritmos y redobles de bateristas reales.
// Fuente: Groove MIDI Dataset v1.0.0 (Google LLC, licencia CC BY 4.0), https://magenta.tensorflow.org/datasets/groove. Se baja aparte; aquí solo va el resultado.
const fs = require('fs'), path = require('path');
// Las notas de la batería electrónica en que se grabó, a los tambores del estudio.
const PIECE = { 36: 'kick', 38: 'snare', 40: 'snare', 37: 'aro', 48: 'tomHigh', 50: 'tomHigh', 45: 'tomMid', 47: 'tomMid', 43: 'tomLow', 58: 'tomLow', 46: 'hatOpen', 26: 'hatOpen', 42: 'hatClosed', 22: 'hatClosed', 44: 'hatClosed', 49: 'crash', 55: 'crash', 57: 'crash', 52: 'crash', 51: 'ride', 59: 'ride', 53: 'ride' };
const LETTER = { crash: 'c', ride: 'r', hatOpen: 'o', hatClosed: 'h', tomHigh: 't', tomMid: 'm', tomLow: 'f', snare: 's', aro: 'a', kick: 'k' };
function midi(buf) {
  let p = 14; const ppq = buf.readUInt16BE(12), out = [];
  while (p < buf.length - 8) {
    const end = p + 8 + buf.readUInt32BE(p + 4); let q = p + 8, t = 0, st = 0; const num = () => { let v = 0, b; do { b = buf[q++]; v = v * 128 + (b & 127); } while (b & 128); return v; };
    while (q < end) { t += num(); if (buf[q] & 128) st = buf[q++]; if (st === 255) { q++; const n = num(); q += n; } else if (st === 240 || st === 247) { const n = num(); q += n; } else { const a = buf[q++], b = (st & 224) === 192 ? 0 : buf[q++]; if ((st & 240) === 144 && b && PIECE[a]) out.push({ s: t / ppq * 4, id: PIECE[a], v: b / 127, pedal: a === 44 }); } }
    p = end;
  } return out.sort((a, b) => a.s - b.s);
}
// Los golpes de unos compases, un golpe por cuadrito. Si dos del mismo tambor caen juntos, el segundo va al cuadrito libre de al lado con su demora.
function grid(notes, from, bars) {
  const n = bars * 16, at = {}, put = (id, s, x) => { (at[id] = at[id] || {})[s] = x; }; let lost = 0;
  notes.filter((x) => x.s >= from * 16 - .5 && x.s < from * 16 + n - .5).sort((a, b) => b.v - a.v).forEach((x) => {
    const pos = x.s - from * 16, s = Math.round(pos), l = at[x.id] || {}, side = pos > s ? s + 1 : s - 1;
    const to = l[s] == null ? s : side >= 0 && side < n && l[side] == null && Math.abs(pos - s) > .2 ? side : null; if (to == null) { lost++; return; } put(x.id, to, { v: x.v, d: pos - to });
  }); return { bars, at, lost };
}
const code = (g) => Object.keys(LETTER).filter((id) => g.at[id]).map((id) => LETTER[id] + Object.keys(g.at[id]).map(Number).sort((a, b) => a - b).map((s) => { const x = g.at[id][s]; return A[s] + A[Math.max(1, Math.round(x.v * 63))] + A[Math.max(0, Math.min(63, Math.round(x.d * 32) + 32))]; }).join('')).join('|');
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// Cómo se llaman los estilos en el estudio: [grupo, nombre].
const TOP = { rock: 'rock', punk: 'punk', funk: 'funk', soul: 'soul', hiphop: 'hiphop', jazz: 'jazz', pop: 'pop', reggae: 'reggae', country: 'country', blues: 'blues', gospel: 'gospel', latin: 'latino', afrocuban: 'afro', afrobeat: 'afro', highlife: 'afro', neworleans: 'orleans', dance: 'baile', middleeastern: 'otros' };
const SUB = { halftime: 'A medio tiempo', shuffle: 'Shuffle', purdieshuffle: 'Purdie shuffle', 'brazilian-baiao': 'Baião', bembe: 'Bembé', samba: 'Samba', 'brazilian-samba': 'Samba', rhumba: 'Rumba', motown: 'Motown', soft: 'Suave', swing: 'Swing', fusion: 'Fusión', indie: 'Indie', disco: 'Disco', 'brazilian-songo': 'Songo', secondline: 'Second line', chacarera: 'Chacarera', prog: 'Progresivo', march: 'Marcha', 'brazilian-sambareggae': 'Samba reggae', 'brazilian-ijexa': 'Ijexá', mediumfast: 'Medio rápido', breakbeat: 'Breakbeat', calypso: 'Calipso', linear: 'Lineal', 'brazilian-bossa': 'Bossa', 'brazilian-maracatu': 'Maracatú', 'brazilian-frevo': 'Frevo', brazilian: 'Brasil', latin: 'Latino', bounce: 'Bounce', slow: 'Lento', fast: 'Rápido', reggaeton: 'Reguetón', folk: 'Folk', bomba: 'Bomba', rockabilly: 'Rockabilly', klezmer: 'Klezmer', merengue: 'Merengue', 'venezuelan-merengue': 'Merengue venezolano', 'dominican-merengue': 'Merengue dominicano', 'venezuelan-sangueo': 'Sangueo', 'venezuelan-joropo': 'Joropo', chacha: 'Chachachá', funk: 'Funk', rock: 'Rock' };
const FULL = { afrobeat: 'Afrobeat', highlife: 'Highlife', middleeastern: 'Oriente Medio' };
const mid = (l) => { l = [...l].sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 0; };
function entry(row, notes) {
  const [top, sub] = row.style.split('/'), fill = row.beat_type === 'fill'; if (row.time_signature !== '4-4' || !notes.length) return null;
  // Si toda la toma va corrida un poquito frente al clic, se centra: con la banda debe caer junta. Lo de cada golpe se queda.
  const off = mid(notes.filter((n) => n.id === 'kick' || n.id === 'snare').map((n) => n.s - Math.round(n.s))); if (Math.abs(off) < .3) notes = notes.map((n) => ({ ...n, s: n.s - off }));
  let got = [];
  if (fill) {
    let end = notes[notes.length - 1].s; while (notes.length > 2 && end > 15 && end % 16 < 1.2) { const b = Math.floor(end / 16) * 16 - .5; if (b < 1) break; notes = notes.filter((n) => n.s < b); if (!notes.length) return null; end = notes[notes.length - 1].s; } // el golpe con que cae en el compás que sigue no es del remate
    const all = Math.max(1, Math.ceil((end + .5) / 16)), bars = Math.min(2, all), g = grid(notes, all - bars, bars), steps = Object.values(g.at).flatMap((l) => Object.keys(l).map(Number)); if (steps.length < 3) return null; got = [{ ...g, from: Math.floor(Math.min(...steps) / 4) * 4 }];
  } else {
    const len = Math.floor((notes[notes.length - 1].s + 2.5) / 16), bars = len >= 4 ? 4 : len >= 2 ? 2 : 1, all = []; for (let i = len >= 12 ? 4 : 0; i + bars <= Math.max(len, bars); i += bars) { const g = grid(notes, i, bars); g.n = Object.values(g.at).reduce((a, l) => a + Object.keys(l).length, 0); if (g.n >= bars * 5) all.push(g); }
    if (!all.length) return null; const m = mid(all.map((g) => g.n)); all.sort((a, b) => Math.abs(a.n - m) + a.lost * 2 - Math.abs(b.n - m) - b.lost * 2); const seen = new Set(); // primero el pedazo más parejo; después, otros distintos
    for (const g of all) { const k = JSON.stringify(Object.entries(g.at).map(([id, l]) => [id, Object.keys(l)])); if (!seen.has(k)) { seen.add(k); got.push(g); } if (got.length === 5) break; }
  }
  const h = got[0].at, num = (id) => Object.keys(h[id] || {}).length, bars = got[0].bars, hits = Object.entries(h).filter(([id]) => id === 'kick' || id === 'snare' || id === 'aro' || /tom/.test(id)).flatMap(([, l]) => Object.values(l).map((x) => x.v)).sort((a, b) => b - a), loud = mid(hits.slice(0, Math.max(3, hits.length >> 1)));
  const off3 = Object.values(h).flatMap((l) => Object.entries(l).filter(([s]) => s % 4).map(([s, x]) => (Number(s) + x.d) % 4)), tri = off3.filter((x) => Math.abs(x - 2.67) < .17 || Math.abs(x - 1.33) < .17).length, two = off3.filter((x) => Math.abs(x - 2) < .17 || Math.abs(x - 3) < .13 || Math.abs(x - 1) < .13).length;
  const tags = [num('ride') > Math.max(num('hatClosed'), num('hatOpen')) ? 'r' : '', num('hatOpen') > bars * 2 ? 'o' : '', num('tomHigh') + num('tomMid') + num('tomLow') > bars * (fill ? 2 : 3) ? 't' : '', num('aro') > num('snare') ? 'a' : '', tri > two ? 's' : ''].join('');
  return [TOP[top] || 'otros', FULL[row.style] || (sub && SUB[sub]) || '', Math.round(Number(row.bpm)), Number(row.drummer.replace(/\D/g, '')), fill ? 1 : 0, loud < .55 ? 0 : loud < .8 ? 1 : 2, tags, bars, fill ? got[0].from : 0, got.map(code)];
}
function make(root) {
  const rows = fs.readFileSync(path.join(root, 'info.csv'), 'utf8').trim().split(/\r?\n/).map((l) => l.split(',')), head = rows.shift(), out = [], seen = new Set(), skip = { compas: 0, vacio: 0, igual: 0 };
  rows.forEach((c) => { const r = Object.fromEntries(head.map((k, i) => [k, c[i]])), f = path.resolve(root, r.midi_filename); if (!f.startsWith(path.resolve(root) + path.sep)) throw new Error('ruta rara'); if (r.time_signature !== '4-4') { skip.compas++; return; } const e = entry(r, midi(fs.readFileSync(f))); if (!e) { skip.vacio++; return; } if (seen.has(e[9][0])) { skip.igual++; return; } seen.add(e[9][0]); out.push(e); });
  return { list: out, skip };
}
module.exports = { midi, grid, code, entry, make, PIECE, LETTER, A };
if (require.main === module) { const { list, skip } = make(process.argv[2]), f = path.join(__dirname, '../js/baterias/bateristas.json'); fs.writeFileSync(f, '[\n' + list.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n'); console.log(list.length + ' (' + list.filter((x) => x[4]).length + ' redobles), ' + (fs.statSync(f).size / 1e6).toFixed(2) + ' MB', skip); const g = {}; list.forEach((x) => { g[x[0]] = g[x[0]] || [0, 0]; g[x[0]][x[4]]++; }); console.log(JSON.stringify(g)); }
