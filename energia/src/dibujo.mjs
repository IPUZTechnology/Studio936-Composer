// Lo que se dibuja: la energía de toda la canción y la silueta de cada subida.
export const RECETAS = [['club', 'Club', 'Redoble, barrido y golpe seco'], ['festival', 'Festival', 'El tono sube y el golpe es enorme'], ['oscuro', 'Oscuro', 'Se cierra, se vacía y cae grave'], ['suave', 'Suave', 'Abre de a poco, sin redoble']];
export const PIEZAS = [['redoble', 'Redoble', 'La caja cada vez más seguida'], ['barrido', 'Barrido que sube', 'El viento que empuja'], ['tono', 'Tono que sube', 'La sirena, en la nota de la canción'], ['filtro', 'La banda se cierra y abre', 'El filtro y el espacio'], ['golpe', 'Golpe', 'El bombo grave y el estallido'], ['cae', 'Barrido que baja', 'El viento que se va después']];
const pulso = (x, f) => { const q = x % 1; return 1 - f * Math.max(0, 1 - q * 1.5); }, ruido = (i) => .78 + .22 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1);
// n barritas para toda la canción: [alto de 0 a 1, número de la parte, si es subida].
export function BARRAS(partes, m, E, energy, n) {
  const total = partes.reduce((a, p) => a + p.bars, 0), starts = []; partes.reduce((a, p) => (starts.push(a), a + p.bars), 0);
  return Array.from({ length: n }, (_, i) => {
    const at = (i + .5) / n * total; let k = partes.length - 1; while (k && starts[k] > at) k--; const x = (at - starts[k]) * 16, L = E.lugar(m, partes, { key: partes[k].key, at: x }), S = L.sube, e = Math.max(0, (energy(partes[k].key) - .6) / .5), f = m.bombeo ? m.bombeo.f : .35;
    let v = (.3 + .38 * e) * E.estado(m, L, 'todos', x).vol; if (L.cae) v = Math.min(1, v * 1.15 + .22 * L.cae.g.golpe);
    if (S) { const q = (x - S.from) / (S.end - S.from); return [x >= S.end ? .02 : (.25 + .5 * q * q) * ruido(i), k, true]; } return [v * pulso(x / 4, f) * ruido(i), k, false];
  });
}
// La silueta de una receta, para su carta: [x, alto, clase].
export const formas = (R) => Array.from({ length: 50 }, (_, i) => { const q = i / 32, sil = R.silencio / 64; if (i < 32) return [i * 4, q > 1 - sil * 1.6 ? 1.5 : (8 + (14 + 34 * (R.redoble + R.barrido) / 2) * q * q) * ruido(i), 'sube']; return [i * 4, (26 + 36 * R.golpe) * pulso((i - 32) / 6, .55) * ruido(i), 'cae']; });
