// Lee el reporte de ventas de una distribuidora (CSV o TSV), sin suponer cómo lo llama cada una: propone las columnas y el dueño las confirma.
const plain = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** El texto en filas. Entiende comas, punto y coma o tabulador, y comillas con saltos de línea. */
export function table(text) {
  const t = String(text).replace(/^\uFEFF/, ''), first = t.slice(0, (t.search(/[\r\n]/) + 1 || t.length + 1) - 1), sep = ['\t', ';', ','].map((s) => [s, first.split(s).length]).sort((a, b) => b[1] - a[1])[0][0], rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else if (c === '"' && !cell) quoted = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  row.push(cell); rows.push(row); return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}
export const COLS = [['code', 'Código de la canción'], ['store', 'Tienda'], ['month', 'Mes'], ['plays', 'Escuchas'], ['money', 'Dinero']];
const HINT = { code: [/isrc/, /upc|ean|barcode/], store: [/^(store|dsp|tienda|retailer|platform|service|channel|partner)/, /store|dsp|tienda|platform/], month: [/(sale|activity|usage|reporting|venta).*(month|period|date|mes)/, /month|period|mes\b|date|fecha/], plays: [/quantity|streams|units|plays|escuchas|cantidad/], money: [/(net|payable|your|royalt).*(usd|amount|revenue|earning|total)|neto/, /earning|revenue|royalt|amount|ganancia|total|usd/] };
/** Qué columna parece ser cada cosa. -1: no se sabe. */
export function guess(head) { const h = head.map(plain), used = new Set(), out = {}; for (const [k] of COLS) { out[k] = -1; for (const r of HINT[k]) { const i = h.findIndex((x, n) => !used.has(n) && r.test(x)); if (i >= 0) { out[k] = i; used.add(i); break; } } } return out; }
const NAMES = ['ene|jan', 'feb', 'mar', 'abr|apr', 'may', 'jun', 'jul', 'ago|aug', 'sep|set', 'oct', 'nov', 'dic|dec'].map((x) => new RegExp('\\b(' + x + ')'));
/** El mes como 2026-12. '' si no se entiende. 05/12/2026 no dice si es mayo o diciembre: tampoco se adivina. */
export function month(v) {
  const t = plain(v), y = /(?:^|\D)(20\d\d)(?:\D|$)/.exec(t)?.[1], ok = (a, m) => (m >= 1 && m <= 12 ? a + '-' + String(m).padStart(2, '0') : ''); let m;
  if ((m = /^(20\d\d)[-/. ]?(\d\d)(?:[-/. ]?\d\d)?(?:[t ].*)?$/.exec(t))) return ok(m[1], +m[2]); if (!y) return ''; const n = NAMES.findIndex((r) => r.test(t)); if (n >= 0) return ok(y, n + 1);
  if ((m = /^(\d{1,2})[-/. ](20\d\d)$/.exec(t))) return ok(m[2], +m[1]); if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](20\d\d)$/.exec(t))) { const [a, b] = [+m[1], +m[2]]; return a > 12 ? ok(m[3], b) : b > 12 || a === b ? ok(m[3], a) : ''; } return '';
}
/** Cuál es el signo decimal de la columna de dinero. */
export function decimal(list) {
  let only = ''; for (const v of list) { const d = v.lastIndexOf('.'), c = v.lastIndexOf(','); if (d >= 0 && c >= 0) return d > c ? '.' : ','; const s = d >= 0 ? '.' : c >= 0 ? ',' : ''; if (!s) continue; const p = v.replace(/[^\d.,]/g, '').split(s); if (p.length === 2 && (p[1].length !== 3 || /^0?$/.test(p[0]))) return s; only = p.length > 2 ? (s === '.' ? ',' : '.') : only; } return only || '.';
}
const num = (v, dec) => { const t = String(v).trim(), neg = /^\(.*\)$|-/.test(t), n = t.replace(/e-?\d+$/i, '').replace(dec === ',' ? /[^\d,]/g : /[^\d.]/g, '').replace(',', '.'), e = /\de(-?\d+)$/i.exec(t)?.[1]; return n === '' ? NaN : Number(n) * 10 ** (e || 0) * (neg && !/^[\d.,]+e-/i.test(t) ? -1 : 1); };
/** Las filas listas para el servidor, sumadas por canción, tienda y mes. bad: la primera fila que no se entendió. */
export function build(rows, col) {
  const dec = decimal(rows.map((r) => r[col.money] || '')), out = new Map(); let total = 0, bad = 0, skip = 0;
  rows.forEach((r, i) => { const code = (r[col.code] || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), raw = r[col.money] || ''; if (!code) { skip++; return; } const m = month(r[col.month]), n = Math.round((r[col.plays] ? num(r[col.plays].replace(/[.,](?=\d{3}(\D|$))/g, ''), '.') : 0)), v = raw ? num(raw, dec) : 0, store = (r[col.store] || '').slice(0, 40); if (!m || !store || !Number.isFinite(n) || !Number.isFinite(v)) { bad = bad || i + 2; return; } const k = [code, store, m].join('|'), o = out.get(k) || [code, store, m, 0, 0]; o[3] += Math.max(0, n); o[4] += v; total += v; out.set(k, o); });
  return { rows: [...out.values()].map((o) => [...o.slice(0, 4), Math.round(o[4] * 1e6)]), total: Math.round(total * 1e6), bad, skip };
}
