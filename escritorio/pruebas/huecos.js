// ¿Qué huecos de la toma no estaban ya en el aparato? Los dos oyeron lo mismo con otro comienzo y un reloj apenas distinto:
// se busca el corrimiento que más empareja, y se sigue de hueco en hueco. Devuelve los que solo salen en la toma.
const CERCA = .06, junta = (l) => l.filter((x, i) => !i || x - l[i - 1] > CERCA);
function propios(toma, aparato) {
  const a = junta(toma), b = junta(aparato); let mejor = a;
  for (const x of a.slice(0, 5)) for (const y of b) {
    let d = y - x; const solos = a.filter((v) => { const c = b.reduce((m, w) => (Math.abs(w - v - d) < Math.abs(m - v - d) ? w : m), Infinity); if (Math.abs(c - v - d) > CERCA) return true; d = c - v; return false; });
    if (solos.length < mejor.length) mejor = solos;
  }
  return mejor;
}
module.exports = { propios };
