// Cuántas muestras tarda el sonido en salir y volver a entrar. a: la cinta de la música; b: la del micrófono (de a dos canales, se usa el primero);
// x: el barrido que sonó. Devuelve null si no se oye claro o si las medidas no coinciden entre sí.
export function compare(a, b, x, step = 26460, most = 22050) {
  const at = (t, from, to) => { let best = 0, where = -1, sum = 0, n = 0; for (let p = Math.max(0, from); p < Math.min(to, t.length / 2 - x.length); p++) { let c = 0; for (let i = 0; i < x.length; i += 2) c += x[i] * t[2 * (p + i)]; c = Math.abs(c); sum += c; n++; if (c > best) { best = c; where = p; } } return { where, clear: best && n ? best / (sum / n) : 0 }; };
  const first = at(a, 0, step + 13230); if (first.clear < 8) return null; const k0 = first.where % step, all = [];
  for (let k = k0; k < a.length / 2 - x.length; k += step) { const p = at(a, k - 200, k + 200); if (p.clear < 3) continue; const q = at(b, p.where, p.where + most); if (q.clear > 7) all.push(q.where - p.where); }
  if (all.length < 5) return null; all.sort((p, q) => p - q); const mid = all[all.length >> 1], good = all.filter((v) => Math.abs(v - mid) < 130); return good.length >= 5 && good.length >= all.length * .6 ? Math.round(good.reduce((p, q) => p + q, 0) / good.length) : null;
}
