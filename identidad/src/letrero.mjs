// El letrero: parte el nombre en renglones y los cuadra como un afiche. Mide la tinta de verdad de cada letra, así las tildes no se cortan ni queda aire de más.
export const LETRAS = {
  cartel: { n: 'Cartel', f: 'Anton', w: 400, alto: true, parejo: 2.4, aire: 0.1 },
  elegante: { n: 'Elegante', f: 'Bodoni Moda', w: 600, i: 'italic', parejo: 1.25, aire: 0.2 },
  firma: { n: 'Firma', f: 'Mr Dafoe', w: 400, parejo: 1.15, aire: 0.06, espacio: '\u00a0\u00a0' },
  pesada: { n: 'Pesada', f: 'New Rocker', w: 400, parejo: 1.7, aire: 0.12 },
  moderna: { n: 'Moderna', f: 'Unbounded', w: 700, parejo: 1.6, aire: 0.2 },
};
const SUELTAS = /^(y|e|el|la|los|las|de|del|su|sus|en|con|the|and|of|a|al|&)$/i;
const lienzo = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
export const fuente = (l, px) => `${l.i || 'normal'} ${l.w} ${px}px "${l.f}"`;
function mide(t0, l) { const t = l.espacio ? t0.replaceAll(' ', l.espacio) : t0; lienzo.font = fuente(l, 200); const m = lienzo.measureText(t); return { t, izq: m.actualBoundingBoxLeft / 200, ancho: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 200, sube: m.actualBoundingBoxAscent / 200, baja: m.actualBoundingBoxDescent / 200 }; }
/** Todas las formas de partir las palabras en hasta `tope` renglones. Un renglón no termina en palabra suelta («de», «los»). */
export function partir(palabras, tope) {
  const out = [], n = palabras.length;
  (function sigue(desde, ya) { if (desde === n) return out.push(ya); if (ya.length === tope) return; for (let i = desde + 1; i <= n; i++) { if (i < n && SUELTAS.test(palabras[i - 1])) continue; sigue(i, [...ya, palabras.slice(desde, i).join(' ')]); } })(0, []);
  return out.length ? out : [[palabras.join(' ')]];
}
/** El mejor letrero que cabe en ancho × alto: gana el que deja más grande la letra más chica. */
export function letrero(nombre, letra, ancho, alto, tope = 4, renglon = Infinity) { // renglon: lo más alto que puede salir un renglón, para que un nombre corto no se estire
  const l = LETRAS[letra], limpio = nombre.trim().replace(/\s+/g, ' ').slice(0, 60) || 'Tu nombre', palabras = (l.alto ? limpio.toLocaleUpperCase('es') : limpio).split(' '); let mejor = null;
  for (const r of partir(palabras, tope)) {
    const m = r.map((t) => mide(t, l)), chico = Math.min(...m.map((x) => 1 / x.ancho)), px = m.map((x) => Math.min(1 / x.ancho, chico * l.parejo)); // tamaño de letra para un ancho de 1
    const aire = l.aire * Math.min(...px), H = m.reduce((a, x, i) => a + (x.sube + x.baja) * px[i], 0) + aire * (r.length - 1), e = Math.min(ancho, alto / H, renglon / Math.max(...m.map((x, i) => (x.sube + x.baja) * px[i]))), nota = Math.min(...px) * e * (1 - 0.04 * r.length);
    if (!mejor || nota > mejor.nota) { let y = 0; mejor = { nota, w: e * Math.max(...m.map((x, i) => x.ancho * px[i])), h: H * e, filas: m.map((x, i) => { const p = px[i] * e, f = { t: x.t, px: p, w: x.ancho * p, izq: x.izq * p, y: y + x.sube * p }; y += (x.sube + x.baja) * p + aire * e; return f; }) }; }
  }
  return mejor;
}
/** Una o dos letras para el sello, sin contar «los», «de» ni «y». */
export const siglas = (nombre) => { const p = nombre.trim().split(/\s+/).filter((x) => x && !SUELTAS.test(x)); return (p.length ? p : [nombre.trim() || '9']).slice(0, 2).map((x) => [...x][0].toLocaleUpperCase('es')).join(''); };
