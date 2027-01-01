// Escribe el PDF con los trazos de hoja.mjs, sin librerías: líneas y letras de verdad, que se ven nítidas a cualquier tamaño. Se prueba en pruebas/registrar.prueba.mjs.
import { G } from './signos.mjs';
import { bytes } from './letras.mjs';
import { ALTO, ANCHO } from './hoja.mjs';

const r = (v) => String(+v.toFixed(2)), color = (c) => [1, 3, 5].map((i) => r(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');
const cadena = (l) => '(' + l.map((b) => (b === 40 || b === 41 || b === 92 ? '\\' : '') + String.fromCharCode(b)).join('') + ')';
const utf16 = (t) => '<FEFF' + [...Array(t.length).keys()].map((i) => t.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase() + '>';
const signo = (d) => d.replace(/([MLC])([^MLCZ]*)|Z/g, (x, c, n) => { if (!c) return 'h '; const v = n.trim().split(/[ ,]+/).map(Number); return v.map((q, i) => String(+(i % 2 ? -q : q).toFixed(3))).join(' ') + { M: ' m ', L: ' l ', C: ' c ' }[c]; });
function pagina(ops, used) {
  const Y = (y) => ALTO - y, out = []; let fill = '', line = ''; const f = (c) => { if (c !== fill) out.push(color(fill = c) + ' rg'); }, s = (c) => { if (c !== line) out.push(color(line = c) + ' RG'); };
  for (const o of ops) {
    if (o.k === 'raya') { s(o.c); out.push(`${r(o.w)} w ${r(o.x)} ${r(Y(o.y))} m ${r(o.x2)} ${r(Y(o.y2))} l S`); }
    if (o.k === 'curva') { s(o.c); const d = o.d; out.push(`${r(o.w)} w ${r(d[0])} ${r(Y(d[1]))} m ${r(d[2])} ${r(Y(d[3]))} ${r(d[4])} ${r(Y(d[5]))} ${r(d[6])} ${r(Y(d[7]))} c S`); }
    if (o.k === 'area') { f(o.c); out.push(o.d.map(([x, y], i) => `${r(x)} ${r(Y(y))} ${i ? 'l' : 'm'}`).join(' ') + ' h f'); }
    if (o.k === 'punto') { f(o.c); const q = o.r * .5523, x = o.x, y = Y(o.y), R = o.r; out.push(`${r(x + R)} ${r(y)} m ${r(x + R)} ${r(y + q)} ${r(x + q)} ${r(y + R)} ${r(x)} ${r(y + R)} c ${r(x - q)} ${r(y + R)} ${r(x - R)} ${r(y + q)} ${r(x - R)} ${r(y)} c ${r(x - R)} ${r(y - q)} ${r(x - q)} ${r(y - R)} ${r(x)} ${r(y - R)} c ${r(x + q)} ${r(y - R)} ${r(x + R)} ${r(y - q)} ${r(x + R)} ${r(y)} c f`); }
    if (o.k === 'signo') { f(o.c); used.add(o.g); out.push(`q ${r(o.s)} 0 0 ${r(o.s)} ${r(o.x)} ${r(Y(o.y))} cm /${o.g} Do Q`); }
    if (o.k === 'texto') { f(o.c); out.push(`BT /F${o.b ? 2 : 1} ${r(o.s)} Tf ${r(o.x)} ${r(Y(o.y))} Td ${cadena(bytes(o.t))} Tj ET`); }
  }
  return out.join('\n');
}
/** pages: las páginas de hoja.mjs. Devuelve los bytes del archivo. */
export function pdf(pages, { title = '', author = '' } = {}) {
  const used = new Set(), body = pages.map((p) => pagina(p, used)), signs = [...used], objs = [], add = (t) => objs.push(t), stream = (d, t) => `<<${d} /Length ${t.length}>>\nstream\n${t}\nendstream`, n0 = 6 + signs.length;
  add('<</Type /Catalog /Pages 2 0 R /Lang (es)>>'); add(`<</Type /Pages /Count ${pages.length} /Kids [${body.map((_, i) => n0 + i * 2 + ' 0 R').join(' ')}]>>`); add(`<</Title ${utf16(title)} /Author ${utf16(author)} /Creator ${utf16('Studio 9:36')}>>`);
  ['Helvetica', 'Helvetica-Bold'].forEach((f) => add(`<</Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding>>`));
  signs.forEach((g) => add(stream('/Type /XObject /Subtype /Form /BBox [-1 -6 5 6]', signo(G[g][1]) + 'f')));
  const res = `<</Font <</F1 4 0 R /F2 5 0 R>> /XObject <<${signs.map((g, i) => `/${g} ${6 + i} 0 R`).join(' ')}>>>>`; body.forEach((t, i) => { add(`<</Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources ${res} /Contents ${n0 + i * 2 + 1} 0 R>>`); add(stream('', t)); });
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const at = objs.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + at.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${objs.length + 1} /Root 1 0 R /Info 3 0 R>>\nstartxref\n${x}\n%%EOF\n`;
  const b = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i); return b;
}
