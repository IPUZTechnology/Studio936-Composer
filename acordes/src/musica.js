// Notas, funciones dentro del acorde y mapas. La teoría y las digitaciones son las del Chart: M es su puente (chordMaker). Aquí las cuerdas van de grave a aguda.
let M = null, memo = new Map(); export const usa = (m) => { M = m; memo = new Map(); };
const una = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
export const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], ACC = ['b', '', '#'];
export const GRUPOS = [['Mayores', [['', 'Mayor'], ['maj7', 'Maj7'], ['6', '6'], ['add9', 'add9']]], ['Menores', [['m', 'Menor'], ['m7', 'm7'], ['m9', 'm9'], ['m7b5', 'm7♭5']]], ['Dominantes', [['7', '7'], ['9', '9'], ['11', '11'], ['13', '13']]], ['Suspendidos', [['sus2', 'Sus2'], ['sus4', 'Sus4']]], ['Tensos', [['aug', 'Aug'], ['dim', 'Dim'], ['dim7', 'Dim7']]]];
const TONOS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m7b5: [0, 3, 6, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], 11: [0, 4, 7, 10, 17], 13: [0, 4, 7, 10, 21], add9: [0, 4, 7, 14], 6: [0, 4, 7, 9] };
const DICHO = { '': 'mayor', m: 'menor', 7: 'dominante', m7: 'menor con séptima', maj7: 'con séptima mayor', m7b5: 'semidisminuido', dim: 'disminuido', dim7: 'disminuido con séptima', aug: 'aumentado', sus4: 'con cuarta suspendida', sus2: 'con segunda suspendida', 9: 'con novena', m9: 'menor con novena', 11: 'con oncena', 13: 'con trecena', add9: 'con novena agregada', 6: 'con sexta' };
// Los nombres que no están en los botones (Cmaj9, Am7/G) se leen con la misma teoría del Chart y se guardan tal cual.
const tonos = (c) => TONOS[c.q] || una('t' + nom(c), () => { const r = raiz(c), t = [...new Set(M.tones(nom(c)).map((p) => mod(p - r)))].sort((a, b) => a - b); return t.length ? t : [0, 4, 7]; });
export const nom = (c) => c.r + c.a + c.q;
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, SOL = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export const mod = (n) => ((n % 12) + 12) % 12;
export const lindo = (s) => s.replace(/#/g, '♯').replace(/b/g, '♭');
export const parte = (n) => { const m = String(n || '').match(/^([A-G])([#b]?)(.*)$/) || ['', 'C', '', '']; return { r: m[1], a: m[2], q: m[3] }; };
export const raiz = ({ r, a }) => mod(PC[r] + (a === '#' ? 1 : a === 'b' ? -1 : 0));
export const decir = ({ r, a, q }) => SOL[r] + (a === '#' ? ' sostenido ' : a === 'b' ? ' bemol ' : ' ') + (DICHO[q] ?? lindo(q));
// Qué hace cada nota: [cómo se llama, qué color lleva, qué tan lejos queda su letra de la raíz].
const HACE = { 0: ['raíz', 'r', 0], 1: ['novena menor', 'x', 1], 2: ['novena', 'x', 1], 3: ['tercera menor', 't', 2], 4: ['tercera mayor', 't', 2], 5: ['oncena', 'x', 3], 6: ['quinta bemol', 'q', 4], 7: ['quinta', 'q', 4], 8: ['quinta aumentada', 'q', 4], 9: ['sexta', 'x', 5], 10: ['séptima menor', 's', 6], 11: ['séptima mayor', 's', 6] };
export function hace(pc, c) {
  const i = mod(pc - raiz(c)); let [n, k, paso] = HACE[i];
  if (i === 9 && c.q === 'dim7') [n, k, paso] = ['séptima disminuida', 's', 6]; if (i === 9 && c.q === '13') n = 'trecena'; if (i === 2 && c.q === 'sus2') n = 'segunda'; if (i === 5 && c.q === 'sus4') n = 'cuarta';
  const L = ROOTS[(ROOTS.indexOf(c.r) + paso) % 7], d = ((mod(pc) - PC[L] + 18) % 12) - 6, N = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const suyo = tonos(c).some((t) => mod(t) === i);
  return { n, k: suyo ? k : 'z', nota: !suyo || Math.abs(d) > 1 ? N[mod(pc)] : L + (d > 0 ? '♯' : d < 0 ? '♭' : '') };
}
export const formula = (c) => tonos(c).map((t) => ({ pc: mod(raiz(c) + t), ...hace(raiz(c) + t, c) }));

export const INST = {
  guitar: { n: 'Guitarra', abierta: [40, 45, 50, 55, 59, 64], trastes: 23, entorchadas: 3, marcas: [3, 5, 7, 9, 12, 15, 17, 19, 21], voz: 'espanola', fuerza: .62 },
  piano: { n: 'Piano', voz: 'piano', fuerza: .6 },
  ukulele: { n: 'Ukelele', abierta: [67, 60, 64, 69], trastes: 12, entorchadas: 0, marcas: [5, 7, 10, 12], voz: 'ukelele', fuerza: .7 },
  // Cuatro órdenes de tres cuerdas. La afinación y el sonido (golpe o solista) son los que estén escogidos en el estudio.
  tiple: { n: 'Tiple', get abierta() { return window.Studio936Tiple.open(); }, trastes: 17, entorchadas: 3, marcas: [3, 5, 7, 9, 12, 15], get voz() { return document.getElementById('instrumentSelect')?.value === 'tipleSolo' ? 'tipleSolo' : 'tiple'; }, fuerza: .7 },
  bass: { n: 'Bajo', abierta: [28, 33, 38, 43], trastes: 12, entorchadas: 4, marcas: [3, 5, 7, 9, 12], voz: 'bajo', fuerza: .75 },
};
// Cada afinación del tiple tiene sus propias formas.
export const llave = (inst) => (inst === 'tiple' ? 'tiple-' + window.Studio936Tiple.tuning() : inst);
export const suena = (inst, v) => (inst === 'piano' ? [...v].sort((a, b) => a - b) : v.map((f, i) => (f == null ? null : INST[inst].abierta[i] + f)).filter((m) => m != null));
// Las formas de un acorde: las del Chart, en el mismo orden. En piano, sus inversiones.
export const formas = (inst, c) => una(llave(inst) + nom(c), () => {
  if (inst !== 'piano') return M.shapes(nom(c), inst).map((x) => ({ t: x.label || (Math.max(...x.frets) > 0 ? 'Traste ' + Math.min(...x.frets.filter((f) => f > 0)) : 'Al aire'), v: x.frets, presta: x.borrowed }));
  const base = [...new Set(tonos(c).map((t) => 48 + raiz(c) + t))].sort((a, b) => a - b), tri = Math.min(base.length, 4);
  return Array.from({ length: tri }, (_, i) => { const v = base.map((m, k) => (k < i ? m + 12 : m)).sort((a, b) => a - b), baja = v[0] > 59 ? 12 : 0; return { t: i ? i + '.ª inversión' : 'Fundamental', v: v.map((m) => m - baja) }; });
});
// La Librería sin repetidos. Entrada (la voz de arriba), drop y orden se leen del dibujo mismo.
export function libreria(c, todas) {
  const qs = todas ? ['', 'm', 'maj7', '7', 'm7', 'm7b5', 'dim7'] : [c.q], out = [];
  qs.forEach((q) => { const cc = { ...c, q }; una('l' + nom(cc), () => M.library(nom(cc))).forEach((v) => {
    const m = suena('guitar', v).sort((a, b) => b - a), h = hace(m[0], cc), alta = 5 - v.map((f) => f != null).lastIndexOf(true); let drop = '';
    if (m.length === 4) { if (m[0] - m[3] <= 12) drop = 'Cerrada'; else for (const [n, up] of [['Drop 2', [3]], ['Drop 3', [3]], ['Drop 2 y 4', [2, 3]]]) { const w = m.map((x, i) => (up.includes(i) ? x + 12 : x)), o = [...w].sort((a, b) => b - a), en = o.indexOf(w[3]); if (!drop && o[0] - o[3] <= 12 && (n === 'Drop 2' ? en === 1 : n === 'Drop 3' ? en === 2 : en === 3 && o.indexOf(w[2]) === 1)) drop = n; } }
    out.push({ c: cc, v, entrada: { r: 'Por I', t: 'Por III', q: 'Por V', s: 'Por VII' }[h.k] || '', drop, orden: ['Primer (1-4)', 'Segundo (2-5)', 'Tercer (3-6)'][alta] || '' });
  }); });
  return out;
}
// Al poner notas a mano se busca el nombre, primero desde la nota más grave.
export function nombra(midis, antes) {
  const pcs = [...new Set(midis.map(mod))]; if (pcs.length < 3) return null; const bajo = mod(Math.min(...midis)), orden = [bajo, ...pcs.filter((p) => p !== bajo)];
  for (const p of orden) for (const q of Object.keys(TONOS)) { const t = TONOS[q].map((x) => mod(p + x)), quinta = mod(p + 7); if (pcs.every((x) => t.includes(x)) && t.every((x) => pcs.includes(x) || (x === quinta && t.length > 3))) {
    if (antes && p === raiz(antes)) return { r: antes.r, a: antes.a, q }; const n = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][p]; return { r: n[0], a: n[1] || '', q };
  } }
  // Lo que falta de un acorde no le cambia el nombre; si hay notas de afuera, lo nombra el oído del Chart.
  if (antes && pcs.every((p) => tonos(antes).some((t) => mod(raiz(antes) + t) === p))) return antes;
  const n = M.detect(orden); return n && /^[A-G]/.test(n) ? parte(n) : null;
}
